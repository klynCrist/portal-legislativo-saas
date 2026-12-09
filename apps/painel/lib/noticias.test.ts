import { describe, expect, it } from 'vitest';
import { lerFormularioDeNoticia } from './noticias';

const CUIABA = 'America/Cuiaba';
const AGORA = new Date('2026-11-21T12:00:00Z');

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = { titulo: 'Sessão aprova o orçamento', conteudo: '<p>Texto.</p>', status: 'RASCUNHO' };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário de notícia', () => {
  it('gera o endereço a partir do título e deixa vazios como nulos', () => {
    const leitura = lerFormularioDeNoticia(formulario({ resumo: '  ', autor: '' }), CUIABA, AGORA);
    expect(leitura).toEqual({
      ok: true,
      dados: {
        titulo: 'Sessão aprova o orçamento',
        slug: 'sessao-aprova-o-orcamento',
        resumo: null,
        conteudo: '<p>Texto.</p>',
        autor: null,
        categoriaId: null,
        status: 'RASCUNHO',
        publicadaEm: null,
        imagemArquivoId: null,
        imagemDescricao: null,
        creditoImagem: null,
      },
    });
  });

  it('grava o texto rico limpo e recusa o texto vazio ou grande demais', () => {
    const sujo = lerFormularioDeNoticia(
      formulario({ conteudo: '<p onclick="x()">Oi <script>alert(1)</script><strong>mundo</strong></p><p></p>' }),
      CUIABA,
      AGORA,
    );
    expect(sujo.ok && sujo.dados.conteudo).toBe('<p>Oi <strong>mundo</strong></p>');

    const vazio = lerFormularioDeNoticia(formulario({ conteudo: '<p></p><p><br></p>' }), CUIABA, AGORA);
    expect(!vazio.ok && vazio.erros.conteudo).toBe('Escreva o texto da notícia.');

    const grande = lerFormularioDeNoticia(formulario({ conteudo: `<p>${'a'.repeat(50_001)}</p>` }), CUIABA, AGORA);
    expect(!grande.ok && grande.erros.conteudo).toBe('O texto passou do limite de 50.000 caracteres.');
  });

  it('com imagem, exige a descrição e guarda descrição e crédito', () => {
    const semDescricao = lerFormularioDeNoticia(formulario({}), CUIABA, AGORA, 'arquivo-1');
    expect(!semDescricao.ok && Object.keys(semDescricao.erros)).toEqual(['imagemDescricao']);

    const comDescricao = lerFormularioDeNoticia(
      formulario({ imagemDescricao: ' Plenário durante a sessão ', creditoImagem: 'Foto: Assessoria' }),
      CUIABA,
      AGORA,
      'arquivo-1',
    );
    expect(comDescricao.ok && comDescricao.dados).toMatchObject({
      imagemArquivoId: 'arquivo-1',
      imagemDescricao: 'Plenário durante a sessão',
      creditoImagem: 'Foto: Assessoria',
    });
  });

  it('publicar sem data publica agora; com data, usa a hora local do órgão', () => {
    const agora = lerFormularioDeNoticia(formulario({ status: 'PUBLICADA' }), CUIABA, AGORA);
    expect(agora.ok && agora.dados.publicadaEm).toEqual(AGORA);

    const agendada = lerFormularioDeNoticia(formulario({ status: 'PUBLICADA', publicadaEm: '2026-11-25T09:00' }), CUIABA, AGORA);
    expect(agendada.ok && agendada.dados.publicadaEm?.toISOString()).toBe('2026-11-25T13:00:00.000Z');
  });

  it('aponta o erro no campo e devolve o que foi digitado', () => {
    const leitura = lerFormularioDeNoticia(formulario({ titulo: 'Oi', slug: 'Com Espaço', conteudo: ' ' }), CUIABA, AGORA);
    expect(leitura.ok).toBe(false);
    if (leitura.ok) return;
    expect(Object.keys(leitura.erros).sort()).toEqual(['conteudo', 'slug', 'titulo']);
    expect(leitura.valores.titulo).toBe('Oi');
  });

  it('recusa situação desconhecida, data inválida e título sem letras nem números', () => {
    expect(lerFormularioDeNoticia(formulario({ status: 'APAGADA' }), CUIABA, AGORA).ok).toBe(false);
    const data = lerFormularioDeNoticia(formulario({ publicadaEm: '31/12/2026' }), CUIABA, AGORA);
    expect(!data.ok && data.erros.publicadaEm).toBe('Data e hora inválidas.');
    const titulo = lerFormularioDeNoticia(formulario({ titulo: '!!!!!!' }), CUIABA, AGORA);
    expect(!titulo.ok && titulo.erros.titulo).toBe('O título precisa ter letras ou números.');
  });
});
