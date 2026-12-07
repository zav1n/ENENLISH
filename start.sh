#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

# Prefer Node 22 if available via nvm (matches Wrangler v4 recommended engine)
if [ -x "$HOME/.nvm/versions/node/v22.23.4/bin/node" ]; then
  export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"
fi

if [ ! -d "node_modules" ]; then
  echo "正在安装依赖..."
  npm install
fi

echo "正在一键启动本地英语听写学习服务（含本地 Cloudflare D1 SQLite）..."
npm run dev
