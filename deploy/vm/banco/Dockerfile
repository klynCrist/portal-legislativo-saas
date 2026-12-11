# Banco da VM de teste: Postgres 17 (a mesma versão do dump) com os papéis do portal.
# A imagem não leva dados: o dump entra montado em /restauracao (veja ../compose.yaml).
FROM postgres:17-bookworm
COPY 01-papeis.sh 02-restaurar.sh /docker-entrypoint-initdb.d/
# Executáveis: assim o entrypoint roda os scripts em vez de carregá-los no próprio shell.
RUN chmod 755 /docker-entrypoint-initdb.d/*.sh
