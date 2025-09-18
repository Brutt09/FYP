#!/usr/bin/env bash
# Required - use Upstash Redis URL
export REDIS_URL=${REDIS_URL:?missing}

# Start worker (background)
python worker.py &

# Start API (PID 1)
exec uvicorn app:app --host 0.0.0.0 --port "${PORT:-8000}"