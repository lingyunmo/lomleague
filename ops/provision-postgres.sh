#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /root/minecraft/lomleague
test "$(pwd -P)" = /root/minecraft/lomleague
compose=$1
test -f "$compose"
test -n "$APP_IMAGE_TAG"
mkdir -p .ops-secrets
if [ ! -e .ops-secrets/postgres.env ]; then
  printf 'POSTGRES_USER=lom_owner\nPOSTGRES_DB=lom\nPOSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" > .ops-secrets/postgres.env
fi
source .ops-secrets/postgres.env
test "$POSTGRES_USER:$POSTGRES_DB" = lom_owner:lom
[[ "$POSTGRES_PASSWORD" =~ ^[0-9a-f]{64}$ ]]
if [ ! -e .ops-secrets/runtime-postgres.env ]; then
  printf 'DATABASE_URL=postgresql://lom_runtime:%s@postgres:5432/lom?connection_limit=8\n' "$(openssl rand -hex 32)" > .ops-secrets/runtime-postgres.env
fi
source .ops-secrets/runtime-postgres.env
runtime_password=$(printf %s "$DATABASE_URL" | sed -nE 's|^postgresql://lom_runtime:([0-9a-f]{64})@postgres:5432/lom\?connection_limit=8$|\1|p')
test -n "$runtime_password"
docker compose -f "$compose" up -d --wait postgres
test "$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' lom-postgres)" = lomleague
psql_lom() {
  docker exec -i lom-postgres psql -Xq -v ON_ERROR_STOP=1 -U lom_owner -d lom
}
{
  printf "SELECT 'CREATE ROLE lom_runtime LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='lom_runtime')\n\\\\gexec\n"
  printf "ALTER ROLE lom_runtime PASSWORD '%s';\n" "$runtime_password"
  cat <<'SQL'
REVOKE ALL ON DATABASE lom FROM PUBLIC;
GRANT CONNECT ON DATABASE lom TO lom_runtime;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO lom_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE lom_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO lom_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE lom_owner IN SCHEMA public GRANT USAGE ON SEQUENCES TO lom_runtime;
SQL
} | psql_lom >/dev/null
DATABASE_URL="postgresql://lom_owner:$POSTGRES_PASSWORD@postgres:5432/lom?connection_limit=2" \
  docker compose -f "$compose" run -T --rm --no-deps -e DATABASE_URL app \
  node node_modules/prisma/build/index.js migrate deploy
psql_lom <<'SQL'
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO lom_runtime;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO lom_runtime;
REVOKE ALL ON TABLE public._prisma_migrations FROM lom_runtime;
SQL
