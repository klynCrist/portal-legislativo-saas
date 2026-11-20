-- Permissões e isolamento por órgão (RLS).
--
-- Papéis (criados por `criarPapeis`, fora das migrations):
--   portal_owner      dono das tabelas; só roda migrations
--   portal_app        painel e vitrine; sujeito ao RLS
--   portal_plataforma Super Admin; BYPASSRLS
--
-- Regra para tabelas novas com `orgao_id`: conceder só o necessário ao
-- portal_app, ligar e FORÇAR o RLS e criar a política `isolamento_por_orgao`.
-- O teste `cobertura-rls` falha se alguma tabela com `orgao_id` ficar sem isso.

GRANT USAGE ON SCHEMA public TO portal_app, portal_plataforma;

-- Better Auth: contas, sessões e vínculos são globais (sem órgão).
GRANT SELECT, INSERT, UPDATE, DELETE
  ON "user", "session", "account", "verification",
     "organization", "member", "invitation", "twoFactor"
  TO portal_app, portal_plataforma;

-- Domínios: leitura global (resolver host → órgão); escrita só no Super Admin.
GRANT SELECT ON "dominio" TO portal_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "dominio" TO portal_plataforma;

-- Contrato: o órgão só lê o próprio; escrita só no Super Admin.
GRANT SELECT ON "contrato" TO portal_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "contrato" TO portal_plataforma;

-- Configuração do órgão: o órgão lê e edita a própria; criação no Super Admin.
GRANT SELECT, UPDATE ON "orgao_config" TO portal_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "orgao_config" TO portal_plataforma;

-- RLS: sem `app.orgao_id` na transação (ver `comOrgao`), nenhuma linha aparece.
ALTER TABLE "orgao_config" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orgao_config" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "orgao_config"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

ALTER TABLE "contrato" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contrato" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "contrato"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
