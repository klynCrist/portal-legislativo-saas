-- Permissões das contas, vínculos e protocolos (P3 e P8 da revisão de 2026-12-14).
--
-- O RLS isola os dados de cada órgão, mas as tabelas do Better Auth são globais, e o papel
-- do painel (`portal_app`) podia tudo nelas: com o painel comprometido, dava para se
-- vincular como responsável de outro órgão, virar super admin, renomear e apagar órgãos.
-- Aqui o painel fica só com o que o Better Auth e as telas usam de fato. O que é da equipe
-- WWS (órgãos, convites, papéis) passa pelo `portal_plataforma`.

-- Órgão: o painel só lê. Criar, renomear (o slug é o endereço da vitrine) e apagar é com o
-- Super Admin.
REVOKE INSERT, UPDATE, DELETE ON "organization" FROM portal_app;

-- Conta: o painel não apaga (apagar leva vínculos e sessões junto) e só muda as colunas que
-- o Better Auth muda (nome, e-mail, 2FA, banimento vencido). O papel global, nunca.
REVOKE DELETE ON "user", "account" FROM portal_app;
REVOKE UPDATE ON "user" FROM portal_app;
GRANT UPDATE ("name", "email", "emailVerified", "image", "updatedAt", "twoFactorEnabled",
              "banned", "banReason", "banExpires")
  ON "user" TO portal_app;
-- No cadastro, o Better Auth grava o papel padrão ("user"): a coluna precisa estar no
-- INSERT, então o gatilho garante que o painel não crie conta com outro papel.
CREATE FUNCTION "conta_do_painel_sem_papel_global"() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  IF current_user = 'portal_app' AND NEW."role" IS NOT NULL AND NEW."role" <> 'user' THEN
    RAISE EXCEPTION 'O painel não cria conta com papel global.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "conta_do_painel_sem_papel_global" BEFORE INSERT ON "user"
  FOR EACH ROW EXECUTE FUNCTION "conta_do_painel_sem_papel_global"();

-- Convite: o Super Admin cria e cancela; o painel só lê e muda a situação (aceite e recusa).
REVOKE INSERT, UPDATE, DELETE ON "invitation" FROM portal_app;
GRANT UPDATE ("status") ON "invitation" TO portal_app;

-- Vínculo: o painel não muda papel nem tira ninguém (isso é do Super Admin), e só cria o
-- vínculo de um convite aceito, com o mesmo órgão, e-mail e papel. O Better Auth marca o
-- convite como aceito antes de criar o vínculo.
REVOKE UPDATE, DELETE ON "member" FROM portal_app;
ALTER TABLE "member" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "member" FORCE ROW LEVEL SECURITY;
-- Ler continua global: o login vê os órgãos da pessoa, e cada página confere o vínculo.
CREATE POLICY "painel_le_os_vinculos" ON "member" FOR SELECT TO portal_app
  USING (true);
CREATE POLICY "painel_vincula_por_convite" ON "member" FOR INSERT TO portal_app
  WITH CHECK (EXISTS (
    SELECT 1
      FROM "invitation" i
      JOIN "user" u ON lower(u."email") = lower(i."email")
     WHERE i."organizationId" = "member"."organizationId"
       AND u."id" = "member"."userId"
       AND i."role" = "member"."role"
       AND i."status" = 'accepted'
       AND i."expiresAt" > now()
  ));

-- Protocolo (P8): a vitrine podia escrever qualquer número no contador, inclusive zerar o
-- de outro órgão (o `app.orgao_id` é ela quem fixa), e os protocolos seguintes colidiam. Agora
-- ela só pede o próximo número a esta função, que só avança. Comprometida, a vitrine ainda
-- pode pular números, mas não repetir.
CREATE FUNCTION "proximo_numero_de_protocolo"("canal_pedido" TEXT, "ano_pedido" INTEGER) RETURNS INTEGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, pg_temp
  AS $$
DECLARE
  orgao TEXT := current_setting('app.orgao_id', true);
  numero INTEGER;
BEGIN
  IF orgao IS NULL OR orgao = '' THEN
    RAISE EXCEPTION 'Sem órgão na transação.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF "canal_pedido" NOT IN ('OUV', 'SIC', 'LGPD') OR "ano_pedido" NOT BETWEEN 2000 AND 2200 THEN
    RAISE EXCEPTION 'Canal ou ano inválido: % %', "canal_pedido", "ano_pedido" USING ERRCODE = 'invalid_parameter_value';
  END IF;
  INSERT INTO "contador_de_protocolo" AS c ("orgao_id", "canal", "ano", "ultimo")
    VALUES (orgao, "canal_pedido", "ano_pedido", 1)
    ON CONFLICT ("orgao_id", "canal", "ano") DO UPDATE SET "ultimo" = c."ultimo" + 1
    RETURNING c."ultimo" INTO numero;
  RETURN numero;
END $$;
REVOKE ALL ON FUNCTION "proximo_numero_de_protocolo"(TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "proximo_numero_de_protocolo"(TEXT, INTEGER) TO portal_vitrine;
REVOKE SELECT, INSERT, UPDATE ON "contador_de_protocolo" FROM portal_vitrine;
