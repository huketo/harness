FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir redis psycopg[binary] pillow requests
COPY worker.py .
CMD ["python", "worker.py"]
