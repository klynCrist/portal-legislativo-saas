-- CreateTable
CREATE TABLE "pagina" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "template_versao" INTEGER NOT NULL,
    "publicado" JSONB NOT NULL,
    "publicada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rascunho" JSONB,
    "rascunho_em" TIMESTAMP(3),
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pagina_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pagina_orgao_id_slug_key" ON "pagina"("orgao_id", "slug");

-- AddForeignKey
ALTER TABLE "pagina" ADD CONSTRAINT "pagina_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Páginas por blocos (Fase 6): isolamento por órgão para todos os papéis, como no
-- resto do conteúdo.
ALTER TABLE "pagina" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pagina" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "pagina"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

-- Painel: lê, cria a página do órgão que ainda não tem e grava rascunho e publicação.
-- Não apaga (sem página, a vitrine volta à padrão do template).
GRANT SELECT, INSERT ON "pagina" TO portal_app;
GRANT UPDATE ("titulo", "publicado", "publicada_em", "rascunho", "rascunho_em", "atualizada_em") ON "pagina" TO portal_app;

-- Vitrine: só o publicado; o rascunho fica fora da permissão.
GRANT SELECT ("id", "orgao_id", "slug", "titulo", "template", "template_versao", "publicado", "publicada_em")
  ON "pagina" TO portal_vitrine;

GRANT SELECT, INSERT, UPDATE, DELETE ON "pagina" TO portal_plataforma;
