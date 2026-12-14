/**
 * Configuração do Puck para o Template Câmara v1 (Fases 6b e 6c): os blocos de
 * `@portal/blocos`, com os campos de cada um em português, e os textos da interface do
 * Puck traduzidos. O construtor não desenha os blocos (a prévia é a própria vitrine,
 * numa moldura), então cada bloco tem um desenho vazio.
 *
 * O campo de imagem (que envia e escolhe da biblioteca, com Server Actions) chega de
 * fora: assim esta configuração não puxa código de servidor e os testes a carregam.
 */
import {
  AVISO_DO_EXEMPLO,
  BLOCOS_CAMARA_V1,
  blocoPermitido,
  FUNDOS_DA_ABERTURA,
  FUNDOS_DOS_NUMEROS,
  ICONES_DO_ACESSO,
  LAYOUTS_DAS_NOTICIAS,
  LIMITES_CAMARA_V1,
  NOMES_DOS_FUNDOS_DA_ABERTURA,
  NOMES_DOS_FUNDOS_DOS_NUMEROS,
  NOMES_DOS_ICONES,
  NOMES_DOS_LAYOUTS_DAS_NOTICIAS,
  NUMEROS_DE_EXEMPLO,
  type PropsDoBloco,
  propsPadraoDoBloco,
  TAMANHO_DO_TITULO_DA_PAGINA,
  type TipoDeBloco,
  type TipoDePagina,
} from '@portal/blocos';
import type { Config, Dictionary, Viewports } from '@puckeditor/core';
import type { ComponentType } from 'react';

type PropsDosBlocos = { [T in TipoDeBloco]: PropsDoBloco<T> };
export type ConfigDoConstrutor = Config<{ components: PropsDosBlocos; root: { titulo: string } }>;

const L = LIMITES_CAMARA_V1;

const QUANTIDADES = Array.from({ length: L.quantidade.maximo - L.quantidade.minimo + 1 }, (_, n) => {
  const valor = n + L.quantidade.minimo;
  return { label: String(valor), value: valor };
});

const simOuNao = (sim: string, nao: string) => [
  { label: sim, value: true },
  { label: nao, value: false },
];

const titulo = (maximo: number, opcional = false) => ({
  type: 'text' as const,
  label: `Título${opcional ? ' (opcional)' : ''}, até ${maximo} caracteres`,
});

/** O desenho fica na vitrine: aqui, nada. */
const semDesenho = () => <></>;

/** O que o campo de imagem recebe (o componente de verdade fica em `CampoDaImagem.tsx`). */
export interface PropsDoCampoDeImagemNaConfig {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (chave: string) => void;
  somenteLeitura?: boolean;
}

/** O que o campo de texto rico recebe (o editor de verdade fica em `components/EditorDeTextoRico.tsx`). */
export interface PropsDoCampoDeTextoRicoNaConfig {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (html: string) => void;
  somenteLeitura?: boolean;
}

const DESTAQUE_NOVO = { imagem: '', descricao: '', titulo: 'Novo destaque', etiqueta: '', texto: '', href: '' };

/** Número novo na lista: também marcado como exemplo, para não publicar sem a pessoa trocar. */
const NUMERO_NOVO = { numero: '10', rotulo: 'Novo número', descricao: AVISO_DO_EXEMPLO };

/** Opções de um campo de escolha a partir da lista de valores e dos nomes de `@portal/blocos`. */
function opcoes<T extends string>(valores: readonly T[], nomes: Record<T, string>) {
  return valores.map((valor) => ({ label: nomes[valor], value: valor }));
}

/**
 * A configuração de um tipo de página. A página própria (Fase 8a) tem o título na raiz
 * (em "Página", quando nenhum bloco está escolhido) e não tem os blocos só da inicial.
 */
export function criarConfigDoConstrutor(
  CampoDaImagem: ComponentType<PropsDoCampoDeImagemNaConfig>,
  CampoDeTextoRico: ComponentType<PropsDoCampoDeTextoRicoNaConfig>,
  tipoDePagina: TipoDePagina = 'inicial',
): ConfigDoConstrutor {
  const config = configDeTodosOsBlocos(CampoDaImagem, CampoDeTextoRico);
  if (tipoDePagina === 'inicial') return config;
  const permitidos = Object.fromEntries(
    Object.entries(config.components).filter(([tipo]) => blocoPermitido(tipo as TipoDeBloco, tipoDePagina)),
  ) as ConfigDoConstrutor['components'];
  return {
    ...config,
    root: {
      fields: { titulo: { type: 'text', label: `Título da página, até ${TAMANHO_DO_TITULO_DA_PAGINA} caracteres (aparece no topo dela)` } },
      defaultProps: { titulo: '' },
    },
    components: permitidos,
  };
}

function configDeTodosOsBlocos(
  CampoDaImagem: ComponentType<PropsDoCampoDeImagemNaConfig>,
  CampoDeTextoRico: ComponentType<PropsDoCampoDeTextoRicoNaConfig>,
): ConfigDoConstrutor {
  const imagem = (rotulo: string) => ({
    type: 'custom' as const,
    label: rotulo,
    render: ({ id, value, onChange, readOnly }: { id: string; value: string; onChange: (valor: string) => void; readOnly?: boolean }) => (
      <CampoDaImagem id={id} rotulo={rotulo} valor={value ?? ''} aoMudar={onChange} somenteLeitura={readOnly} />
    ),
  });
  const textoRico = (rotulo: string) => ({
    type: 'custom' as const,
    label: rotulo,
    render: ({ id, value, onChange, readOnly }: { id: string; value: string; onChange: (valor: string) => void; readOnly?: boolean }) => (
      <CampoDeTextoRico id={id} rotulo={rotulo} valor={value ?? ''} aoMudar={onChange} somenteLeitura={readOnly} />
    ),
  });

  return {
  // Na inicial, a raiz não tem campos: o título é fixo e não aparece na vitrine.
  root: { defaultProps: { titulo: 'Página inicial' } },
  components: {
    Abertura: {
      label: BLOCOS_CAMARA_V1.Abertura.rotulo,
      fields: {
        resumo: {
          type: 'textarea',
          label: `Resumo, até ${L.resumo} caracteres (vazio: o começo do texto “Sobre” da Câmara)`,
        },
        mostrarAgenda: { type: 'radio', label: 'Próximos eventos ao lado', options: simOuNao('Mostrar', 'Não mostrar') },
        fundo: {
          type: 'radio',
          label: 'Fundo da faixa (sempre na cor da Câmara, com o contraste conferido)',
          options: opcoes(FUNDOS_DA_ABERTURA, NOMES_DOS_FUNDOS_DA_ABERTURA),
        },
        cartaoFlutuante: {
          type: 'radio',
          label: 'Cartão dos próximos eventos',
          options: simOuNao('Flutuando sobre a curva da faixa', 'Dentro da faixa'),
        },
      },
      defaultProps: propsPadraoDoBloco('Abertura'),
      render: semDesenho,
    },
    AcessoRapido: {
      label: BLOCOS_CAMARA_V1.AcessoRapido.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        itens: {
          type: 'array',
          label: `Atalhos (até ${L.itensDoAcesso})`,
          max: L.itensDoAcesso,
          min: 1,
          arrayFields: {
            rotulo: { type: 'text', label: `Nome, até ${L.rotulo} caracteres` },
            descricao: { type: 'text', label: `Descrição (opcional), até ${L.descricao} caracteres` },
            href: { type: 'text', label: 'Link: página do portal (como /agenda) ou endereço https completo' },
            icone: { type: 'select', label: 'Ícone', options: ICONES_DO_ACESSO.map((icone) => ({ label: NOMES_DOS_ICONES[icone], value: icone })) },
          },
          defaultItemProps: { rotulo: 'Novo atalho', descricao: '', href: '/', icone: 'documento' },
          getItemSummary: (item, indice = 0) => item.rotulo || `Atalho ${indice + 1}`,
        },
      },
      defaultProps: propsPadraoDoBloco('AcessoRapido'),
      render: semDesenho,
    },
    UltimasNoticias: {
      label: BLOCOS_CAMARA_V1.UltimasNoticias.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        layout: {
          type: 'radio',
          label: 'Como as notícias aparecem',
          options: opcoes(LAYOUTS_DAS_NOTICIAS, NOMES_DOS_LAYOUTS_DAS_NOTICIAS),
        },
        quantidade: {
          type: 'select',
          label: 'Quantas notícias (na grade mista, 5 preenchem a grade; com menos, ela se ajusta)',
          options: QUANTIDADES,
        },
      },
      defaultProps: propsPadraoDoBloco('UltimasNoticias'),
      render: semDesenho,
    },
    Agenda: {
      label: BLOCOS_CAMARA_V1.Agenda.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        quantidade: { type: 'select', label: 'Quantos eventos', options: QUANTIDADES },
      },
      defaultProps: propsPadraoDoBloco('Agenda'),
      render: semDesenho,
    },
    Numeros: {
      label: BLOCOS_CAMARA_V1.Numeros.rotulo,
      fields: {
        titulo: titulo(L.titulo, true),
        fundo: { type: 'radio', label: 'Fundo da faixa', options: opcoes(FUNDOS_DOS_NUMEROS, NOMES_DOS_FUNDOS_DOS_NUMEROS) },
        itens: {
          type: 'array',
          label: `Números (até ${L.itensDosNumeros}). Os de exemplo não publicam: troque pelos da Câmara`,
          max: L.itensDosNumeros,
          min: 1,
          arrayFields: {
            numero: { type: 'text', label: `Número, como 42, 5.000, 98% ou R$ 1,2 mi (até ${L.numero} caracteres)` },
            rotulo: { type: 'text', label: `O que ele conta, como “Projetos aprovados” (até ${L.rotulo} caracteres)` },
            descricao: { type: 'text', label: `Referência (opcional), como “em 2026” (até ${L.descricao} caracteres)` },
          },
          defaultItemProps: NUMERO_NOVO,
          getItemSummary: (item, indice = 0) => [item.numero, item.rotulo].filter(Boolean).join(' ') || `Número ${indice + 1}`,
        },
      },
      defaultProps: { ...propsPadraoDoBloco('Numeros'), itens: NUMEROS_DE_EXEMPLO.map((item) => ({ ...item })) },
      render: semDesenho,
    },
    MesaDiretora: {
      label: BLOCOS_CAMARA_V1.MesaDiretora.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        comAtendimento: { type: 'radio', label: 'Contatos de atendimento ao lado', options: simOuNao('Mostrar', 'Não mostrar') },
      },
      defaultProps: propsPadraoDoBloco('MesaDiretora'),
      render: semDesenho,
    },
    Destaques: {
      label: BLOCOS_CAMARA_V1.Destaques.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        itens: {
          type: 'array',
          label: `Destaques (até ${L.itensDosDestaques})`,
          max: L.itensDosDestaques,
          min: 1,
          arrayFields: {
            imagem: imagem('Imagem'),
            descricao: { type: 'text', label: `Descrição da imagem para quem não enxerga (eMAG), até ${L.descricaoDaImagem} caracteres` },
            titulo: { type: 'text', label: `Título, até ${L.titulo} caracteres` },
            etiqueta: { type: 'text', label: `Etiqueta (opcional), como “PNTP 2026”, até ${L.etiqueta} caracteres` },
            texto: { type: 'textarea', label: `Texto (opcional), até ${L.textoCurto} caracteres` },
            href: { type: 'text', label: 'Link (opcional): página do portal (como /agenda) ou endereço https completo' },
          },
          defaultItemProps: DESTAQUE_NOVO,
          getItemSummary: (item, indice = 0) => item.titulo || `Destaque ${indice + 1}`,
        },
      },
      defaultProps: { ...propsPadraoDoBloco('Destaques'), itens: [DESTAQUE_NOVO] },
      render: semDesenho,
    },
    Banner: {
      label: BLOCOS_CAMARA_V1.Banner.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        texto: { type: 'textarea', label: `Texto (opcional), até ${L.textoCurto} caracteres` },
        imagem: imagem('Imagem de fundo (opcional): aparece escurecida, para o texto branco ter contraste; sem ela, a cor da Câmara'),
        descricaoDaImagem: { type: 'text', label: `Descrição da imagem para quem não enxerga (se houver imagem), até ${L.descricaoDaImagem} caracteres` },
        botao: { type: 'text', label: `Texto do botão (opcional), como “Participe”, até ${L.rotuloDoBotao} caracteres` },
        link: { type: 'text', label: 'Link do botão: página do portal (como /ouvidoria) ou endereço https completo' },
      },
      defaultProps: { ...propsPadraoDoBloco('Banner'), titulo: 'Título da campanha', texto: 'Uma frase curta que convida o cidadão a participar.' },
      render: semDesenho,
    },
    Video: {
      label: BLOCOS_CAMARA_V1.Video.rotulo,
      fields: {
        // O título também nomeia o vídeo para o leitor de tela: melhor o nome da sessão que "Vídeo".
        titulo: { type: 'text', label: `Título (ex.: Sessão ordinária de 2 de dezembro), até ${L.titulo} caracteres` },
        url: { type: 'text', label: 'Endereço do vídeo no YouTube (como https://www.youtube.com/watch?v=…)' },
        texto: { type: 'textarea', label: `Texto sobre o vídeo (opcional), até ${L.textoCurto} caracteres` },
        capa: imagem('Capa (opcional): aparece antes do clique; sem ela, um cartão com o título'),
        descricaoDaCapa: { type: 'text', label: `Descrição da capa para quem não enxerga (se houver capa), até ${L.descricaoDaImagem} caracteres` },
      },
      defaultProps: propsPadraoDoBloco('Video'),
      render: semDesenho,
    },
    Mapa: {
      label: BLOCOS_CAMARA_V1.Mapa.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        endereco: {
          type: 'text',
          label: `Endereço que o mapa procura e mostra (vazio: o dos dados do órgão), até ${L.enderecoPostal} caracteres`,
        },
        coordenadas: {
          type: 'text',
          label:
            'Coordenadas (opcional): latitude e longitude, como -15.6467, -56.1326, para marcar o ponto exato em vez de procurar o endereço (no Google Maps, clique com o botão direito no prédio e copie)',
        },
      },
      defaultProps: propsPadraoDoBloco('Mapa'),
      render: semDesenho,
    },
    Texto: {
      label: BLOCOS_CAMARA_V1.Texto.rotulo,
      fields: {
        titulo: titulo(L.tituloDoTexto, true),
        texto: textoRico(`Texto, até ${L.texto} caracteres`),
      },
      defaultProps: propsPadraoDoBloco('Texto'),
      render: semDesenho,
    },
  },
  };
}

/** Larguras da prévia. */
export const LARGURAS_DA_PREVIA: Viewports = [
  { width: 390, height: 'auto', label: 'Celular', icon: 'Smartphone' },
  { width: 820, height: 'auto', label: 'Tablet', icon: 'Tablet' },
  { width: 1280, height: 'auto', label: 'Computador', icon: 'Monitor' },
];

/** Os textos da interface do Puck, em português. */
export const DICIONARIO_DO_CONSTRUTOR: Dictionary = {
  'header-publish': 'Publicar',
  'header-undo': 'Desfazer',
  'header-redo': 'Refazer',
  'header-toggle-leftsidebar': 'Mostrar ou esconder a barra da esquerda',
  'header-toggle-rightsidebar': 'Mostrar ou esconder a barra da direita',
  'header-toggle-menubar': 'Mostrar ou esconder o menu',
  'action-selectparent': 'Selecionar o bloco de fora',
  'action-drag': 'Arraste para mudar a ordem',
  'action-duplicate': 'Duplicar',
  'action-delete': 'Remover',
  'label-page': 'Página',
  'label-component': 'Bloco',
  'outline-empty': 'Nenhum bloco na página',
  'outline-item-collapse': 'Recolher',
  'outline-item-expand': 'Expandir',
  'outline-header-title': 'Blocos da página',
  'outline-header-collapseall': 'Recolher todos',
  'outline-item-duplicate': 'Duplicar',
  'outline-item-delete': 'Remover',
  'drawer-category-collapse': 'Recolher {title}',
  'drawer-category-expand': 'Expandir {title}',
  'drawer-category-other': 'Outros',
  'canvas-noconfig': 'O bloco {type} não existe neste template',
  'field-readonly': 'Só leitura',
  'field-arrayitem-summary': 'Item {index}',
  'field-arrayitem-duplicate': 'Duplicar',
  'field-arrayitem-delete': 'Remover',
  'field-external-selectdata': 'Escolher',
  'field-external-search': 'Buscar',
  'field-external-togglefilters': 'Mostrar ou esconder os filtros',
  'field-external-item': 'Item',
  'field-external-result-singular': '{count} resultado',
  'field-external-result-plural': '{count} resultados',
  'field-richtext-bold': 'Negrito',
  'field-richtext-italic': 'Itálico',
  'field-richtext-underline': 'Sublinhado',
  'field-richtext-strikethrough': 'Riscado',
  'field-richtext-blockquote': 'Citação',
  'field-richtext-code-inline': 'Código',
  'field-richtext-code-block': 'Bloco de código',
  'field-richtext-list-bullet': 'Lista com marcadores',
  'field-richtext-list-ordered': 'Lista numerada',
  'field-richtext-horizontalrule': 'Linha horizontal',
  'field-richtext-align-left': 'Alinhar à esquerda',
  'field-richtext-align-center': 'Centralizar',
  'field-richtext-align-right': 'Alinhar à direita',
  'field-richtext-align-justify': 'Justificar',
  'field-richtext-select': 'Escolher',
  'field-richtext-headingselect-1': 'Título 1',
  'field-richtext-headingselect-2': 'Título 2',
  'field-richtext-headingselect-3': 'Título 3',
  'field-richtext-headingselect-4': 'Título 4',
  'field-richtext-headingselect-5': 'Título 5',
  'field-richtext-headingselect-6': 'Título 6',
  'field-richtext-alignselect-left': 'Esquerda',
  'field-richtext-alignselect-center': 'Centro',
  'field-richtext-alignselect-right': 'Direita',
  'field-richtext-alignselect-justify': 'Justificado',
  'field-richtext-listselect-bullet': 'Lista com marcadores',
  'field-richtext-listselect-ordered': 'Lista numerada',
  'viewport-zoom-in': 'Aumentar o zoom da prévia',
  'viewport-zoom-out': 'Diminuir o zoom da prévia',
  'viewport-zoom-auto': '{zoom}% (automático)',
  'viewport-toggle-menu': 'Mostrar ou esconder as larguras',
  'viewport-switch': 'Ver na largura de {label}',
  'viewport-switch-default': 'Trocar a largura',
  'plugin-blocks': 'Incluir',
  'plugin-outline': 'Blocos da página',
  'plugin-fields': 'Campos',
  'plugin-components': 'Incluir',
  'layout-maximize': 'maximizar',
  'layout-minimize': 'minimizar',
  'loader-loading': 'carregando',
};
