#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")/.."
test "$(pwd -P)" = /root/minecraft/lomleague
test -f .ops-secrets/postgres-live
test -s .ops-secrets/backup-recipient.pem
exec 9>.ops-secrets/maintenance.lock
flock -n 9
for name in lom-app lom-postgres; do
  test "$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$name")" = lomleague
  test "$(docker inspect -f '{{.State.Running}}' "$name")" = true
done
test "$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Source}}{{end}}{{end}}' lom-postgres)" = "$PWD/postgres_data"
test "$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/lomserver/upload"}}{{.Source}}{{end}}{{end}}' lom-app)" = "$PWD/upload"
[ -z "$(find upload -type l -print -quit)" ] || { echo 'Upload symlink requires review' >&2; exit 1; }
upload_bytes=$(du -sb upload | cut -f1)
database_bytes=$(docker exec lom-postgres psql -XAt -U lom_owner -d lom -c 'select pg_database_size(current_database());')
free_bytes=$(df -B1 --output=avail . | tail -1 | tr -d ' ')
[ "$free_bytes" -gt $((3 * (upload_bytes + database_bytes) + 1073741824)) ] || { echo 'Insufficient backup staging headroom' >&2; exit 1; }
mkdir -p backups
chmod 700 backups
stage=$(mktemp -d "$PWD/backups/.pending-XXXXXXXX")
token=${stage##*.pending-}
image=$(docker inspect -f '{{.Config.Image}}' lom-app)
database_image=$(docker inspect -f '{{.Image}}' lom-postgres)
revision=$(docker exec lom-app node -p 'process.env.APP_REVISION')
stopped=false
database=lom-pg-restore-$token
candidate=lom-app-restore-$token
network=lom-restore-$token
restart_application() {
  if $stopped; then
    docker start lom-app >/dev/null
    stopped=false
  fi
}
cleanup() {
  restart_application || true
  for name in "$candidate" "$database"; do
    [ "$(docker inspect -f '{{index .Config.Labels "lomleague.backup"}}' "$name" 2>/dev/null || true)" != "$token" ] ||
      docker rm -fv "$name" >/dev/null
  done
  [ "$(docker network inspect -f '{{index .Labels "lomleague.backup"}}' "$network" 2>/dev/null || true)" != "$token" ] ||
    docker network rm "$network" >/dev/null
  case "$stage" in "$PWD"/backups/.pending-*) rm -rf -- "$stage";; esac
}
trap cleanup EXIT
trap 'exit 1' INT TERM
stopped=true
docker stop --time 20 lom-app >/dev/null
timeout 60 docker exec lom-postgres pg_dump -U lom_owner -d lom -Fc > "$stage/database.dump"
tar -czf "$stage/uploads.tar.gz" upload
(cd upload && find . -type f -print0 | sort -z | xargs -0 -r sha256sum) > "$stage/uploads.sha256"
tar -czf "$stage/config.tar.gz" docker-compose.prod.yml .env \
  .ops-secrets/postgres.env .ops-secrets/runtime-postgres.env .ops-secrets/backup-recipient.pem \
  .ops-secrets/postgres-live .ops-secrets/live-image-tag
restart_application
printf '{"format":2,"engine":"postgresql","database":"lom","createdAt":"%s","appImage":"%s","databaseImage":"%s","revision":"%s"}\n' \
  "$(date -u +%FT%TZ)" "$image" "$database_image" "$revision" > "$stage/manifest.json"
(cd "$stage" && sha256sum database.dump uploads.tar.gz uploads.sha256 config.tar.gz manifest.json > SHA256SUMS)

docker network create --internal --label "lomleague.backup=$token" "$network" >/dev/null
password=$(openssl rand -hex 32)
printf 'POSTGRES_USER=lom\nPOSTGRES_DB=lom\nPOSTGRES_PASSWORD=%s\n' "$password" > "$stage/postgres.env"
printf 'DATABASE_URL=postgresql://lom:%s@postgres:5432/lom?connection_limit=3\nJWT_SECRET=isolated-restore-only\nJWT_EXPIRATION=3600\n' \
  "$password" > "$stage/app.env"
docker run -d --name "$database" --network "$network" --network-alias postgres --label "lomleague.backup=$token" \
  --memory 384m --env-file "$stage/postgres.env" "$database_image" postgres -c shared_buffers=32MB >/dev/null
ready=false
for attempt in $(seq 1 30); do
  if docker exec "$database" pg_isready -h 127.0.0.1 -U lom -d lom >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
$ready
docker exec -i "$database" pg_restore --exit-on-error --no-owner --no-acl -U lom -d lom < "$stage/database.dump"
tar -C "$stage" -xzf "$stage/uploads.tar.gz"
if [ -s "$stage/uploads.sha256" ]; then (cd "$stage/upload" && sha256sum -c --status "$stage/uploads.sha256"); fi
docker run -d --name "$candidate" --network "$network" --label "lomleague.backup=$token" \
  --memory 384m --env-file "$stage/app.env" --mount "type=bind,src=$stage/upload,dst=/app/lomserver/upload,readonly" "$image" >/dev/null
ready=false
for attempt in $(seq 1 20); do
  if docker exec "$candidate" node scripts/smoke.mjs "$revision" &&
     docker exec "$candidate" node scripts/anniversary-smoke.mjs; then ready=true; break; fi
  sleep 1
done
$ready
tar -C "$stage" -cf "$stage/backup.tar" database.dump uploads.tar.gz uploads.sha256 config.tar.gz manifest.json SHA256SUMS
docker run --rm --network none --read-only --tmpfs /tmp \
  --mount "type=bind,src=$stage,dst=/bundle" \
  --mount "type=bind,src=$PWD/ops,dst=/ops,readonly" \
  --mount "type=bind,src=$PWD/.ops-secrets/backup-recipient.pem,dst=/recipient.pem,readonly" \
  --entrypoint node "$image" /ops/backup-envelope.mjs seal /bundle/backup.tar /bundle/backup.lom /recipient.pem
destination="$PWD/backups/$(date -u +%Y%m%dT%H%M%SZ)-$token.lom"
ln -- "$stage/backup.lom" "$destination"
sha256sum "$destination"
