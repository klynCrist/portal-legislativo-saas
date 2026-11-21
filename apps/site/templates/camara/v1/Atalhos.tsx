/** Atalhos numerados do eMAG (padrão gov.br): 1 conteúdo, 2 menu, 3 busca, 4 rodapé. */
const ATALHOS = [
  { href: '#conteudo', tecla: '1', rotulo: 'Ir para o conteúdo' },
  { href: '#menu-principal', tecla: '2', rotulo: 'Ir para o menu' },
  { href: '#busca', tecla: '3', rotulo: 'Ir para a busca' },
  { href: '#rodape', tecla: '4', rotulo: 'Ir para o rodapé' },
] as const;

export function Atalhos() {
  return (
    <nav aria-label="Atalhos de navegação">
      <ul>
        {ATALHOS.map(({ href, tecla, rotulo }) => (
          <li key={href}>
            <a
              href={href}
              // biome-ignore lint/a11y/noAccessKey: atalhos numerados são recomendação do eMAG (padrão gov.br) e estão documentados em /acessibilidade.
              accessKey={tecla}
              className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-gray-900 focus:shadow-lg focus:outline-2 focus:outline-offset-2"
            >
              {rotulo} [{tecla}]
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
