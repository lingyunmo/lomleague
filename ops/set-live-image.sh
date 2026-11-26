#!/usr/bin/env bash
set -euo pipefail
cd /root/minecraft/lomleague
test "$(pwd -P)" = /root/minecraft/lomleague
tag=$1
[[ "$tag" =~ ^[0-9a-f]{40}$ ]]
file=$(mktemp .env.image-XXXXXXXX)
trap 'rm -f -- "$file"' EXIT
awk -v tag="$tag" '
  !/^[[:space:]]*(export[[:space:]]+)?APP_IMAGE_TAG[[:space:]]*=/ { print }
  END { print "APP_IMAGE_TAG=" tag }
' .env > "$file"
chmod --reference=.env "$file"
chown --reference=.env "$file"
mv -f -- "$file" .env
printf '%s\n' "$tag" > .ops-secrets/live-image-tag
