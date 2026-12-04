import json
import os
import uuid

import redis
from flask import Flask, jsonify, request

app = Flask(__name__)
queue = redis.Redis.from_url(os.environ["REDIS_URL"])


@app.post("/thumbnails")
def create():
    body = request.get_json()
    job = {"id": str(uuid.uuid4()), "url": body["url"], "width": int(body.get("width", 256))}
    queue.rpush("thumbs:jobs", json.dumps(job))
    return jsonify({"id": job["id"], "status": "queued"}), 202


@app.get("/thumbnails/<job_id>")
def status(job_id):
    result = queue.get(f"thumbs:result:{job_id}")
    if result is None:
        return jsonify({"id": job_id, "status": "pending"})
    return jsonify(json.loads(result))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080)
