#!/usr/bin/env bash
# Restaura o banco de /restauracao/portal.dump, só na primeira partida.
# Se falhar no meio, o volume fica pela metade: `docker compose down -v` e suba de novo.
set -e

DUMP=/restauracao/portal.dump
if [ ! -s "$DUMP" ]; then
  echo "Falta o dump em $DUMP (deploy/vm/dados/portal.dump no pacote)." >&2
  exit 1
fi

# Uma transação só: ou entra tudo (estrutura, dados, RLS, permissões), ou nada.
pg_restore --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --no-password \
  --exit-on-error --single-transaction "$DUMP"
echo "Banco restaurado de $DUMP."
