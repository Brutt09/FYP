import json
import os
from pathlib import Path
from urllib.parse import urlparse
from typing import Dict, List, Optional

import joblib  # type: ignore
import numpy as np  # type: ignore
import pandas as pd  # type: ignore
import torch  # type: ignore
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    classification_report,
)
from sklearn.model_selection import train_test_split  # type: ignore
from sklearn.preprocessing import StandardScaler  # type: ignore

import gymnasium as gym  # type: ignore
from gymnasium import spaces  # type: ignore
from stable_baselines3 import DQN  # type: ignore
from stable_baselines3.common.monitor import Monitor  # type: ignore

try:
    # Only available when running inside an RQ worker
    from rq import get_current_job  # type: ignore
except Exception:  # pragma: no cover
    get_current_job = None  # type: ignore


def _update_job_meta(meta: Dict) -> None:
    """Safely update RQ job meta if running within a worker."""
    try:
        if get_current_job is None:
            return
        job = get_current_job()
        if job is None:
            return
        job.meta.update(meta)
        job.save_meta()
    except Exception:
        # Never fail training due to meta updates
        pass


def _dqn_predict_proba(model: DQN, X: np.ndarray) -> np.ndarray:
    probs: List[np.ndarray] = []
    for x in X:
        obs = torch.tensor(x, dtype=torch.float32).unsqueeze(0).to(model.device)
        with torch.no_grad():
            q = model.policy.q_net(obs)
            p = torch.softmax(q, dim=1).cpu().numpy()[0]
        probs.append(p)
    return np.vstack(probs)


def _evaluate(model: DQN, X: np.ndarray, y: np.ndarray, thr: float = 0.5) -> Dict:
    probs = _dqn_predict_proba(model, X)
    preds = (probs[:, 1] >= thr).astype(int)
    return {
        "acc": float(accuracy_score(y, preds)),
        "auc": float(roc_auc_score(y, probs[:, 1])),
        "f1": float(f1_score(y, preds, average="macro")),
        "precision": float(precision_score(y, preds)),
        "recall": float(recall_score(y, preds)),
        "report": classification_report(y, preds, digits=4),
        "cm": confusion_matrix(y, preds).tolist(),
    }


def _save_artifacts(run_dir: Path, feature_names: List[str], scaler: StandardScaler, model: DQN, results: Dict) -> None:
    run_dir.mkdir(parents=True, exist_ok=True)
    with open(run_dir / "dqn_features.json", "w") as f:
        json.dump(feature_names, f, indent=2)
    joblib.dump(scaler, run_dir / "scaler.pkl")
    model.save(str(run_dir / "best_model.zip"))
    with open(run_dir / "metrics.json", "w") as f:
        json.dump(results, f, indent=2)


def train_dqn(dataset_path: Optional[str] = None) -> Dict:
    """
    Train (or retrain) the DQN model as a background job.

    Returns a dict with `artifact_dir` and evaluation `results`.
    """
    _update_job_meta({"stage": "init", "progress": 0})

    # ---------------- Config ----------------
    SEED = 42
    torch.manual_seed(SEED)
    torch.cuda.manual_seed_all(SEED)
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False

    base_dir = Path(os.path.dirname(os.path.abspath(__file__)))
    out_base = base_dir / "candidates"

    # Prefer unique run directory so multiple jobs don't conflict
    job_id = None
    try:
        job = get_current_job() if get_current_job else None
        job_id = job.id if job else None
    except Exception:
        job_id = None

    run_dir = out_base / (f"dqn_candidate_{job_id}" if job_id else "dqn_candidate_local")

    # ---------------- Resolve dataset path/url ----------------
    tmp_file: Optional[Path] = None
    if dataset_path:
        parsed = urlparse(dataset_path)
        if parsed.scheme in ("http", "https"):
            # Stream download to a temp file
            import tempfile, requests  # type: ignore
            _update_job_meta({"stage": "download", "progress": 5, "dataset_url": dataset_path})
            tmp_fd, tmp_name = tempfile.mkstemp(prefix="dataset_", suffix=".csv")
            os.close(tmp_fd)
            tmp_file = Path(tmp_name)
            with requests.get(dataset_path, stream=True, timeout=60) as r:  # type: ignore
                r.raise_for_status()
                with open(tmp_file, "wb") as f:
                    for chunk in r.iter_content(chunk_size=1024 * 1024):
                        if chunk:
                            f.write(chunk)
            csv_path = tmp_file
        else:
            csv_path = Path(dataset_path)
    else:
        csv_path = base_dir / "train_smote_balanced_clean.csv"

    _update_job_meta({"stage": "load_data", "progress": 10, "dataset_path": str(csv_path)})

    # ---------------- Load + clean ----------------
    df = pd.read_csv(csv_path)
    df = df.dropna()
    target = "Fraud_Label"
    df[target] = df[target].astype(int)

    # Split dataset (70/15/15)
    train_df, test_df = train_test_split(df, test_size=0.15, stratify=df[target], random_state=SEED)
    train_df, val_df = train_test_split(train_df, test_size=0.1765, stratify=train_df[target], random_state=SEED)

    feature_names = [c for c in df.columns if c != target]

    # Scale
    _update_job_meta({"stage": "scale", "progress": 15})
    scaler = StandardScaler()
    Xtr = scaler.fit_transform(train_df[feature_names]).astype(np.float32)
    Xva = scaler.transform(val_df[feature_names]).astype(np.float32)
    Xte = scaler.transform(test_df[feature_names]).astype(np.float32)
    ytr, yva, yte = train_df[target].values, val_df[target].values, test_df[target].values

    # ---------------- RL Environment ----------------
    class FraudDetectionEnv(gym.Env):
        metadata = {"render.modes": []}

        def __init__(self, X: np.ndarray, y: np.ndarray):
            super().__init__()
            self.X, self.y = X, y
            self.n, self.i = len(X), 0
            self.observation_space = spaces.Box(
                low=-np.inf, high=np.inf, shape=(X.shape[1],), dtype=np.float32
            )
            self.action_space = spaces.Discrete(2)

        def reset(self, seed: Optional[int] = None, options: Optional[Dict] = None):
            super().reset(seed=seed)
            self.i = 0
            return np.array(self.X[self.i], dtype=np.float32), {}

        def step(self, action: int):
            label = int(self.y[self.i])
            if action == 1 and label == 1:
                reward = +2  # TP
            elif action == 0 and label == 1:
                reward = -4  # FN
            elif action == 1 and label == 0:
                reward = -2  # FP
            else:
                reward = +1  # TN

            self.i += 1
            terminated = self.i >= self.n
            truncated = False
            obs = (
                np.zeros_like(self.X[0], dtype=np.float32)
                if terminated
                else np.array(self.X[self.i], dtype=np.float32)
            )
            return obs, reward, terminated, truncated, {}

        def render(self):  # pragma: no cover - not used in headless mode
            pass

    _update_job_meta({"stage": "train", "progress": 30})
    env = Monitor(FraudDetectionEnv(Xtr, ytr))
    model = DQN(
        "MlpPolicy",
        env,
        learning_rate=1e-3,
        buffer_size=50_000,
        batch_size=64,
        train_freq=4,
        target_update_interval=200,
        exploration_fraction=0.2,
        exploration_final_eps=0.05,
        gamma=0.99,
        verbose=1,
        seed=SEED,
    )
    model.learn(total_timesteps=200_000, progress_bar=False)
    env.close()

    _update_job_meta({"stage": "evaluate", "progress": 85})
    results = {
        "train": _evaluate(model, Xtr, ytr),
        "val": _evaluate(model, Xva, yva),
        "test": _evaluate(model, Xte, yte),
    }

    _update_job_meta({"stage": "save", "progress": 95})
    _save_artifacts(run_dir, feature_names, scaler, model, results)

    artifact_dir = str(run_dir.resolve())
    _update_job_meta({"stage": "done", "progress": 100, "artifact_dir": artifact_dir})

    # Cleanup temp file if any
    try:
        if tmp_file and tmp_file.exists():
            tmp_file.unlink(missing_ok=True)  # type: ignore
    except Exception:
        pass

    return {"artifact_dir": artifact_dir, "results": results}


