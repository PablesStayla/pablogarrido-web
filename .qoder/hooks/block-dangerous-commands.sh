#!/usr/bin/env bash
# Qoder PreToolUse hook. Invocar mediante bash; no requiere bit ejecutable.
# Bloquea patrones destructivos obvios. No sustituye la revisión humana.
set -euo pipefail

if ! command -v jq >/dev/null 2>&1; then
  echo "No se puede validar el comando: instala jq antes de activar este hook." >&2
  exit 2
fi

payload="$(cat)"
command_text="$(printf '%s' "$payload" | jq -r '.tool_input.command // empty')"

if [[ -z "$command_text" ]]; then
  exit 0
fi

if printf '%s' "$command_text" | grep -Eiq '(^|[;&|[:space:]])rm[[:space:]].*(-rf|-fr)|DROP[[:space:]]+DATABASE|TRUNCATE[[:space:]]+TABLE|git[[:space:]]+push[[:space:]].*--force|git[[:space:]]+reset[[:space:]].*--hard|vercel[[:space:]]+--prod'; then
  echo "Bloqueado por política del proyecto: operación potencialmente destructiva o despliegue de producción. Solicita autorización y ejecuta manualmente tras revisar el alcance." >&2
  exit 2
fi

exit 0
