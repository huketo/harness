import io
import json
import os

import psycopg
import redis
import requests
from PIL import Image

queue = redis.Redis.from_url(os.environ["REDIS_URL"])
db = psycopg.connect(os.environ["DATABASE_URL"], autocommit=True)
db.execute(
    "CREATE TABLE IF NOT EXISTS thumbnails (id text PRIMARY KEY, url text, width int, png bytea)"
)

while True:
    _, raw = queue.blpop("thumbs:jobs")
    job = json.loads(raw)
    image = Image.open(io.BytesIO(requests.get(job["url"], timeout=30).content))
    image.thumbnail((job["width"], job["width"]))
    out = io.BytesIO()
    image.save(out, format="PNG")
    db.execute(
        "INSERT INTO thumbnails (id, url, width, png) VALUES (%s, %s, %s, %s) ON CONFLICT (id) DO NOTHING",
        (job["id"], job["url"], job["width"], out.getvalue()),
    )
    queue.set(f"thumbs:result:{job['id']}", json.dumps({"id": job["id"], "status": "done", "bytes": out.tell()}))
