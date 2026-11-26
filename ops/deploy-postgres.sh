#!/usr/bin/env bash
set -euo pipefail
cd /root/minecraft/lomleague
test "$(pwd -P)" = /root/minecraft/lomleague
staging_directory=$1
export APP_IMAGE_TAG=$2
[[ "$APP_IMAGE_TAG" =~ ^[0-9a-f]{40}$ ]]
test -f "$staging_directory/docker-compose.prod.yml"
if [ ! -f .ops-secrets/postgres-live ]; then
  docker pull "ghcr.io/lingyunmo/lomleague:$APP_IMAGE_TAG"
  if [ -f .ops-secrets/postgres-cutover-revision ] &&
     [ "$(cat .ops-secrets/postgres-cutover-revision)" = "$APP_IMAGE_TAG" ]; then
    bash "$staging_directory/ops/cutover-postgres.sh" "$staging_directory" "$APP_IMAGE_TAG"
    rm -- .ops-secrets/postgres-cutover-revision
  else
    echo "Image staged for the one-time PostgreSQL cutover."
  fi
  exit 0
fi
exec 9>.ops-secrets/maintenance.lock
flock -w 120 9
test "$(docker inspect -f '{{.State.Health.Status}}' lom-postgres)" = healthy
candidate=lom-preflight-$APP_IMAGE_TAG
previous_compose=$(mktemp .ops-secrets/.compose-XXXXXXXX)
cp -p docker-compose.prod.yml "$previous_compose"
trap 'rm -f -- "$previous_compose"; docker rm -f "$candidate" >/dev/null 2>&1 || true' EXIT
staged=(docker compose -f "$staging_directory/docker-compose.prod.yml" --project-directory "$PWD" -p lomleague)
staged_health() {
  local name=$1
  for attempt in $(seq 1 20); do
    if docker exec "$name" node scripts/smoke.mjs "$APP_IMAGE_TAG" &&
       docker exec "$name" node scripts/anniversary-smoke.mjs; then return 0; fi
    sleep 3
  done
  return 1
}
previous_image=$(docker inspect -f '{{.Config.Image}}' lom-app)
"${staged[@]}" pull app
"${staged[@]}" run -d --no-deps --name "$candidate" app
staged_health "$candidate"
docker rm -f "$candidate" >/dev/null
cp "$staging_directory/docker-compose.prod.yml" docker-compose.prod.yml
if ! docker compose -f docker-compose.prod.yml up -d --no-deps app || ! staged_health lom-app; then
  cp -p "$previous_compose" docker-compose.prod.yml
  export APP_IMAGE_TAG="${previous_image##*:}"
  docker compose -f docker-compose.prod.yml up -d --no-deps app
  exit 1
fi
cp -a "$staging_directory/ops/." ops/
bash ops/set-live-image.sh "$APP_IMAGE_TAG"
echo "Deployment verified: $APP_IMAGE_TAG"
