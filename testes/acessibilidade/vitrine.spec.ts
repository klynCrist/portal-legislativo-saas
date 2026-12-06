/**
 * Acessibilidade da vitrine (eMAG, que segue o WCAG): cada página do Template Câmara v1
 * passa pelo axe nas regras do WCAG 2.2, níveis A e AA, com o conteúdo do seed. Também
 * com alto contraste e fonte em 200%, como a barra de acessibilidade deixa o cidadão usar.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const NORMAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const PAGINAS = [
  '/',
  '/sobre',
  '/noticias',
  '/agenda',
  '/documentos',
  '/transparencia',
  '/vereadores',
  '/mesa-diretora',
  '/comissoes',
  '/ouvidoria',
  '/ouvidoria/consulta',
  '/e-sic',
  '/e-sic/consulta',
  '/e-sic/relatorio',
  '/privacidade',
  '/privacidade/solicitacao',
  '/privacidade/solicitacao/consulta',
  '/acessibilidade',
  '/mapa-do-site',
  '/busca?q=sess%C3%A3o',
  // A página de "não encontrada" também é do template.
  '/pagina-que-nao-existe',
];

/** Páginas de detalhe: o primeiro item de cada lista (o seed tem conteúdo em todas). */
const DETALHES: [lista: string, seletor: string][] = [
  ['/noticias', 'a[href^="/noticias/"]'],
  ['/vereadores', 'a[href^="/vereadores/"]'],
  ['/documentos', 'a[href^="/documentos/"]'],
];

async function conferir(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(NORMAS)
    // VLibras é o widget do governo federal: fica fora (e nem carrega, ver abaixo).
    .exclude('[vw]')
    .analyze();
  const problemas = violations.map((violacao) => ({
    regra: violacao.id,
    impacto: violacao.impact,
    ajuda: violacao.help,
    onde: violacao.nodes.map((no) => `${no.target.join(' ')}: ${no.html.slice(0, 160)}`),
  }));
  expect(problemas).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  // O VLibras vem de vlibras.gov.br: sem ele o teste não depende da rede de fora.
  await page.route('https://vlibras.gov.br/**', (rota) => rota.abort());
});

for (const caminho of PAGINAS) {
  test(`sem problemas de acessibilidade em ${caminho}`, async ({ page }) => {
    await page.goto(caminho);
    await conferir(page);
  });
}

for (const [lista, seletor] of DETALHES) {
  test(`sem problemas de acessibilidade no primeiro item de ${lista}`, async ({ page }) => {
    await page.goto(lista);
    const endereco = await page.locator(`main ${seletor}`).first().getAttribute('href');
    expect(endereco, `nenhum link em ${lista}`).toBeTruthy();
    await page.goto(endereco ?? lista);
    await conferir(page);
  });
}

test.describe('com alto contraste e fonte em 200%', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('a11y-contraste', 'alto');
      localStorage.setItem('a11y-escala-fonte', '5');
    });
  });

  for (const caminho of ['/', '/noticias', '/agenda', '/ouvidoria', '/transparencia']) {
    test(`sem problemas de acessibilidade em ${caminho}`, async ({ page }) => {
      await page.goto(caminho);
      await conferir(page);
    });
  }
});
