import { describe, expect, it } from 'vitest';
import { imagensDaPagina, problemasDaPagina, propsPadraoDoBloco } from './conferencia';
import { buscaDoMapa, dentroDoBrasil, ehChaveDeArquivo, enderecosDoMapa, enderecosDoVideo, idDoYoutube, lerCoordenadas } from './midia';
import { lerPagina } from './pagina';

const CHAVE = 'ncbT_TjY3j1kxH1i-HAyww';
const OUTRA_CHAVE = 'G--Z4yDnvKE6C23jCWZDnA';
const pagina = (...content: unknown[]) => ({ root: { props: {} }, content });

describe('vídeo do YouTube', () => {
  it('acha o código nos endereços que o YouTube usa', () => {
    for (const endereco of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      '  https://www.youtube.com/watch?v=dQw4w9WgXcQ  ',
    ]) {
      expect(idDoYoutube(endereco), endereco).toBe('dQw4w9WgXcQ');
    }
  });

  it('recusa o que não é vídeo do YouTube', () => {
    for (const endereco of [
      'https://vimeo.com/123456',
      'https://www.youtube.com/@camaramunicipal',
      'https://www.youtube.com/watch?v=curto',
      'https://youtube.com.golpe.example/watch?v=dQw4w9WgXcQ',
      'javascript:alert(1)',
      'https://user:senha@www.youtube.com/watch?v=dQw4w9WgXcQ',
      'dQw4w9WgXcQ',
    ]) {
      expect(idDoYoutube(endereco), endereco).toBeNull();
    }
  });

  it('a moldura é a sem cookies e só toca depois do clique', () => {
    expect(enderecosDoVideo('dQw4w9WgXcQ')).toEqual({
      moldura: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0',
      assistir: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
  });
});

describe('coordenadas do mapa', () => {
  it('lê como os aplicativos de mapa copiam', () => {
    expect(lerCoordenadas('-15.6467, -56.1326')).toEqual({ latitude: -15.6467, longitude: -56.1326 });
    expect(lerCoordenadas('-15.646700,-56.132600')).toEqual({ latitude: -15.6467, longitude: -56.1326 });
    expect(lerCoordenadas('-15.6467 -56.1326')).toEqual({ latitude: -15.6467, longitude: -56.1326 });
    expect(lerCoordenadas('-15,6467; -56,1326')).toEqual({ latitude: -15.6467, longitude: -56.1326 });
    expect(lerCoordenadas('−15.6467, −56.1326')).toEqual({ latitude: -15.6467, longitude: -56.1326 });
  });

  it('recusa o que não são duas coordenadas válidas', () => {
    for (const texto of ['', 'Rua das Flores, 100', '-15.6467', '-15.6467, -56.1326, 3', '95, -56', '1e3, 2', '-15.6467, abc']) {
      expect(lerCoordenadas(texto), texto).toBeNull();
    }
  });

  it('pega latitude e longitude trocadas (fora do Brasil)', () => {
    expect(dentroDoBrasil({ latitude: -15.6467, longitude: -56.1326 })).toBe(true);
    expect(dentroDoBrasil({ latitude: -56.1326, longitude: -15.6467 })).toBe(false);
  });

  it('o mapa procura as coordenadas, se houver, ou o endereço', () => {
    expect(buscaDoMapa('-15.6467, -56.1326', 'Rua das Flores, 100')).toBe('-15.6467,-56.1326');
    expect(buscaDoMapa('', ' Rua das Flores, 100 ')).toBe('Rua das Flores, 100');
    expect(buscaDoMapa('não são coordenadas', 'Rua das Flores, 100')).toBe('Rua das Flores, 100');
    expect(buscaDoMapa('', '  ')).toBeNull();
  });

  it('monta o mapa do Google, com chave (API oficial) ou sem', () => {
    const semChave = enderecosDoMapa('Rua das Flores, 100, Centro, Teste/MT');
    expect(semChave).toEqual({
      moldura: 'https://maps.google.com/maps?q=Rua%20das%20Flores%2C%20100%2C%20Centro%2C%20Teste%2FMT&z=17&hl=pt-BR&output=embed',
      abrir: 'https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%20100%2C%20Centro%2C%20Teste%2FMT',
      rota: 'https://www.google.com/maps/dir/?api=1&destination=Rua%20das%20Flores%2C%20100%2C%20Centro%2C%20Teste%2FMT',
    });
    expect(enderecosDoMapa('-15.6467,-56.1326', 'chave&teste').moldura).toBe(
      'https://www.google.com/maps/embed/v1/place?key=chave%26teste&q=-15.6467%2C-56.1326&zoom=17&language=pt-BR',
    );
  });
});

describe('blocos de vídeo, mapa e destaques', () => {
  it('chave de arquivo: só as que o painel gera', () => {
    expect(ehChaveDeArquivo(CHAVE)).toBe(true);
    expect(ehChaveDeArquivo('../../etc/passwd')).toBe(false);
    expect(ehChaveDeArquivo('')).toBe(false);
  });

  it('bloco recém-incluído começa vazio, para a pessoa preencher', () => {
    expect(propsPadraoDoBloco('Video')).toEqual({ titulo: 'Vídeo em destaque', url: '', texto: '', capa: '', descricaoDaCapa: '' });
    expect(propsPadraoDoBloco('Mapa')).toEqual({ titulo: 'Como chegar', coordenadas: '', endereco: '' });
    expect(propsPadraoDoBloco('Destaques')).toEqual({ titulo: 'Destaques', itens: [] });
  });

  it('aponta o que falta antes de publicar', () => {
    const problemas = problemasDaPagina(
      pagina(
        { type: 'Video', props: { id: 'v', titulo: 'Sessão', url: 'https://vimeo.com/1', capa: CHAVE, descricaoDaCapa: '' } },
        { type: 'Mapa', props: { id: 'm', titulo: 'Como chegar', coordenadas: '-56.1326, -15.6467' } },
        { type: 'Mapa', props: { id: 'm2', titulo: 'Como chegar', coordenadas: 'Rua das Flores' } },
        // Sem coordenadas: o mapa procura o endereço (do bloco ou do órgão), sem problema.
        { type: 'Mapa', props: { id: 'm3', titulo: 'Como chegar', coordenadas: '', endereco: '' } },
        {
          type: 'Destaques',
          props: {
            id: 'd',
            titulo: 'Destaques',
            itens: [
              { imagem: CHAVE, descricao: 'Fachada da Câmara', titulo: 'Conheça a Câmara', href: '/sobre' },
              { imagem: '', descricao: '', titulo: '', href: 'javascript:alert(1)' },
            ],
          },
        },
      ),
    );
    expect(problemas.map(({ blocoId, mensagem }) => [blocoId, mensagem])).toEqual([
      ['v', 'o endereço precisa ser de um vídeo do YouTube (como https://www.youtube.com/watch?v=…).'],
      ['v', 'descreva a capa para quem não enxerga (eMAG).'],
      ['m', 'as coordenadas ficam fora do Brasil: confira se a latitude (o primeiro número) e a longitude não estão trocadas.'],
      ['m2', 'as coordenadas não foram entendidas: use latitude e longitude (como -15.6467, -56.1326) ou deixe vazio para o mapa procurar o endereço.'],
      ['d', 'destaque 2: escolha a imagem.'],
      ['d', 'destaque 2: descreva a imagem para quem não enxerga (eMAG).'],
      ['d', 'destaque 2: falta o título.'],
      ['d', 'destaque 2: o link precisa ser uma página do portal (como /agenda) ou um endereço https completo.'],
    ]);
  });

  it('bloco certo passa, e a vitrine só desenha os destaques completos', () => {
    const certa = pagina(
      { type: 'Video', props: { id: 'v', titulo: 'Sessão', url: 'https://youtu.be/dQw4w9WgXcQ', capa: '', descricaoDaCapa: '' } },
      { type: 'Mapa', props: { id: 'm', titulo: 'Como chegar', coordenadas: '-15.6467, -56.1326', endereco: '' } },
      { type: 'Destaques', props: { id: 'd', titulo: 'Destaques', itens: [{ imagem: CHAVE, descricao: 'Fachada', titulo: 'A Câmara', texto: '', href: '' }] } },
    );
    expect(problemasDaPagina(certa)).toEqual([]);

    const { blocos } = lerPagina(
      pagina({
        type: 'Destaques',
        props: { id: 'd', titulo: 'Destaques', itens: [{ imagem: CHAVE, descricao: 'Fachada', titulo: 'A Câmara', href: '//golpe.example' }, { titulo: 'sem imagem' }] },
      }),
    );
    expect(blocos[0]).toMatchObject({ tipo: 'Destaques', props: { itens: [{ imagem: CHAVE, titulo: 'A Câmara', href: '', texto: '' }] } });
  });

  it('lista as imagens que a página usa, para conferir no banco', () => {
    const usadas = imagensDaPagina(
      pagina(
        { type: 'Video', props: { id: 'v', capa: CHAVE } },
        { type: 'Destaques', props: { id: 'd', itens: [{ imagem: OUTRA_CHAVE }, { imagem: 'não é chave' }] } },
        { type: 'Texto', props: { id: 't', texto: CHAVE } },
      ),
    );
    expect(usadas).toEqual([
      { blocoId: 'v', bloco: 'Vídeo', onde: 'a capa', chave: CHAVE },
      { blocoId: 'd', bloco: 'Destaques', onde: 'destaque 1', chave: OUTRA_CHAVE },
    ]);
  });
});
