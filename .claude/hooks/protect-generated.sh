#!/usr/bin/env bash
# Blocks edits to files generated from the API specs and permission
# catalogs, so changes go through the source and `npm run api:generate`.
# Keep the patterns in step with the output paths in tools/openapi/src/Generator.php.
set -euo pipefail

file=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty')
path=${file#"${CLAUDE_PROJECT_DIR:-$PWD}/"}

case $path in
  backend/src/Features/*/Presentation/Api/Models/*.php | \
  backend/src/Features/*/Domain/PublicApi/*Permission.php | \
  frontend/src/features/*/data-access/*-api-types.ts | \
  frontend/src/features/*/domain/public-api/*-permission.ts | \
  tools/openapi/dist/*)
    source="the feature's Presentation/Api/openapi.yaml or Domain/permissions.yaml"
    if [[ -f $file ]]; then
      named=$(head -n 5 "$file" | grep -oE 'from [^ ]+\.yaml' | head -n 1 | cut -c6- || true)
      [[ -n $named ]] && source=$named
    fi
    cat >&2 <<EOF
$path is generated and must not be edited by hand.
Change $source instead, then run from frontend/:
  npm run api:generate
EOF
    exit 2
    ;;
esac
