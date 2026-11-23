-- O relatório do e-SIC conta os dias no fuso do órgão. A visão comparava as datas em UTC,
-- que é como o Prisma grava os instantes: a resposta dada às 23h em Cuiabá no último dia
-- do prazo já é o dia seguinte em UTC e contava como fora do prazo. Visão não recebe
-- parâmetro; a função recebe o fuso (de `fusoDaUf`) e continua devolvendo só contagens.
--
-- Ela roda como o dono das tabelas (SECURITY DEFINER), que lê os pedidos pelas políticas
-- "estatisticas_do_esic" da migration do e-SIC. Por isso o search_path fixo e o EXECUTE
-- só para os papéis da aplicação.
DROP VIEW "estatisticas_do_esic";

CREATE FUNCTION "estatisticas_do_esic"("orgao" TEXT, "fuso" TEXT)
RETURNS TABLE (
  "ano" INTEGER,
  "recebidos" INTEGER,
  "em_andamento" INTEGER,
  "concedidos" INTEGER,
  "parcialmente_concedidos" INTEGER,
  "negados" INTEGER,
  "outras_respostas" INTEGER,
  "respondidos_no_prazo" INTEGER,
  "dias_para_responder" INTEGER,
  "recursos" INTEGER,
  "recursos_providos" INTEGER
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  -- Pedido sem resposta tem respondido_em nulo: fica fora do "no prazo" e da média.
  SELECT p."ano",
         count(*)::int,
         count(*) FILTER (WHERE p."situacao" <> 'RESPONDIDO')::int,
         count(*) FILTER (WHERE p."decisao" = 'CONCEDIDO')::int,
         count(*) FILTER (WHERE p."decisao" = 'PARCIALMENTE_CONCEDIDO')::int,
         count(*) FILTER (WHERE p."decisao" = 'NEGADO')::int,
         count(*) FILTER (WHERE p."decisao" IN ('INEXISTENTE', 'SEM_COMPETENCIA', 'NAO_E_PEDIDO', 'REPETIDO'))::int,
         count(*) FILTER (WHERE (p."respondido_em" AT TIME ZONE 'UTC' AT TIME ZONE "fuso")::date <= p."prazo")::int,
         round(avg((p."respondido_em" AT TIME ZONE 'UTC' AT TIME ZONE "fuso")::date
                   - (p."recebido_em" AT TIME ZONE 'UTC' AT TIME ZONE "fuso")::date))::int,
         count(r."id")::int,
         count(r."id") FILTER (WHERE r."decisao" IN ('PROVIDO', 'PARCIALMENTE_PROVIDO'))::int
    FROM "pedido_informacao" p
    LEFT JOIN "recurso_informacao" r ON r."pedido_id" = p."id"
   WHERE p."orgao_id" = "orgao"
   GROUP BY p."ano"
$$;

REVOKE ALL ON FUNCTION "estatisticas_do_esic"(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "estatisticas_do_esic"(TEXT, TEXT) TO portal_vitrine, portal_app, portal_plataforma;
