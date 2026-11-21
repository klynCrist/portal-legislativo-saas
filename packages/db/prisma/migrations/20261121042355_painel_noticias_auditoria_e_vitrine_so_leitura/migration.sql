-- CreateTable
CREATE TABLE "auditoria" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT,
    "usuario_id" TEXT,
    "usuario_nome" TEXT,
    "usuario_email" TEXT,
    "acao" TEXT NOT NULL,
    "entidade" TEXT NOT NULL,
    "entidade_id" TEXT,
    "resumo" TEXT NOT NULL,
    "antes" JSONB,
    "depois" JSONB,
    "ip" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "auditoria_orgao_id_criado_em_idx" ON "auditoria"("orgao_id", "criado_em");

-- CreateIndex
CREATE INDEX "auditoria_entidade_entidade_id_idx" ON "auditoria"("entidade", "entidade_id");

-- Auditoria: painel e Super Admin só inserem e leem; ninguém altera nem apaga.
GRANT SELECT, INSERT ON "auditoria" TO portal_app, portal_plataforma;
ALTER TABLE "auditoria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auditoria" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "auditoria"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

-- Painel do órgão (Fase 4a): passa a gravar notícias e categorias.
GRANT INSERT, UPDATE, DELETE ON "noticia", "categoria_noticia" TO portal_app;

-- Vitrine pública: papel próprio (criado por `criarPapeis`), só leitura e só do que
-- ela mostra. Contas, sessões, vínculos e convites do Better Auth ficam de fora.
-- Regra para tabelas novas exibidas na vitrine: GRANT SELECT ... TO portal_vitrine.
GRANT USAGE ON SCHEMA public TO portal_vitrine;
GRANT SELECT
  ON "organization", "dominio", "contrato", "orgao_config",
     "categoria_noticia", "noticia", "vereador", "mesa_diretora", "comissao", "membro_comissao",
     "evento", "tipo_documento", "documento_legislativo", "item_transparencia"
  TO portal_vitrine;
