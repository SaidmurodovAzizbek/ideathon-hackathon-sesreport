FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /bot
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
RUN useradd -m botuser && mkdir -p /bot/data && chown botuser /bot/data
USER botuser
ENV DATA_DIR=/bot/data
CMD ["python", "-m", "app.main"]
