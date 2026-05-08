#!/bin/bash
#
# Smart dev server launcher.
#   - If our own navios/next/turbo process holds the port → kill it, reuse port.
#   - If something else holds the port → skip to next port.
#   - Default: 3006. Scans up to +10 (3006–3016).

PORT=${1:-3006}
MAX_PORT=$((PORT + 10))
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

is_our_process() {
  local pid=$1
  local cmd
  cmd=$(ps -o command= -p "$pid" 2>/dev/null)
  [[ "$cmd" == *"next dev"* ]] || \
  [[ "$cmd" == *"next-server"* ]] || \
  [[ "$cmd" == *"turbo dev"* ]] || \
  [[ "$cmd" == *"tsup"* ]] || \
  [[ "$cmd" == *"navios"* ]] || \
  [[ "$cmd" == *"@navios"* ]]
}

kill_our_processes() {
  local p=$1
  local pids
  pids=$(lsof -iTCP:"$p" -sTCP:LISTEN -t 2>/dev/null)
  [ -z "$pids" ] && return 0

  for pid in $pids; do
    local pgid
    pgid=$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ')
    if [ -n "$pgid" ] && [ "$pgid" != "0" ] && [ "$pgid" != "1" ]; then
      kill -- -"$pgid" 2>/dev/null
    fi
    kill "$pid" 2>/dev/null
  done
  sleep 2

  pids=$(lsof -iTCP:"$p" -sTCP:LISTEN -t 2>/dev/null)
  if [ -n "$pids" ]; then
    kill -9 $pids 2>/dev/null
    sleep 1
  fi
}

while [ "$PORT" -le "$MAX_PORT" ]; do
  pids=$(lsof -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null)

  if [ -z "$pids" ]; then
    echo "✓  Port $PORT available"
    break
  fi

  all_ours=true
  for pid in $pids; do
    if ! is_our_process "$pid"; then
      all_ours=false
      break
    fi
  done

  if $all_ours; then
    echo "⚠  Port $PORT held by a previous navios dev server — restarting"
    kill_our_processes "$PORT"
    if ! lsof -iTCP:"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1; then
      echo "✓  Port $PORT freed"
      break
    fi
    echo "   Could not free port $PORT — trying next"
    PORT=$((PORT + 1))
  else
    local_cmd=$(ps -o command= -p "$(echo "$pids" | head -1)" 2>/dev/null | head -c 60)
    echo "→  Port $PORT used by another app ($local_cmd) — skipping"
    PORT=$((PORT + 1))
  fi
done

if [ "$PORT" -gt "$MAX_PORT" ]; then
  echo "⚠  Ports ${1:-3006}–$MAX_PORT all occupied — finding a random available port"
  PORT=0
  RANDOM_PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("",0)); print(s.getsockname()[1]); s.close()' 2>/dev/null)
  if [ -n "$RANDOM_PORT" ]; then
    PORT=$RANDOM_PORT
    echo "✓  Using random port $PORT"
  else
    echo "✗  Could not find any available port"
    exit 1
  fi
fi

export NAVIOS_DEV_PORT=$PORT
echo "   Launching on http://localhost:$PORT"
echo ""
TURBO="$SCRIPT_DIR/node_modules/.bin/turbo"
if [ ! -x "$TURBO" ]; then
  TURBO=$(command -v turbo 2>/dev/null || true)
fi
if [ -z "$TURBO" ]; then
  echo "✗  turbo not found — run pnpm install first"
  exit 1
fi
exec "$TURBO" dev
