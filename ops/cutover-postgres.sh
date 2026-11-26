#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /root/minecraft/lomleague
test "$(pwd -P)" = /root/minecraft/lomleague
staged=$(realpath -e -- "$1")
export APP_IMAGE_TAG=$2
[[ "$APP_IMAGE_TAG" =~ ^[0-9a-f]{40}$ ]]
test -f "$staged/docker-compose.prod.yml"
test ! -e .ops-secrets/postgres-live
test ! -e .ops-secrets/mysql-compose.before-postgres.yml
for name in lom-app lom-mysql; do
  test "$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$name")" = lomleague
  test "$(docker inspect -f '{{.State.Running}}' "$name")" = true
done
test "$(docker inspect -f '{{.State.Running}}' lom-10th-anniversary)" = true
docker image inspect "ghcr.io/lingyunmo/lomleague:$APP_IMAGE_TAG" >/dev/null
exec 9>.ops-secrets/maintenance.lock
flock -w 120 9
cp -p docker-compose.prod.yml .ops-secrets/mysql-compose.before-postgres.yml
cp "$staged/docker-compose.prod.yml" docker-compose.postgres-candidate.yml
old_image=$(docker inspect -f '{{.Config.Image}}' lom-app)
old_tag=${old_image##*:}
candidate=lom-pg-cutover-check
writes_paused=false
committed=false
rollback() {
  docker rm -f "$candidate" >/dev/null 2>&1 || true
  if $writes_paused && ! $committed; then
    cp -p .ops-secrets/mysql-compose.before-postgres.yml docker-compose.prod.yml
    APP_IMAGE_TAG="$old_tag" docker compose -f docker-compose.prod.yml up -d --no-deps app
    docker start lom-10th-anniversary >/dev/null
    echo 'Restored both legacy sites. The imported PostgreSQL is retained for inspection.' >&2
  fi
}
trap rollback EXIT
trap 'exit 1' INT TERM

bash "$staged/ops/provision-postgres.sh" docker-compose.postgres-candidate.yml
pg=(docker compose -f docker-compose.postgres-candidate.yml)
verify() {
  local name=$1
  for attempt in $(seq 1 20); do
    if docker exec "$name" node scripts/smoke.mjs "$APP_IMAGE_TAG" &&
       docker exec "$name" node scripts/anniversary-smoke.mjs; then return 0; fi
    sleep 2
  done
  return 1
}
"${pg[@]}" run -d --no-deps --name "$candidate" app
verify "$candidate"
docker rm -f "$candidate" >/dev/null

writes_paused=true
docker stop --time 15 lom-app lom-10th-anniversary >/dev/null
python3 "$staged/ops/import-legacy.py" --target lom-postgres
"${pg[@]}" up -d --no-deps app
verify lom-app
cp docker-compose.postgres-candidate.yml docker-compose.prod.yml
cp -a "$staged/ops/." ops/
printf '%s\n' "$APP_IMAGE_TAG" > .ops-secrets/live-image-tag
touch .ops-secrets/postgres-live
committed=true
rm -- docker-compose.postgres-candidate.yml
echo 'PostgreSQL migration and LOM candidate passed. The anniversary proxy can now point at lom-app.'
