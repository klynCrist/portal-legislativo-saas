-- Busca das notícias (P1 da revisão de 2026-12-14). Antes, cada busca tirava o HTML de
-- todas as notícias do órgão com expressão regular, linha a linha: com 3.000 notícias, 0,78 s
-- de processador por busca, e 20 buscas seguidas derrubavam a vitrine de todos os órgãos.
-- Agora o texto já sai pronto na gravação (título, resumo e conteúdo sem marcações, sem
-- maiúsculas nem acentos), e um índice de trigramas atende o LIKE de cada termo.

-- O texto de busca de uma notícia. Volta a ser texto só o que o HTML canônico escapa.
-- IMMUTABLE: as funções usadas também são, e a mesma conta serve ao gatilho e ao preenchimento.
CREATE FUNCTION "texto_normalizado_da_noticia"("titulo" TEXT, "resumo" TEXT, "conteudo" TEXT) RETURNS TEXT
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$
    SELECT normalizar_busca(
      coalesce("titulo", '') || ' ' || coalesce("resumo", '') || ' ' ||
      replace(replace(replace(regexp_replace(coalesce("conteudo", ''), '<[^>]*>', ' ', 'g'),
        '&lt;', '<'), '&gt;', '>'), '&amp;', '&'))
  $$;

ALTER TABLE "noticia" ADD COLUMN "texto_normalizado" TEXT NOT NULL DEFAULT '';

-- Quem grava (painel, importação, seed) não precisa saber da coluna: o gatilho a refaz em
-- toda gravação, e nenhum valor mandado para ela vale.
CREATE FUNCTION "noticia_texto_normalizado"() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  NEW."texto_normalizado" := texto_normalizado_da_noticia(NEW."titulo", NEW."resumo", NEW."conteudo");
  RETURN NEW;
END $$;
CREATE TRIGGER "noticia_texto_normalizado" BEFORE INSERT OR UPDATE ON "noticia"
  FOR EACH ROW EXECUTE FUNCTION "noticia_texto_normalizado"();

-- As notícias que já existem. Com o RLS forçado, o dono das tabelas não enxerga nenhuma
-- linha sem `app.orgao_id`: o FORCE sai só durante o preenchimento (a migration é uma
-- transação só).
ALTER TABLE "noticia" NO FORCE ROW LEVEL SECURITY;
UPDATE "noticia" SET "texto_normalizado" = texto_normalizado_da_noticia("titulo", "resumo", "conteudo");
ALTER TABLE "noticia" FORCE ROW LEVEL SECURITY;

-- Trigramas: o LIKE '%termo%' de cada termo (com 3 letras ou mais) usa o índice. pg_trgm é
-- extensão confiável: o dono do banco a cria sem superusuário (e o Neon a oferece).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "noticia_texto_normalizado_idx" ON "noticia" USING GIN ("texto_normalizado" gin_trgm_ops);
