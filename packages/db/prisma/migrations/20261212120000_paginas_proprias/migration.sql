-- Páginas próprias (Fase 8a): além da inicial, o órgão cria páginas montadas com blocos,
-- no endereço da raiz da vitrine (ex.: /historia-da-camara).
ALTER TABLE "pagina" ADD COLUMN "publicada" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "pagina" ADD COLUMN "texto_busca" TEXT NOT NULL DEFAULT '';

-- Endereço: minúsculas sem acento, números e hífens, até 60 letras. O painel confere antes
-- (e recusa os endereços das páginas prontas); o banco garante o formato.
ALTER TABLE "pagina" ADD CONSTRAINT "pagina_slug_valido"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length("slug") <= 60);

-- Painel: muda o endereço, tira do ar e exclui as páginas próprias (a inicial nunca: a
-- gravação recusa). Excluir a página leva as versões dela junto (chave estrangeira em
-- cascata); o painel continua sem apagar versão direto.
GRANT UPDATE ("slug", "publicada", "texto_busca") ON "pagina" TO portal_app;
GRANT DELETE ON "pagina" TO portal_app;
-- A inicial nunca sai, nem por engano: a política restritiva a deixa de fora da exclusão.
CREATE POLICY "inicial_nao_sai" ON "pagina" AS RESTRICTIVE FOR DELETE TO portal_app
  USING ("slug" <> 'inicio');
-- Nem muda de endereço nem sai do ar, por qualquer papel: a gravação já recusa, e o gatilho
-- garante no banco (a política não serve aqui: ela não compara a linha de antes com a nova).
CREATE FUNCTION "pagina_inicial_fica"() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  IF OLD."slug" = 'inicio' AND (NEW."slug" <> 'inicio' OR NOT NEW."publicada") THEN
    RAISE EXCEPTION 'A página inicial não muda de endereço nem sai do ar.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "pagina_inicial_fica" BEFORE UPDATE OF "slug", "publicada" ON "pagina"
  FOR EACH ROW EXECUTE FUNCTION "pagina_inicial_fica"();

-- Vitrine: mostra só a página no ar e busca no texto dela.
GRANT SELECT ("publicada", "texto_busca") ON "pagina" TO portal_vitrine;
