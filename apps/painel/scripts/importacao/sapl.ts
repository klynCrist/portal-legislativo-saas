/**
 * API REST pública do SAPL (sistema legislativo do Interlegis): os recursos que o importador
 * lê, com só os campos usados.
 */
import { buscarJson } from './rede';

interface PaginaDoSapl<T> {
  pagination?: { next_page: number | null };
  results: T[];
}

/** Todos os registros de um recurso da API do SAPL (`/api/{caminho}/`), página por página. */
export async function listarDoSapl<T>(sapl: string, caminho: string, filtros: Record<string, string | number> = {}): Promise<T[]> {
  const itens: T[] = [];
  for (let pagina = 1; pagina <= 500; pagina++) {
    const busca = new URLSearchParams({ ...Object.fromEntries(Object.entries(filtros).map(([chave, valor]) => [chave, String(valor)])) });
    busca.set('page_size', '100');
    busca.set('page', String(pagina));
    const dados = await buscarJson<PaginaDoSapl<T>>(`${sapl}/api/${caminho}/?${busca}`);
    itens.push(...dados.results);
    if (!dados.pagination?.next_page) break;
  }
  return itens;
}

export interface CasaDoSapl {
  nome: string;
  endereco: string;
  cep: string;
  municipio: string;
  uf: string;
  telefone: string;
  email: string;
}

export interface LegislaturaDoSapl {
  id: number;
  numero: number;
  data_inicio: string;
  data_fim: string;
}

/** Item de `/api/parlamentares/legislatura/{id}/parlamentares/` (com o partido atual). */
export interface ParlamentarDaLegislatura {
  id: number;
  nome_parlamentar: string;
  fotografia: string | null;
  ativo: boolean;
  partido: string | null;
  titular: string;
}

export interface ParlamentarDoSapl {
  id: number;
  nome_parlamentar: string;
  nome_completo: string;
  telefone: string;
  telefone_celular: string;
  email: string;
  numero_gab_parlamentar: string;
  biografia: string;
  fotografia: string | null;
  ativo: boolean;
}

export interface SessaoLegislativaDoSapl {
  id: number;
  numero: number;
  legislatura: number;
  data_inicio: string;
  data_fim: string;
}

export interface MesaDoSapl {
  id: number;
  sessao_legislativa: number;
  data_inicio: string | null;
  data_fim: string | null;
}

export interface ComposicaoDaMesaDoSapl {
  parlamentar: number;
  cargo: number;
  mesa_diretora: number;
}

export interface CargoDoSapl {
  id: number;
  descricao?: string;
  nome?: string;
}

export interface ComissaoDoSapl {
  id: number;
  nome: string;
  sigla: string;
  ativa: boolean;
  finalidade: string;
}

export interface ComposicaoDaComissaoDoSapl {
  id: number;
  comissao: number;
  periodo: number;
}

export interface PeriodoDoSapl {
  id: number;
  data_inicio: string;
  data_fim: string | null;
}

export interface ParticipacaoDoSapl {
  composicao: number;
  parlamentar: number;
  cargo: number;
  titular: boolean;
}

export interface SessaoPlenariaDoSapl {
  id: number;
  numero: number;
  tipo: number;
  data_inicio: string;
  hora_inicio: string;
  data_fim: string | null;
  hora_fim: string;
  url_video: string;
  upload_ata: string | null;
  sessao_legislativa: number;
  legislatura: number;
}

export interface TipoDoSapl {
  id: number;
  nome?: string;
  sigla?: string;
  descricao?: string;
}

export interface MateriaDoSapl {
  id: number;
  numero: number;
  ano: number;
  tipo: number;
  ementa: string;
  data_apresentacao: string;
  texto_original: string | null;
  em_tramitacao: boolean;
  resultado: string;
  autores: number[];
}

export interface AutorDoSapl {
  id: number;
  nome: string;
}
