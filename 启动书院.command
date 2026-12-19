#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v node >/dev/null; then
  echo '请先安装 Node.js 24'
  exit 1
fi
if ! curl -fsS http://127.0.0.1:8787/api/me >/dev/null 2>&1; then
  node 账号服务/server.mjs &
  server=$!
  trap 'kill "$server" 2>/dev/null' EXIT
  for attempt in {1..30}; do
    curl -fsS http://127.0.0.1:8787/api/me >/dev/null 2>&1 && break
    sleep 0.2
  done
  kill -0 "$server" 2>/dev/null || exit 1
fi
open 'http://127.0.0.1:8787/#login'
if [[ -n "$server" ]]; then
  echo '使用期间请保持此窗口打开，按 Control+C 停止服务。'
  wait "$server"
fi
