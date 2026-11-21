-- CreateEnum
CREATE TYPE "StatusNoticia" AS ENUM ('RASCUNHO', 'PUBLICADA', 'ARQUIVADA');

-- CreateEnum
CREATE TYPE "FuncaoComissao" AS ENUM ('PRESIDENTE', 'VICE_PRESIDENTE', 'RELATOR', 'MEMBRO');

-- CreateTable
CREATE TABLE "categoria_noticia" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "categoria_noticia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "noticia" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "resumo" TEXT,
    "conteudo" TEXT NOT NULL,
    "autor" TEXT,
    "imagem_url" TEXT,
    "imagem_descricao" TEXT,
    "credito_imagem" TEXT,
    "status" "StatusNoticia" NOT NULL DEFAULT 'RASCUNHO',
    "publicada_em" TIMESTAMP(3),
    "categoria_id" TEXT,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "noticia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vereador" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "partido" TEXT,
    "foto_url" TEXT,
    "biografia" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "gabinete" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vereador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mesa_diretora" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "vereador_id" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "mandato" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mesa_diretora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comissao" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "descricao" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "comissao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membro_comissao" (
    "orgao_id" TEXT NOT NULL,
    "comissao_id" TEXT NOT NULL,
    "vereador_id" TEXT NOT NULL,
    "funcao" "FuncaoComissao" NOT NULL DEFAULT 'MEMBRO',
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "membro_comissao_pkey" PRIMARY KEY ("comissao_id","vereador_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categoria_noticia_orgao_id_slug_key" ON "categoria_noticia"("orgao_id", "slug");

-- CreateIndex
CREATE INDEX "noticia_orgao_id_status_publicada_em_idx" ON "noticia"("orgao_id", "status", "publicada_em");

-- CreateIndex
CREATE UNIQUE INDEX "noticia_orgao_id_slug_key" ON "noticia"("orgao_id", "slug");

-- CreateIndex
CREATE INDEX "vereador_orgao_id_ativo_ordem_idx" ON "vereador"("orgao_id", "ativo", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "vereador_orgao_id_slug_key" ON "vereador"("orgao_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "mesa_diretora_vereador_id_key" ON "mesa_diretora"("vereador_id");

-- CreateIndex
CREATE INDEX "mesa_diretora_orgao_id_ordem_idx" ON "mesa_diretora"("orgao_id", "ordem");

-- CreateIndex
CREATE INDEX "comissao_orgao_id_ativa_ordem_idx" ON "comissao"("orgao_id", "ativa", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "comissao_orgao_id_slug_key" ON "comissao"("orgao_id", "slug");

-- CreateIndex
CREATE INDEX "membro_comissao_orgao_id_idx" ON "membro_comissao"("orgao_id");

-- CreateIndex
CREATE INDEX "membro_comissao_vereador_id_idx" ON "membro_comissao"("vereador_id");

-- AddForeignKey
ALTER TABLE "categoria_noticia" ADD CONSTRAINT "categoria_noticia_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "noticia" ADD CONSTRAINT "noticia_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "noticia" ADD CONSTRAINT "noticia_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categoria_noticia"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vereador" ADD CONSTRAINT "vereador_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesa_diretora" ADD CONSTRAINT "mesa_diretora_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesa_diretora" ADD CONSTRAINT "mesa_diretora_vereador_id_fkey" FOREIGN KEY ("vereador_id") REFERENCES "vereador"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comissao" ADD CONSTRAINT "comissao_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_comissao" ADD CONSTRAINT "membro_comissao_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_comissao" ADD CONSTRAINT "membro_comissao_comissao_id_fkey" FOREIGN KEY ("comissao_id") REFERENCES "comissao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_comissao" ADD CONSTRAINT "membro_comissao_vereador_id_fkey" FOREIGN KEY ("vereador_id") REFERENCES "vereador"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Permissões e isolamento por órgão (mesma regra de `rls_e_permissoes`).
-- Por enquanto a aplicação só lê: as escritas entram com os cadastros do painel (Fase 4).
GRANT SELECT
  ON "categoria_noticia", "noticia", "vereador", "mesa_diretora", "comissao", "membro_comissao"
  TO portal_app;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON "categoria_noticia", "noticia", "vereador", "mesa_diretora", "comissao", "membro_comissao"
  TO portal_plataforma;

DO $$
DECLARE
  tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['categoria_noticia', 'noticia', 'vereador', 'mesa_diretora', 'comissao', 'membro_comissao']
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
