#!/bin/sh
set -eu

python - <<'PY'
import os
import sys
import time

import psycopg

url = os.environ.get("DATABASE_URL", "")
if not url:
    print("DATABASE_URL is not set", file=sys.stderr)
    sys.exit(1)

# SQLAlchemy URL -> psycopg URL
dsn = url.replace("postgresql+psycopg://", "postgresql://", 1)

for attempt in range(30):
    try:
        with psycopg.connect(dsn, connect_timeout=3) as conn:
            conn.execute("SELECT 1")
        print("Database is ready")
        break
    except Exception as exc:
        print(f"Waiting for database ({attempt + 1}/30): {exc}")
        time.sleep(2)
else:
    print("Database did not become ready in time", file=sys.stderr)
    sys.exit(1)
PY

if [ -f alembic.ini ]; then
  echo "Running Alembic migrations"
  alembic upgrade head
else
  echo "Alembic is not configured yet; skipping migrations"
fi

if [ -f app/seed.py ]; then
  echo "Running seed"
  python -m app.seed
else
  echo "Seed module is not present yet; skipping seed"
fi

PORT="${PORT:-8000}"
RELOAD_ARGS=""
if [ "${APP_ENV:-development}" = "development" ]; then
  RELOAD_ARGS="--reload"
fi

exec uvicorn app.main:app --host 0.0.0.0 --port "$PORT" $RELOAD_ARGS
