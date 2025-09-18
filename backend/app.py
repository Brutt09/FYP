from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import threading
import os
import json
import numpy as np
import sys
from fastapi.responses import StreamingResponse
import os

# Optional dependencies (model/scaler). Keep imports here to fail fast if missing.
try:
    import joblib  # type: ignore
except Exception:  # pragma: no cover
    joblib = None  # type: ignore

try:
    import torch  # type: ignore
except Exception:  # pragma: no cover
    torch = None  # type: ignore

try:
    from stable_baselines3 import DQN  # type: ignore
except Exception:  # pragma: no cover
    DQN = None  # type: ignore

try:
    import pickle  # type: ignore
except Exception:  # pragma: no cover
    pickle = None  # type: ignore


class PredictRequest(BaseModel):
    features: List[float]
    debug: Optional[bool] = False


class PredictResponse(BaseModel):
    result: str
    confidence: float
    action: int
    q_values: Optional[List[float]] = None
    probabilities: Optional[List[float]] = None
    scaled_indices: Optional[List[int]] = None


app = FastAPI(title="Fraud DQN Inference API", version="0.1.0")


# Resolve artifact paths relative to this file
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ART_DIR = os.path.join(BASE_DIR, "best_run")
MODEL_PATH = os.path.join(ART_DIR, "best_model.zip")
SCALER_PATH = os.path.join(ART_DIR, "scaler.pkl")
FEATURES_PATH = os.path.join(ART_DIR, "dqn_features.json")


def _load_features() -> Optional[List[str]]:
    try:
        with open(FEATURES_PATH, "r") as f:
            names = json.load(f)
        if isinstance(names, list) and all(isinstance(n, str) for n in names):
            return names
    except Exception:
        pass
    return None


def _load_scaler():
    if joblib is None:
        pass
    # First try joblib
    try:
        if joblib is not None:
            return joblib.load(SCALER_PATH)
    except Exception as e:
        print(f"[backend] joblib.load scaler failed: {e}", file=sys.stderr)
    # Fallback to pickle
    try:
        if pickle is not None:
            with open(SCALER_PATH, "rb") as f:
                return pickle.load(f)
    except Exception as e:
        print(f"[backend] pickle.load scaler failed: {e}", file=sys.stderr)
    return None


def _load_model():
    if DQN is None:
        return None
    try:
        # SB3 can load directly from the .zip artifact
        model = DQN.load(MODEL_PATH, device="cpu")
        return model
    except Exception as e:
        print(f"[backend] DQN.load model failed: {e}", file=sys.stderr)
        return None


FEATURE_NAMES: Optional[List[str]] = _load_features()
SCALER = _load_scaler()
MODEL = _load_model()
_LOCK = threading.Lock()


@app.get("/health")
def health() -> dict:
    return {
        "ok": True,
        "model_loaded": MODEL is not None,
        "scaler_loaded": SCALER is not None,
        "feature_names": len(FEATURE_NAMES or [])
    }


@app.post("/reload")
def reload_artifacts() -> dict:
    global FEATURE_NAMES, SCALER, MODEL
    with _LOCK:
        FEATURE_NAMES = _load_features()
        SCALER = _load_scaler()
        MODEL = _load_model()
    return {
        "reloaded": True,
        "model_loaded": MODEL is not None,
        "scaler_loaded": SCALER is not None,
        "feature_names": len(FEATURE_NAMES or []),
    }


@app.get("/train/artifact")
def download_artifact(path: str) -> StreamingResponse:
    """Stream a single artifact file from disk. Dev utility for Next.js to upload to Storage.

    Only allows files under the backend directory to avoid arbitrary reads.
    """
    base_dir = os.path.dirname(os.path.abspath(__file__))
    real = os.path.realpath(path)
    if not real.startswith(base_dir + os.sep):
        raise HTTPException(status_code=400, detail="Invalid path")
    if not os.path.isfile(real):
        raise HTTPException(status_code=404, detail="File not found")

    def iterfile():
        with open(real, "rb") as f:
            while True:
                chunk = f.read(1024 * 1024)
                if not chunk:
                    break
                yield chunk

    # Basic content type detection by extension
    mime = "application/octet-stream"
    if real.endswith(".json"):
        mime = "application/json"
    elif real.endswith(".zip"):
        mime = "application/zip"
    elif real.endswith(".pkl"):
        mime = "application/octet-stream"

    return StreamingResponse(iterfile(), media_type=mime)


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    if MODEL is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    if torch is None:
        raise HTTPException(status_code=500, detail="Torch not available on server")

    # Validate feature length against feature list if available
    expected_len = 32
    if FEATURE_NAMES is not None:
        expected_len = len(FEATURE_NAMES)

    if len(req.features) != expected_len:
        raise HTTPException(status_code=400, detail=f"Expected {expected_len} features, got {len(req.features)}")

    # Prepare features
    features_np = np.array(req.features, dtype=np.float32).reshape(1, -1)

    # Scale if scaler is present (supports partial-column scaling based on trained dimensionality)
    scaled_indices: Optional[List[int]] = None
    if SCALER is not None:
        try:
            n_in = getattr(SCALER, 'n_features_in_', None)
            # Default mappings based on training CSV schema
            numeric_32 = list(range(32))
            numeric_11 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]  # includes binary flags
            numeric_8  = [0, 1, 4, 5, 6, 7, 8, 9]            # pure numeric columns only

            if n_in == 32:
                features_np = SCALER.transform(features_np)
                scaled_indices = numeric_32
            elif n_in == 11:
                subset = features_np[:, numeric_11]
                subset_scaled = SCALER.transform(subset)
                features_np[:, numeric_11] = subset_scaled
                scaled_indices = numeric_11
            elif n_in == 8:
                subset = features_np[:, numeric_8]
                subset_scaled = SCALER.transform(subset)
                features_np[:, numeric_8] = subset_scaled
                scaled_indices = numeric_8
            else:
                # Fallback: attempt full transform; if it fails, proceed unscaled
                try:
                    features_np = SCALER.transform(features_np)
                    scaled_indices = numeric_32
                except Exception:
                    pass
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Scaler transform failed: {e}")

    # SB3 DQN expects environment observations; deterministic=True for stable output
    try:
        action, _ = MODEL.predict(features_np, deterministic=True)
        action_int = int(action[0])
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Model.predict failed: {e}")

    # Compute confidence from Q-values
    q_vals_list: Optional[List[float]] = None
    probs_list: Optional[List[float]] = None
    try:
        with torch.no_grad():
            obs_tensor = torch.as_tensor(features_np, dtype=torch.float32)
            q_values = MODEL.policy.q_net(obs_tensor)
            probabilities = torch.softmax(q_values, dim=1)
            confidence = float(torch.max(probabilities).item())
            if req.debug:
                q_vals_list = q_values.squeeze(0).tolist() if hasattr(q_values, 'tolist') else None
                probs_list = probabilities.squeeze(0).tolist() if hasattr(probabilities, 'tolist') else None
    except Exception as e:
        confidence = 0.5

    # Map action to label: assume 1 = fraud, 0 = safe
    result = "fraud" if action_int == 1 else "safe"

    return PredictResponse(
        result=result,
        confidence=confidence,
        action=action_int,
        q_values=q_vals_list,
        probabilities=probs_list,
        scaled_indices=scaled_indices,
    )


# ---------------- RQ enqueue endpoints (stateless, enqueue only) ----------------
try:
    import redis  # type: ignore
    from rq import Queue  # type: ignore
    from rq.job import Job  # type: ignore
except Exception:
    redis = None  # type: ignore
    Queue = None  # type: ignore
    Job = None  # type: ignore


def _get_redis_conn():
    if redis is None:
        raise HTTPException(status_code=500, detail="Redis client not available")
    url = os.environ.get("REDIS_URL")
    if not url:
        raise HTTPException(status_code=500, detail="REDIS_URL not set")
    return redis.from_url(url)


class EnqueueRequest(BaseModel):
    dataset_path: Optional[str] = None
    dataset_url: Optional[str] = None


@app.post("/train/enqueue")
def enqueue_training(req: EnqueueRequest) -> dict:
    """Enqueue a background training job and return the job id immediately."""
    from train_tasks import train_dqn  # local import to avoid heavy deps on import

    conn = _get_redis_conn()
    q = Queue("train", connection=conn)
    # Prefer URL if provided
    ds_arg = (req.dataset_url or req.dataset_path)
    job = q.enqueue(train_dqn, ds_arg, job_timeout="2h", failure_ttl=86400, result_ttl=86400)
    return {"enqueued": True, "job_id": job.get_id()}


@app.get("/train/status/{job_id}")
def job_status(job_id: str) -> dict:
    conn = _get_redis_conn()
    if Job is None:
        raise HTTPException(status_code=500, detail="RQ not available")
    try:
        job = Job.fetch(job_id, connection=conn)
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

    status = job.get_status(refresh=True)
    meta = getattr(job, "meta", {}) or {}
    resp: dict = {"status": status, "meta": meta}
    if job.is_finished:
        resp["result"] = job.result
    if job.is_failed:
        resp["error"] = str(job.exc_info or "failed")
    return resp


class ActivateRequest(BaseModel):
    artifact_dir: str
    delete_candidate: Optional[bool] = True


@app.post("/train/activate")
def activate_candidate(req: ActivateRequest) -> dict:
    """Activate a trained candidate by copying artifacts into best_run and reloading.

    This keeps the API stateless: no DB writes; just file operations within container.
    In production, prefer storing artifacts externally and managing an active pointer
    in a shared store (e.g., Supabase). This endpoint is a pragmatic local swap.
    """
    target_dir = ART_DIR
    src = req.artifact_dir
    if not os.path.isdir(src):
        raise HTTPException(status_code=400, detail="artifact_dir does not exist")

    # Ensure target exists
    os.makedirs(target_dir, exist_ok=True)

    # Copy files atomically by writing to temp names then renaming
    mapping = {
        os.path.join(src, "best_model.zip"): MODEL_PATH,
        os.path.join(src, "scaler.pkl"): SCALER_PATH,
        os.path.join(src, "dqn_features.json"): FEATURES_PATH,
    }

    for s, d in mapping.items():
        if not os.path.isfile(s):
            raise HTTPException(status_code=400, detail=f"Missing artifact: {os.path.basename(s)}")
        tmp = d + ".tmp"
        with open(s, "rb") as rf, open(tmp, "wb") as wf:
            wf.write(rf.read())
            wf.flush()
            os.fsync(wf.fileno())
        os.replace(tmp, d)

    # Reload in-memory objects
    reload_artifacts()
    # Optionally delete candidate directory after successful activation
    if req.delete_candidate:
        try:
            import shutil
            shutil.rmtree(src, ignore_errors=True)
        except Exception:
            pass
    return {"activated": True, "artifacts": list(mapping.values())}


class ReloadFromUrlsRequest(BaseModel):
    model_url: str
    scaler_url: str
    features_url: str


@app.post("/train/reload_from_urls")
def reload_from_urls(req: ReloadFromUrlsRequest) -> dict:
    """Download artifacts from signed URLs to temp files, atomically swap into best_run, reload."""
    import tempfile
    import requests  # type: ignore

    os.makedirs(ART_DIR, exist_ok=True)
    pairs = [
        (req.model_url, MODEL_PATH),
        (req.scaler_url, SCALER_PATH),
        (req.features_url, FEATURES_PATH),
    ]
    for url, dest in pairs:
        with requests.get(url, stream=True, timeout=60) as r:
            r.raise_for_status()
            fd, tmp = tempfile.mkstemp(prefix="art_", suffix=".tmp")
            os.close(fd)
            with open(tmp, "wb") as f:
                for chunk in r.iter_content(chunk_size=1024 * 1024):
                    if chunk:
                        f.write(chunk)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp, dest)

    # Reload in-memory objects
    reload_artifacts()
    return {
        "reloaded": True,
        "model_loaded": MODEL is not None,
        "scaler_loaded": SCALER is not None,
        "feature_names": len(FEATURE_NAMES or []),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)


