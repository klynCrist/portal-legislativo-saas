-- P10 da revisão de 2026-12-14: a chave de consulta na fila de e-mails e o que ficava guardado
-- para sempre (IP dos protocolos e registro de acessos).

-- 1. A chave de consulta na fila só cifrada (a vitrine cifra com a chave pública; só o painel
-- abre). As que estavam em texto puro saem: o cidadão viu a chave na tela, e a confirmação sai
-- sem ela. Com o RLS forçado, o dono das tabelas não enxerga linha sem `app.orgao_id`: o FORCE
-- sai só durante a limpeza.
ALTER TABLE "aviso_email" NO FORCE ROW LEVEL SECURITY;
UPDATE "aviso_email" SET "segredo" = NULL WHERE "segredo" IS NOT NULL;
ALTER TABLE "aviso_email" FORCE ROW LEVEL SECURITY;
ALTER TABLE "aviso_email" ADD CONSTRAINT "aviso_email_segredo_cifrado"
  CHECK ("segredo" IS NULL OR "segredo" LIKE 'v1:%');

-- 2. O IP dos protocolos (Ouvidoria, e-SIC e LGPD) é registro de acesso: fica 6 meses (Marco
-- Civil, art. 15) e depois sai (LGPD, necessidade). Quem apaga é a rotina diária do painel,
-- órgão por órgão. O painel só pode apagar, e só o que passou do prazo: não troca IP nem apaga
-- o de protocolo recente.
GRANT UPDATE ("ip") ON "manifestacao", "pedido_informacao", "solicitacao_titular" TO portal_app;
CREATE FUNCTION "ip_sai_so_depois_do_prazo"() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  IF current_user = 'portal_app' AND NEW."ip" IS DISTINCT FROM OLD."ip" THEN
    -- A coluna da data vem no argumento do gatilho (recebida_em ou recebido_em).
    IF NEW."ip" IS NOT NULL
       OR (to_jsonb(OLD) ->> TG_ARGV[0])::timestamp > (now() AT TIME ZONE 'UTC') - interval '6 months' THEN
      RAISE EXCEPTION 'O IP do protocolo só sai depois de 6 meses.' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "ip_sai_so_depois_do_prazo" BEFORE UPDATE OF "ip" ON "manifestacao"
  FOR EACH ROW EXECUTE FUNCTION "ip_sai_so_depois_do_prazo"('recebida_em');
CREATE TRIGGER "ip_sai_so_depois_do_prazo" BEFORE UPDATE OF "ip" ON "pedido_informacao"
  FOR EACH ROW EXECUTE FUNCTION "ip_sai_so_depois_do_prazo"('recebido_em');
CREATE TRIGGER "ip_sai_so_depois_do_prazo" BEFORE UPDATE OF "ip" ON "solicitacao_titular"
  FOR EACH ROW EXECUTE FUNCTION "ip_sai_so_depois_do_prazo"('recebida_em');

-- 3. O registro de acessos também fica 6 meses. O painel continua sem apagar nada nele: só
-- chama esta função, que apaga só o que passou do prazo.
CREATE FUNCTION "apagar_acessos_antigos"() RETURNS INTEGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, pg_temp
  AS $$
DECLARE
  apagados INTEGER;
BEGIN
  DELETE FROM "registro_de_acesso" WHERE "criado_em" < (now() AT TIME ZONE 'UTC') - interval '6 months';
  GET DIAGNOSTICS apagados = ROW_COUNT;
  RETURN apagados;
END $$;
REVOKE ALL ON FUNCTION "apagar_acessos_antigos"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "apagar_acessos_antigos"() TO portal_app;
