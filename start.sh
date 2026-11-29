#!/usr/bin/env bash
# 生产启动脚本：端口取环境变量 PORT，缺失则默认 8000
set -e
PORT="${PORT:-8000}"
exec uvicorn main:app --host 0.0.0.0 --port "$PORT"
