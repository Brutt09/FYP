# FYP – Fraud Detection App (Next.js + FastAPI + SB3)

This project consists of a Next.js frontend and a FastAPI backend serving a Stable-Baselines3 DQN model with an optional scikit-learn scaler.

## Backend

Location: `backend/`

Artifacts expected (place under `backend/best_run/`):

- `best_model.zip` (SB3 DQN model)
- `scaler.pkl` (optional; scikit-learn `StandardScaler` or compatible)
- `dqn_features.json` (ordered feature names; 32 elements)

Python dependencies are listed in `backend/requirements.txt`.

### Setup (macOS / Linux)

```bash
# From repo root
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
```

Run the API:

```bash
#  generic (once venv is activated)
uvicorn app:app --app-dir backend --host 127.0.0.1 --port 8000
```

### Setup (Windows PowerShell)

```powershell
# From repo root
py -3 -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt

# Run the API
backend\.venv\Scripts\uvicorn app:app --app-dir backend --host 127.0.0.1 --port 8000
```

### Endpoints

- `GET /health` → `{ ok, model_loaded, scaler_loaded, feature_names }`
- `POST /reload` → reloads `best_model.zip`, `scaler.pkl`, `dqn_features.json` without restart
- `POST /predict` → body:

```json
{
  "features": [32 numbers in dqn_features.json order],
  "debug": true
}
```

Response (fields vary if `debug=true`):

```json
{
  "result": "safe" | "fraud",
  "confidence": 0.0,
  "action": 0,
  "q_values": [..],
  "probabilities": [..],
  "scaled_indices": [..]
}
```

Notes:

- Action mapping: `0 = safe`, `1 = fraud` (verified via debug probabilities).
- If `scaler.pkl` exists and was trained on a subset of columns, the server auto-detects `n_features_in_` and scales only those indices.
- scikit-learn version warnings (e.g., 1.7.0 vs 1.7.1) are safe; for exact parity, install the exact training version.

### Example curl

```bash
curl -s http://127.0.0.1:8000/health | jq
curl -s -X POST http://127.0.0.1:8000/reload | jq

# Predict (replace with your 32-dim features in the exact order)
curl -s -X POST http://127.0.0.1:8000/predict \
  -H 'content-type: application/json' \
  -d '{
    "features":[168.55,33236.94,0,0,3,226.85,2,51,1725.64,0.0504,0,0,0,1,0,1,0,0,0,0,0,0,0,1,0,0,0,1,0,0,1,0],
    "debug":true
  }' | jq
```

## Frontend

Location: Next.js app in `app/`.

- API proxy: `app/api/predict/route.ts` forwards to FastAPI `/predict`. It requires a complete 32-length numeric `features` array.
- The main page `app/page.tsx` collects all 32 features via form controls and can fill from presets loaded from `backend/hotencoded_fraud_dataset.csv` through `app/api/examples/route.ts`.

Run the frontend:

```bash
yarn dev
# or
npm run dev
```

Open `http://localhost:3000`.

## Troubleshooting

- `scaler_loaded: false`: ensure `backend/best_run/scaler.pkl` exists and install scikit-learn (`pip install scikit-learn`).
- `Scaler transform failed: X has N features ...`: your scaler was trained on fewer columns; the server now auto-detects and scales only matching indices.
- Model not loaded: verify `backend/best_run/best_model.zip` exists.
- CORS: not required when using the Next.js server-side proxy.
