import { describe, expect, it } from 'vitest';
import {
  categoriaDaSecao,
  dataDaAta,
  dataDaNorma,
  dataHoraDoPlone,
  dataHoraPorExtenso,
  dataNumericaNoTexto,
  dataPorExtenso,
  ementaDoTexto,
  lerTituloDeAta,
  lerTituloDeDocumento,
  ordinalConcordante,
  numeroPorExtenso,
  siglaDoPartido,
  tipoDeSessao,
  ehAvisoDeLicitacao,
  ehConteudoDeExemplo,
  emHttps,
  formatoDoArquivo,
  lerTituloDeNorma,
  nomeProprio,
  periodoDoTitulo,
  telefoneFormatado,
  textoPuro,
  tipoNoSingular,
  tituloSemExtensao,
} from './textos';

describe('nomeProprio', () => {
  it('tira o texto da caixa alta, com os conectivos em minúsculas', () => {
    expect(nomeProprio('NEYA DE PROFESSOR FRANCIONEI')).toBe('Neya de Professor Francionei');
    expect(nomeProprio('DR  FELIPE SÉRGIO')).toBe('Dr Felipe Sérgio');
    expect(nomeProprio('COMISSÃO DE JUSTIÇA, ECONOMIA E FINANÇAS')).toBe('Comissão de Justiça, Economia e Finanças');
    expect(nomeProprio('PRIMEIRO-SECRETÁRIO')).toBe('Primeiro-Secretário');
  });

  it('deixa como veio o que já tem minúsculas', () => {
    expect(nomeProprio('Dudu Carrapato')).toBe('Dudu Carrapato');
    expect(nomeProprio('Profª Silbene da Silva')).toBe('Profª Silbene da Silva');
  });
});

describe('tipoNoSingular', () => {
  it('passa para o singular os nomes de tipo de matéria do SAPL', () => {
    expect(tipoNoSingular('INDICAÇÕES')).toBe('Indicação');
    expect(tipoNoSingular('PROJETOS DE LEIS')).toBe('Projeto de Lei');
    expect(tipoNoSingular('PROJETOS DE DECRETOS LEGISLATIVOS')).toBe('Projeto de Decreto Legislativo');
    expect(tipoNoSingular('REQUERIMENTOS COMUNS')).toBe('Requerimento Comum');
    expect(tipoNoSingular('REQUERIMENTO EM REGIMES DE URGÊNCIA')).toBe('Requerimento em Regime de Urgência');
    expect(tipoNoSingular('MOÇÃO DE PESAR')).toBe('Moção de Pesar');
    expect(tipoNoSingular('Projetos de Resoluções')).toBe('Projeto de Resolução');
  });
});

describe('ehAvisoDeLicitacao', () => {
  it('reconhece licitação, dispensa, pregão e contratações', () => {
    expect(ehAvisoDeLicitacao('AVISO DISPENSA DE LICITAÇÃO Nº 004/2025')).toBe(true);
    expect(ehAvisoDeLicitacao('Câmara prorroga Pregão Presencial 001/2022')).toBe(true);
    expect(ehAvisoDeLicitacao('Acompanhe aqui as Contratações da Câmara Municipal')).toBe(true);
    expect(ehAvisoDeLicitacao('Ata de Registro de Preço nº 0001/2022')).toBe(true);
  });

  it('não confunde notícia que fala de edital, "solicita" ou "indispensável" com licitação', () => {
    expect(ehAvisoDeLicitacao('Câmara divulga edital para eleição da Mesa Diretora')).toBe(false);
    expect(ehAvisoDeLicitacao('Vereadores aprovam lei para nomeação de brigadistas')).toBe(false);
    expect(ehAvisoDeLicitacao('INDICAÇÃO - Vereador solicita recuperação de rodovias')).toBe(false);
    expect(ehAvisoDeLicitacao('Vereador diz que a reforma é indispensável')).toBe(false);
  });
});

describe('ehConteudoDeExemplo', () => {
  it('acha as notícias de exemplo do Portal Modelo pelo endereço ou pelo texto', () => {
    expect(ehConteudoDeExemplo('quarta-noticia', '')).toBe(true);
    expect(ehConteudoDeExemplo('posse', 'Este é um exemplo de notícia que pode ser criado no portal.')).toBe(true);
    expect(ehConteudoDeExemplo('posse', 'Vereadores tomam posse para o biênio.')).toBe(false);
  });
});

describe('dataHoraDoPlone', () => {
  it('lê a data e a hora como o Plone escreve', () => {
    expect(dataHoraDoPlone(' publicado 30/11/2026 12h00, ')).toBe('2026-11-30T12:00');
    expect(dataHoraDoPlone('sem data')).toBeNull();
  });
});

describe('lerTituloDeNorma', () => {
  it('tira tipo, número, ano e data do título do arquivo da lei', () => {
    expect(lerTituloDeNorma('Lei Municipal nº 2.410 de 22 de janeiro de 2026..pdf')).toEqual({
      tipo: 'Lei Municipal',
      numero: 2410,
      ano: 2026,
      data: '2026-01-22',
    });
    expect(lerTituloDeNorma('Lei Municipal n° 2.322 de 26 de fevereiro de 2025..pdf')?.numero).toBe(2322);
    expect(lerTituloDeNorma('LEI COMPLEMENTAR Nº 15, DE 1º DE MARÇO DE 2024.pdf')).toEqual({
      tipo: 'Lei Complementar',
      numero: 15,
      ano: 2024,
      data: '2024-03-01',
    });
  });

  it('aceita os deslizes de digitação comuns dos títulos', () => {
    expect(lerTituloDeNorma('Lei Muncipal nº 2.099 de 15 de março de 2022')?.data).toBe('2022-03-15');
    expect(lerTituloDeNorma('Lei Municipal nº 2.158 de 11 de ouotubro de 2022')?.data).toBe('2022-10-11');
    expect(lerTituloDeNorma('Lei n° 2.292 de 20 de agosto 2024')?.data).toBe('2024-08-20');
    expect(lerTituloDeNorma('Lei Municipal nº 2.372 de 14 outubro de 2025..pdf')?.data).toBe('2025-10-14');
  });

  it('recusa autógrafo, data sem dia e data que não existe', () => {
    expect(lerTituloDeNorma('Autógrafo de Lei nº 2.421 de 17 de março de 2026..pdf')).toBeNull();
    expect(lerTituloDeNorma('Lei Municipal nº 2.183 de março de 2023')).toBeNull();
    expect(lerTituloDeNorma('Lei Municipal nº 10 de 31 de fevereiro de 2025.pdf')).toBeNull();
  });
});

describe('datas e números por extenso', () => {
  it('lê as datas no formato do Joomla', () => {
    expect(dataHoraPorExtenso('Terça, 25 Agosto 2026 09:02')).toBe('2026-08-25T09:02');
    expect(dataHoraPorExtenso('Ter, 26 Maio 2026,  08:14')).toBe('2026-05-26T08:14');
    expect(dataHoraPorExtenso('Qua, 25 Mar 2026, 11:42')).toBe('2026-03-25T11:42');
    expect(dataHoraPorExtenso('Setembro 28, 2026')).toBe('2026-09-28');
    expect(dataHoraPorExtenso('sem data')).toBeNull();
  });

  it('converte número por extenso', () => {
    expect(numeroPorExtenso('vinte')).toBe(20);
    expect(numeroPorExtenso('dois mil e vinte e seis')).toBe(2026);
    expect(numeroPorExtenso('mil novecentos e noventa e oito')).toBe(1998);
    expect(numeroPorExtenso('trinta e um')).toBe(31);
    expect(numeroPorExtenso('vinte e tantos')).toBeNull();
  });

  it('acha data e hora da ata, por extenso ou em números', () => {
    expect(
      dataDaAta('ATA N° 01/2026 Aos vinte dias do mês de fevereiro de Dois mil e vinte e seis, às (09:00) horas reuniu-se na Câmara'),
    ).toEqual({ data: '2026-02-20', hora: '09:00' });
    expect(dataDaAta('Ao primeiro dia do mês de março do ano de dois mil e vinte e cinco, às nove horas, reuniu-se')).toEqual({
      data: '2025-03-01',
      hora: '09:00',
    });
    expect(dataDaAta('Sessão realizada em 15/05/2026, às 9h30.')).toEqual({ data: '2026-05-15', hora: '09:30' });
    expect(dataDaAta('Ata sem data nenhuma')).toBeNull();
  });

  it('acha a data da norma logo depois do número, ou a primeira do ano', () => {
    expect(dataDaNorma('ESTADO DE MATO GROSSO 1 LEI Nº 661/2022, DE 20 DE DEZEMBRO DE 2022. Dispõe sobre...', 661, 2022)).toBe('2022-12-20');
    expect(dataDaNorma('LEI N.º 2.410, DE 22 DE JANEIRO DE 2026 (revoga a de 1º de março de 2001)', 2410, 2026)).toBe('2026-01-22');
    expect(dataDaNorma('Publicada em 5 de abril de 2019. Plano plurianual.', 300, 2019)).toBe('2019-04-05');
    expect(dataDaNorma('Sem data aqui.', 10, 2020)).toBeNull();
  });

  it('não confunde a data de outra norma citada com a desta', () => {
    const texto = 'LEI Nº 760/2025 Altera o art. 48 da Lei nº 340, de 3 de julho de 2009. ... Barão de Melgaço, 10 de dezembro de 2025.';
    expect(dataDaNorma(texto, 760, 2025)).toBe('2025-12-10');
    expect(dataDaNorma('PORTARIA N. 004/2026 nos termos da Lei de 18 de novembro de 2011.', 4, 2026)).toBeNull();
  });
});

describe('títulos e partidos', () => {
  it('tira número, ano e assunto do título do documento', () => {
    expect(lerTituloDeDocumento('LEI Nº 778 - Fundo Municipal da Educação')).toEqual({ numero: 778, ano: null, assunto: 'Fundo Municipal da Educação' });
    expect(lerTituloDeDocumento('LEI Nº 762- RGA da Câmara')).toEqual({ numero: 762, ano: null, assunto: 'RGA da Câmara' });
    expect(lerTituloDeDocumento('Portaria nº 005/2026')).toEqual({ numero: 5, ano: 2026, assunto: '' });
    expect(lerTituloDeDocumento('Instrução Normativa nº 002/2026 - Diárias')).toEqual({ numero: 2, ano: 2026, assunto: 'Diárias' });
    expect(lerTituloDeDocumento('Ata da Sessão Ordinaria N. 01/2026')).toEqual({ numero: 1, ano: 2026, assunto: '' });
    expect(lerTituloDeDocumento('ATA N 04/2026 - Sessão Ordinaria')).toEqual({ numero: 4, ano: 2026, assunto: 'Sessão Ordinaria' });
    expect(lerTituloDeDocumento('Regimento Interno')).toBeNull();
  });

  it('aceita número e ano juntos no começo, sem "nº"', () => {
    expect(lerTituloDeDocumento('1372-2026 AUTORIZAÇÃO DE ABERTURA CRÉDITO ADICIONAL')).toEqual({ numero: 1372, ano: 2026, assunto: 'AUTORIZAÇÃO DE ABERTURA CRÉDITO ADICIONAL' });
    expect(lerTituloDeDocumento('Lei Legislativo 002-2026')).toEqual({ numero: 2, ano: 2026, assunto: '' });
    expect(lerTituloDeDocumento('Balanço Geral 2025')).toBeNull();
    expect(lerTituloDeDocumento('PRESOLUÇÃO Nº 04-2026')).toEqual({ numero: 4, ano: 2026, assunto: '' });
    expect(lerTituloDeDocumento('Lei nº 15 - Dispõe sobre o horário')).toEqual({ numero: 15, ano: null, assunto: 'Dispõe sobre o horário' });
  });

  it('lê a ementa no começo do arquivo, sem pegar o corpo de uma portaria', () => {
    expect(ementaDoTexto('ESTADO DE MATO GROSSO RESOLUÇÃO Nº 06/2026 AUTOR: MESA DIRETORA SÚMULA: “REGULAMENTA O ACESSO A INFORMAÇÕES NO ÂMBITO DO PODER LEGISLATIVO” A Mesa Diretora...')).toBe(
      'REGULAMENTA O ACESSO A INFORMAÇÕES NO ÂMBITO DO PODER LEGISLATIVO.',
    );
    expect(ementaDoTexto('RESOLUÇÃO N.º 04/2026 “ Dispõe sobre a instituição das diretrizes do planejamento estratégico.” A Câmara Municipal...')).toBe(
      'Dispõe sobre a instituição das diretrizes do planejamento estratégico.',
    );
    expect(ementaDoTexto('LEI Nº 10/2026 Autoriza o Poder Executivo a abrir crédito adicional. O Prefeito Municipal faz saber...')).toBe(
      'Autoriza o Poder Executivo a abrir crédito adicional.',
    );
    expect(ementaDoTexto('PORTARIA N° 019/2026 O Presidente da Câmara RESOLVE: Art. 1° Conceder férias à senhora Fulana, solteira, residente na Rua X')).toBeNull();
  });

  it('faz o ordinal do cargo concordar com ele', () => {
    expect(ordinalConcordante('1ª Secretário')).toBe('1º Secretário');
    expect(ordinalConcordante('2° Secretária')).toBe('2ª Secretária');
    expect(ordinalConcordante('1ª Vice-Presidente')).toBe('1ª Vice-Presidente');
    expect(ordinalConcordante('Presidente')).toBe('Presidente');
  });

  it('lê a data do fecho "aos ... dias do mês de ..."', () => {
    const texto = 'RESOLUÇÃO N.º 04/2026 Art. 7° - Esta resolução entra em vigor. Gabinete do Presidente, aos 02 dias do mês de junho de 2026. REGISTRE-SE';
    expect(dataDaNorma(texto, 4, 2026)).toBe('2026-06-02');
  });

  it('lê o número da ata pelo "nº" ou pelo ordinal da sessão, com o ano da data', () => {
    expect(lerTituloDeAta('Ata da 454ª ordinaria - 01-06-2026')).toEqual({ numero: 454, ano: null });
    expect(lerTituloDeAta('ATA Nº 07/2026 - Sessão Ordinaria')).toEqual({ numero: 7, ano: 2026 });
    expect(lerTituloDeAta('Ata nº 433')).toEqual({ numero: 433, ano: null });
    expect(dataNumericaNoTexto('Ata da 454ª ordinaria - 01-06-2026')).toBe('2026-06-01');
  });

  it('reconhece o tipo de sessão e a sigla do partido', () => {
    expect(tipoDeSessao('ATA Nº 02/2026 - Sessão Extraordinária')).toBe('Extraordinária');
    expect(tipoDeSessao('ATA DE SESSÃO SOLENE DE ABERTURA LEGISLATIVA')).toBe('Solene');
    expect(tipoDeSessao('ATA Nº 07/2026 - Sessão Ordinaria')).toBe('Ordinária');
    expect(siglaDoPartido('Partido da Social Democracia Brasileira - PSDB')).toBe('PSDB');
    expect(siglaDoPartido('PSB')).toBe('PSB');
    expect(siglaDoPartido(' ')).toBeNull();
  });

  it('passa os nomes de categoria para o singular', () => {
    expect(tipoNoSingular('Leis Ordinárias')).toBe('Lei Ordinária');
    expect(tipoNoSingular('Leis Complementares')).toBe('Lei Complementar');
    expect(tipoNoSingular('Normas Internas')).toBe('Norma Interna');
  });
});

describe('outros textos', () => {
  it('tira a extensão repetida do título do arquivo', () => {
    expect(tituloSemExtensao('Balanço Geral 2025.pdf')).toBe('Balanço Geral 2025');
    expect(tituloSemExtensao('Lei nº 1 de 2 de março de 2026..pdf')).toBe('Lei nº 1 de 2 de março de 2026');
  });

  it('põe cada seção da transparência na categoria do portal', () => {
    expect(categoriaDaSecao('relatorio-de-gestao-fiscal-rgf', 'Relatório de Gestão Fiscal (RGF)')).toBe('PLANEJAMENTO_E_PRESTACAO_DE_CONTAS');
    expect(categoriaDaSecao('licitacoes-e-contratacoes', 'Licitações e Contratações')).toBe('LICITACOES_E_CONTRATOS');
    expect(categoriaDaSecao('gestao-de-pessoas', 'Gestão de Pessoas')).toBe('PESSOAL');
    expect(categoriaDaSecao('diaria', 'Diárias')).toBe('RECEITAS_E_DESPESAS');
    expect(categoriaDaSecao('acordos-sem-transferencia-financeira', 'Acordos sem transferência financeira')).toBe('OUTRAS');
    expect(categoriaDaSecao('dados-abertos', 'Dados Abertos')).toBe('OUTRAS');
  });

  it('tira do título da pasta só o período', () => {
    expect(periodoDoTitulo('1° Quadrimestre 2022')).toBe('1° Quadrimestre 2022');
    expect(periodoDoTitulo('Obras 2023')).toBe('2023');
    expect(periodoDoTitulo('Concurso Público')).toBeNull();
  });

  it('acha o formato pelo tipo do servidor ou pela extensão', () => {
    expect(formatoDoArquivo('application/pdf', 'https://x.leg.br/rgf/1-quadrimestre-2022')).toBe('PDF');
    expect(formatoDoArquivo('text/html; charset=utf-8', 'https://x.leg.br/pagina')).toBeNull();
    expect(formatoDoArquivo(null, 'https://x.leg.br/lei.pdf?download=1')).toBe('PDF');
    expect(formatoDoArquivo(null, 'https://x.leg.br/pagina')).toBeNull();
  });

  it('formata telefone com DDD e deixa o resto como veio', () => {
    expect(telefoneFormatado('65996624440')).toBe('(65) 99662-4440');
    expect(telefoneFormatado('65 3345 1519')).toBe('(65) 3345-1519');
    expect(telefoneFormatado(' ')).toBeNull();
    expect(telefoneFormatado('0800 123')).toBe('0800 123');
  });

  it('troca http por https só nos sites do Interlegis', () => {
    expect(emHttps('http://sapl.camara.mt.leg.br/media/ata.pdf')).toBe('https://sapl.camara.mt.leg.br/media/ata.pdf');
    expect(emHttps('http://www.exemplo.gov.br/lei.htm')).toBe('http://www.exemplo.gov.br/lei.htm');
  });

  it('resolve entidades e tira marcações', () => {
    expect(textoPuro('Pocon&eacute; &amp; <b>Cia</b>')).toBe('Poconé & Cia');
  });

  it('escreve a data por extenso', () => {
    expect(dataPorExtenso('2026-11-24')).toBe('24 de novembro de 2026');
  });
});
