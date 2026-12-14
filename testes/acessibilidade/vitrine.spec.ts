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
  // Página própria (Fase 8a), criada pelo seed: cabeçalho com o título e blocos embaixo.
  '/historia-da-camara',
  '/noticias',
  '/agenda',
  '/documentos',
  '/transparencia',
  // Página de cada seção: com arquivos e links, com o filtro (lista filtrada) e vazia.
  '/transparencia/planejamento-e-prestacao-de-contas',
  '/transparencia/licitacoes-e-contratos',
  '/transparencia/planejamento-e-prestacao-de-contas?ano=2026&q=relat%C3%B3rio',
  '/transparencia/outras-informacoes',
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

/**
 * A página inicial da Câmara de Exemplo, que o seed monta com os blocos e as opções que a
 * página padrão (a da Câmara de Teste) não usa: números, carrossel de notícias, banner,
 * fundo em gradiente e o cartão da agenda dentro da faixa. O órgão vem do host.
 */
function inicioDaCamaraDeExemplo(baseURL: string | undefined): string {
  const endereco = new URL('/', baseURL);
  endereco.hostname = 'camara-exemplo.localhost';
  return endereco.toString();
}

test('sem problemas de acessibilidade na página inicial com os outros blocos (Câmara de Exemplo)', async ({ page, baseURL }) => {
  await page.goto(inicioDaCamaraDeExemplo(baseURL));
  await expect(page.getByRole('heading', { name: 'A Câmara em números' })).toBeVisible();
  await conferir(page);
});

/**
 * Câmara com o contrato bloqueado (Fase 7a, `SEED_ORGAO_BLOQUEADO`): qualquer página do
 * portal vira a de indisponível, só com os contatos oficiais.
 */
for (const caminho of ['/', '/noticias']) {
  test(`sem problemas de acessibilidade no portal indisponível (contrato bloqueado), em ${caminho}`, async ({ page, baseURL }) => {
    const endereco = new URL(caminho, baseURL);
    endereco.hostname = 'camara-bloqueada.localhost';
    await page.goto(endereco.toString());
    await expect(page.getByRole('heading', { level: 1, name: 'Portal temporariamente indisponível' })).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
    // A página do portal nem é desenhada: a notícia do órgão não vai, nem escondida nos dados.
    expect(await page.content()).not.toContain('Notícia do portal bloqueado');
    await conferir(page);
  });
}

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

/**
 * Menu com grupos (Fase 8b): o grupo abre a lista de links (com a página própria que o seed
 * pôs no grupo), o axe confere com ela aberta, e Esc fecha e devolve o foco ao botão.
 */
test('menu com grupos: abre, passa no axe aberto e fecha com Esc', async ({ page }) => {
  await page.goto('/');
  const grupo = page.getByRole('button', { name: 'A Câmara' });
  await expect(grupo).toHaveAttribute('aria-expanded', 'false');
  await grupo.click();
  await expect(grupo).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: 'História da Câmara' })).toBeVisible();
  await conferir(page);
  await page.keyboard.press('Escape');
  await expect(grupo).toHaveAttribute('aria-expanded', 'false');
  await expect(grupo).toBeFocused();
  await expect(page.getByRole('link', { name: 'História da Câmara' })).toBeHidden();
});

test('menu com grupos no celular: o grupo abre dentro da gaveta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('navigation', { name: 'Menu principal' });
  await menu.getByRole('button', { name: 'Atendimento' }).click();
  await expect(menu.getByRole('link', { name: 'Ouvidoria' })).toBeVisible();
  await conferir(page);
});

test.describe('com alto contraste e fonte em 200%', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('a11y-contraste', 'alto');
      localStorage.setItem('a11y-escala-fonte', '5');
    });
  });

  for (const caminho of [
    '/',
    '/noticias',
    '/agenda',
    '/ouvidoria',
    '/transparencia',
    '/transparencia/planejamento-e-prestacao-de-contas?ano=2026&q=relat%C3%B3rio',
  ]) {
    test(`sem problemas de acessibilidade em ${caminho}`, async ({ page }) => {
      await page.goto(caminho);
      await conferir(page);
    });
  }

  test('com o grupo do menu aberto', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'A Câmara' }).click();
    await expect(page.getByRole('link', { name: 'História da Câmara' })).toBeVisible();
    await conferir(page);
  });

  test('sem problemas de acessibilidade na página inicial com os outros blocos (Câmara de Exemplo)', async ({ page, baseURL }) => {
    await page.goto(inicioDaCamaraDeExemplo(baseURL));
    await conferir(page);
  });
});
