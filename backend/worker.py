import os
import sys
from rq import Connection, Worker


def main() -> None:
    redis_url = os.environ.get("REDIS_URL")
    if not redis_url:
        print("Missing REDIS_URL env var", file=sys.stderr)
        sys.exit(1)

    # Lazy import to avoid redis at import time
    import redis  # type: ignore

    conn = redis.from_url(redis_url)
    queues = os.environ.get("RQ_QUEUES", "train").split(",")
    with Connection(conn):
        worker = Worker(queues)
        worker.work()


if __name__ == "__main__":
    main()


