FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . ./
ENV MALLOC_ARENA_MAX=2 \
    PYTHONUNBUFFERED=1
EXPOSE 8000
# HOST and PORT can be set by the host (Railway sets PORT). Scale by running more replicas.
CMD ["sh", "-c", "exec uvicorn app.main:app --host ${HOST:-0.0.0.0} --port ${PORT:-8000} --workers 1 --proxy-headers --forwarded-allow-ips '*'"]
