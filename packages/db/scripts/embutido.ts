import EmbeddedPostgres from 'embedded-postgres';

/**
 * Cluster PostgreSQL embutido (desenvolvimento e testes). Sempre UTF-8: no
 * Windows, o padrão do initdb seria WIN1252, que não guarda emojis e outros
 * caracteres que o cidadão pode digitar. O provedor `builtin` (Postgres 17) dá
 * maiúsculas/minúsculas Unicode sem depender do locale do sistema.
 */
export function criarPostgresEmbutido(opcoes: {
  pasta: string;
  porta: number;
  senhaSuperusuario: string;
  persistente: boolean;
  silencioso?: boolean;
}): EmbeddedPostgres {
  return new EmbeddedPostgres({
    databaseDir: opcoes.pasta,
    port: opcoes.porta,
    user: 'postgres',
    password: opcoes.senhaSuperusuario,
    authMethod: 'scram-sha-256',
    persistent: opcoes.persistente,
    initdbFlags: [
      '--encoding=UTF8',
      '--locale=C',
      '--locale-provider=builtin',
      '--builtin-locale=C.UTF-8',
    ],
    onLog: () => {},
    ...(opcoes.silencioso ? { onError: () => {} } : {}),
  });
}
