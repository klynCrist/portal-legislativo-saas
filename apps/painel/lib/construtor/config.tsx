/**
 * Configuração do Puck para o Template Câmara v1 (Fase 6b): os blocos de
 * `@portal/blocos`, com os campos de cada um em português, e os textos da interface do
 * Puck traduzidos. O construtor não desenha os blocos (a prévia é a própria vitrine,
 * numa moldura), então cada bloco tem um desenho vazio.
 */
import {
  BLOCOS_CAMARA_V1,
  ICONES_DO_ACESSO,
  LIMITES_CAMARA_V1,
  NOMES_DOS_ICONES,
  type PropsDoBloco,
  propsPadraoDoBloco,
  type TipoDeBloco,
} from '@portal/blocos';
import type { Config, Dictionary, Viewports } from '@puckeditor/core';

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

export const configDoConstrutor: ConfigDoConstrutor = {
  // A raiz não tem campos: o título da página é fixo e não aparece na vitrine.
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
        quantidade: { type: 'select', label: 'Quantas notícias', options: QUANTIDADES },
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
    MesaDiretora: {
      label: BLOCOS_CAMARA_V1.MesaDiretora.rotulo,
      fields: {
        titulo: titulo(L.titulo),
        comAtendimento: { type: 'radio', label: 'Contatos de atendimento ao lado', options: simOuNao('Mostrar', 'Não mostrar') },
      },
      defaultProps: propsPadraoDoBloco('MesaDiretora'),
      render: semDesenho,
    },
    Texto: {
      label: BLOCOS_CAMARA_V1.Texto.rotulo,
      fields: {
        titulo: titulo(L.tituloDoTexto, true),
        texto: { type: 'textarea', label: `Texto, até ${L.texto} caracteres (uma linha em branco separa os parágrafos)` },
      },
      defaultProps: propsPadraoDoBloco('Texto'),
      render: semDesenho,
    },
  },
};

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
