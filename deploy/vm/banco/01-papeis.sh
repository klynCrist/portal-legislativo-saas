#!/usr/bin/env bash
# Papéis do portal, iguais aos do criarPapeis (packages/db/src/papeis.ts), sem CREATEDB.
# Roda só na primeira partida (volume do banco vazio), antes da restauração do dump.
set -e

for variavel in PORTAL_OWNER_SENHA PORTAL_APP_SENHA PORTAL_PLATAFORMA_SENHA PORTAL_VITRINE_SENHA; do
  if [ -z "${!variavel}" ]; then
    echo "Falta $variavel no .env" >&2
    exit 1
  fi
done

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v owner="$PORTAL_OWNER_SENHA" -v app="$PORTAL_APP_SENHA" \
  -v plataforma="$PORTAL_PLATAFORMA_SENHA" -v vitrine="$PORTAL_VITRINE_SENHA" <<'SQL'
CREATE ROLE portal_owner LOGIN NOCREATEDB NOBYPASSRLS PASSWORD :'owner';
CREATE ROLE portal_app LOGIN NOCREATEDB NOBYPASSRLS PASSWORD :'app';
CREATE ROLE portal_plataforma LOGIN NOCREATEDB BYPASSRLS PASSWORD :'plataforma';
CREATE ROLE portal_vitrine LOGIN NOCREATEDB NOBYPASSRLS PASSWORD :'vitrine';
ALTER ROLE portal_vitrine SET statement_timeout = '5s';
SELECT format('ALTER DATABASE %I OWNER TO portal_owner', current_database()) \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO portal_app, portal_plataforma, portal_vitrine', current_database()) \gexec
SQL
