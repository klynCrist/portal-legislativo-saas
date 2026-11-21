-- CreateEnum
CREATE TYPE "CategoriaTransparencia" AS ENUM ('RECEITAS_E_DESPESAS', 'LICITACOES_E_CONTRATOS', 'PESSOAL', 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS', 'OUTRAS');

-- CreateTable
CREATE TABLE "evento" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipo" TEXT,
    "descricao" TEXT,
    "inicio" TIMESTAMP(3) NOT NULL,
    "fim" TIMESTAMP(3),
    "local" TEXT,
    "link_transmissao" TEXT,
    "publicado" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tipo_documento" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "tipo_documento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documento_legislativo" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "tipo_id" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "ementa" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "autoria" TEXT,
    "situacao" TEXT,
    "arquivo_url" TEXT,
    "arquivo_formato" TEXT,
    "arquivo_bytes" INTEGER,
    "publicado" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documento_legislativo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_transparencia" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "categoria" "CategoriaTransparencia" NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT,
    "url" TEXT NOT NULL,
    "formato" TEXT,
    "bytes" INTEGER,
    "referencia" TEXT,
    "data" DATE,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "publicado" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "item_transparencia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "evento_orgao_id_publicado_inicio_idx" ON "evento"("orgao_id", "publicado", "inicio");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_documento_orgao_id_slug_key" ON "tipo_documento"("orgao_id", "slug");

-- CreateIndex
CREATE INDEX "documento_legislativo_orgao_id_publicado_data_idx" ON "documento_legislativo"("orgao_id", "publicado", "data");

-- CreateIndex
CREATE INDEX "documento_legislativo_tipo_id_idx" ON "documento_legislativo"("tipo_id");

-- CreateIndex
CREATE UNIQUE INDEX "documento_legislativo_orgao_id_tipo_id_ano_numero_key" ON "documento_legislativo"("orgao_id", "tipo_id", "ano", "numero");

-- CreateIndex
CREATE INDEX "item_transparencia_orgao_id_publicado_categoria_idx" ON "item_transparencia"("orgao_id", "publicado", "categoria");

-- AddForeignKey
ALTER TABLE "evento" ADD CONSTRAINT "evento_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tipo_documento" ADD CONSTRAINT "tipo_documento_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documento_legislativo" ADD CONSTRAINT "documento_legislativo_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documento_legislativo" ADD CONSTRAINT "documento_legislativo_tipo_id_fkey" FOREIGN KEY ("tipo_id") REFERENCES "tipo_documento"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_transparencia" ADD CONSTRAINT "item_transparencia_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Permissões e isolamento por órgão (mesma regra de `rls_e_permissoes`).
-- Por enquanto a aplicação só lê: as escritas entram com os cadastros do painel (Fase 4).
GRANT SELECT
  ON "evento", "tipo_documento", "documento_legislativo", "item_transparencia"
  TO portal_app;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON "evento", "tipo_documento", "documento_legislativo", "item_transparencia"
  TO portal_plataforma;

DO $$
DECLARE
  tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['evento', 'tipo_documento', 'documento_legislativo', 'item_transparencia']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tabela);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tabela);
    EXECUTE format(
      'CREATE POLICY "isolamento_por_orgao" ON %I '
      'USING ("orgao_id" = current_setting(''app.orgao_id'', true)) '
      'WITH CHECK ("orgao_id" = current_setting(''app.orgao_id'', true))',
      tabela
    );
  END LOOP;
END $$;

-- Busca da vitrine: compara sem maiúsculas nem acentos ("sessao" acha "Sessão").
-- Os termos passam pela mesma função, então os dois lados ficam iguais.
-- IMMUTABLE para poder virar índice de expressão quando o volume pedir.
CREATE FUNCTION normalizar_busca(texto text) RETURNS text
  LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
  AS $$ SELECT translate(lower(texto), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') $$;
