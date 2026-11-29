# 陶泥纹创数字平台后端 · 生产镜像
# 构建前请先在本地执行：python scripts/build_dist.py  生成 dist/
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8000

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# 后端代码
COPY main.py db.py ./
# 前端构建产物（后端同域托管前端，/api 与页面同源，无需配 CORS）
COPY dist ./dist

# 数据库放在独立目录，方便挂载卷持久化
RUN mkdir -p /data
ENV WX_DB=/data/wenxuge.db

EXPOSE 8000
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT}"]
