#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  echo "Missing .env — copy .env.example and fill API keys first."
  exit 1
fi

# shellcheck disable=SC1091
source <(grep -v '^#' .env | grep -v '^$' | sed 's/^/export /')

ARGS=(
  deploy
  --prod
  --yes
)

for key in GEMINI_API_KEY GEMINI_MODEL COMPOSIO_API_KEY COMPOSIO_USER_ID; do
  value="${!key:-}"
  if [[ -n "$value" ]]; then
    ARGS+=(-e "${key}=${value}")
  fi
done

echo "Deploying to Vercel (production)..."
npx vercel "${ARGS[@]}"
