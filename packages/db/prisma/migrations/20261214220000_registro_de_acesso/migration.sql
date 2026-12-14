-- Registro de acessos às contas do painel (P12 da revisão de 2026-12-14). Login, verificação
-- em duas etapas, cadastro e convite passam pelo Better Auth e não deixavam rastro: a
-- auditoria só cobria o que o painel e o Super Admin alteram. Global (a conta não é de um
-- órgão só) e só de inserção para o painel: comprometido, ele não apaga nem lê o que gravou.
CREATE TABLE "registro_de_acesso" (
    "id" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "evento" TEXT NOT NULL,
    "usuario_id" TEXT,
    "email" TEXT,
    "orgao_id" TEXT,
    "ip" TEXT,
    "navegador" TEXT,

    CONSTRAINT "registro_de_acesso_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "registro_de_acesso_evento" CHECK ("evento" IN (
      'login', 'login_recusado', 'senha_aceita', 'segundo_fator_recusado', 'segundo_fator_ativado',
      'segundo_fator_desativado', 'codigos_de_recuperacao_gerados', 'cadastro', 'convite_aceito',
      'convite_recusado'
    )),
    -- Vazio pode (login recusado sem conta, pedido sem navegador); comprido, não.
    CONSTRAINT "registro_de_acesso_tamanhos" CHECK (
      coalesce(length("email"), 0) <= 254 AND coalesce(length("ip"), 0) <= 64
      AND coalesce(length("navegador"), 0) <= 300
    )
);

CREATE INDEX "registro_de_acesso_criado_em_idx" ON "registro_de_acesso"("criado_em");
CREATE INDEX "registro_de_acesso_email_criado_em_idx" ON "registro_de_acesso"("email", "criado_em");
CREATE INDEX "registro_de_acesso_usuario_id_criado_em_idx" ON "registro_de_acesso"("usuario_id", "criado_em");

GRANT INSERT ON "registro_de_acesso" TO portal_app;
GRANT SELECT ON "registro_de_acesso" TO portal_plataforma;
