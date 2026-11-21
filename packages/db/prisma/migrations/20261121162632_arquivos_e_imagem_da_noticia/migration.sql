-- AlterTable
ALTER TABLE "noticia" ADD COLUMN     "imagem_arquivo_id" TEXT;

-- CreateTable
CREATE TABLE "arquivo" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "caminho" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "nome_original" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "largura" INTEGER,
    "altura" INTEGER,
    "variantes" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "enviado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "arquivo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "arquivo_chave_key" ON "arquivo"("chave");

-- CreateIndex
CREATE INDEX "arquivo_orgao_id_criado_em_idx" ON "arquivo"("orgao_id", "criado_em");

-- CreateIndex
CREATE INDEX "noticia_imagem_arquivo_id_idx" ON "noticia"("imagem_arquivo_id");

-- AddForeignKey
ALTER TABLE "noticia" ADD CONSTRAINT "noticia_imagem_arquivo_id_fkey" FOREIGN KEY ("imagem_arquivo_id") REFERENCES "arquivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arquivo" ADD CONSTRAINT "arquivo_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Arquivos: o painel só insere e lê (substituir a imagem cria outro arquivo, com
-- outra chave); a vitrine só lê. Isolamento por órgão como nas outras tabelas.
GRANT SELECT, INSERT ON "arquivo" TO portal_app;
GRANT SELECT ON "arquivo" TO portal_vitrine;
GRANT SELECT, INSERT, UPDATE, DELETE ON "arquivo" TO portal_plataforma;
ALTER TABLE "arquivo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "arquivo" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "arquivo"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
