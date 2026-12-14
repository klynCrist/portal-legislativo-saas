/**
 * Fatos de cada Câmara que o importador não acha em página estruturada do Portal Modelo
 * nem no SAPL: horário, e-mail de contato, encarregado de dados, onde são as sessões,
 * texto "Sobre" e eventos anunciados em notícia. Conferidos à mão no site da Câmara;
 * a Câmara pode mudar tudo depois em "Dados do órgão" e na agenda do painel.
 */
export interface EventoDoComplemento {
  titulo: string;
  tipo: string;
  /** "AAAA-MM-DDTHH:MM", no horário local da Câmara. */
  inicio: string;
  descricao: string;
  /** Sem local, vale o das sessões. */
  local?: string;
}

export interface Complemento {
  /** De onde saiu cada informação (para quem for conferir). */
  fonte: string;
  email?: string;
  telefone?: string;
  endereco?: string;
  horarioAtendimento?: string;
  sessoesOrdinarias?: string;
  /** Local das sessões plenárias (vai em cada sessão da agenda). */
  localDasSessoes?: string;
  /** Hora das sessões ("HH:MM"), para as sessões do calendário anual, que não traz a hora. */
  horaDasSessoes?: string;
  /** Página "Sobre": parágrafos separados por linha em branco. */
  textoSobre?: string;
  encarregado?: { nome: string; email: string };
  eventos?: EventoDoComplemento[];
  /**
   * Descrição de cada imagem de notícia, pelo endereço (slug) da notícia: a vitrine mostra a
   * descrição como legenda, e o Portal Modelo não tinha legenda (o texto alternativo era o
   * título). Escrita olhando cada imagem, sem identificar ninguém pelo rosto: nomes só quando
   * estão escritos na própria arte.
   */
  imagensDasNoticias?: Record<string, string>;
}

const FACHADA = 'Fachada da sede da Câmara Municipal de Poconé, com o nome da Câmara em letras brancas sobre uma faixa azul, acima da entrada envidraçada.';
const TRIBUNA = 'Vereador de máscara discursa na tribuna da Sala das Sessões “Josefa Gonçalves”, com bandeiras ao fundo.';

export const COMPLEMENTOS: Record<string, Complemento> = {
  pocone: {
    fonte:
      'pocone.mt.leg.br, conferido em 09/12/2026: páginas "Acesso" (endereço, horário, sessões e e-mail), ' +
      '"Encarregado de Proteção de Dados" (LGPD) e a notícia do edital de eleição da Mesa Diretora (sessão de 15/12/2026). ' +
      'A página "História" do site tem só o texto modelo do Interlegis, com lacunas: o "Sobre" abaixo foi montado com esses dados.',
    email: 'camarapoconemt@gmail.com',
    endereco: 'Praça da Matriz, 344, Centro, Poconé/MT, CEP 78175-000',
    horarioAtendimento: 'Segunda a sexta-feira, das 7h às 13h',
    sessoesOrdinarias: 'Terças-feiras, às 19h',
    localDasSessoes: 'Sala das Sessões “Josefa Gonçalves”, Praça da Matriz, 344, Centro',
    textoSobre:
      'A Câmara Municipal de Poconé é o Poder Legislativo do município de Poconé, em Mato Grosso. Os vereadores eleitos para a legislatura 2025–2028 representam a população, votam as leis municipais e fiscalizam a aplicação dos recursos públicos.\n\n' +
      'As sessões ordinárias acontecem às terças-feiras, às 19h, na Sala das Sessões “Josefa Gonçalves”, na sede da Câmara, na Praça da Matriz, 344, Centro. O atendimento ao público é de segunda a sexta-feira, das 7h às 13h.',
    encarregado: { nome: 'Giovana Cristina Ferreira Gomes', email: 'ouvidoria@pocone.mt.leg.br' },
    eventos: [
      {
        titulo: 'Sessão Ordinária com a eleição da Mesa Diretora (biênio 2027–2028)',
        tipo: 'Sessão Ordinária',
        inicio: '2026-12-15T19:00',
        descricao:
          'Eleição da Mesa Diretora que vai conduzir os trabalhos da Câmara no biênio 2027–2028, entre os vereadores da atual legislatura. As chapas podem ser inscritas até as 19h de 13 de dezembro de 2026, conforme o Edital de Convocação nº 002/2026.',
      },
    ],
    imagensDasNoticias: {
      'camara-municipal-de-pocone-divulga-edital-para-eleicao-da-mesa-diretora-do-bieni': FACHADA,
      'camara-municipal-autoriza-retorno-de-50-do-publico-nas-reunioes-em-pocone': FACHADA,
      'vereador-e-convidado-a-evento-em-brasilia':
        'Arte de divulgação com três fotos e o título “Vereador Benedito Aurélio – PP, presente na entrega de Prêmio Marechal Rondon de Comunicações”: o vereador ao lado de autoridades e o auditório onde foi a entrega.',
      'deputado-destina-60-mil-para-hospital-a-pedido-de-vereador':
        'Arte “Pedido atendido!”: dois homens de máscara fazem sinal de positivo diante de um painel com o nome do deputado Paulo Araújo. O texto da arte diz que o deputado destina R$ 60 mil para o hospital de Poconé, atendendo pedido de vereador.',
      'vereador-indica-a-revitalizacao-de-canteiros-do-distrito-de-cangas': TRIBUNA,
      'participacao-da-camara-legislativa-de-pocone-na-regularizacao-do-inss-municipal': TRIBUNA,
      'explicacao-pessoal-vereador-destaca-a-importancia-dada-do-municipio-a-atencao-pr': TRIBUNA,
      'indicacao-vereador-solicita-troca-de-lampadas-em-cangas': TRIBUNA,
      'indicacao-vereador-solicita-recuperacao-de-rodovias':
        'Vereador de máscara sentado à mesa da Presidência no plenário, diante da placa de identificação, com bandeiras ao fundo.',
      'vereadores-de-pocone-aprovam-lei-para-nomeacao-de-brigadistas':
        'Arte com foto do plenário durante uma sessão, com vereadores de máscara nas bancadas, e o texto “Vereadores aprovam projeto de lei autorizando o Poder Executivo nomear brigadistas, para combate ao fogo”.',
      'prazer-em-estar-como-vereador':
        'Arte com a foto do vereador Itamar Lourenço (PSB), de pé ao lado de uma cadeira, e o texto “Prazer em ‘estar’ como vereador”, sobre o significado da palavra vereador e a ligação entre o governo e o povo.',
      'um-municipio-sem-cultura-nao-tem-historia-e-compromete-a-educacao':
        'Arte com a foto do vereador Itamar Lourenço (PSB) na tribuna, uma foto de cavaleiros com trajes coloridos de festa tradicional e a frase “Um município sem cultura não tem história e compromete a educação”.',
      'vereadores-recepcionam-deputados-em-nosso-municipio-e-cobram-melhorias':
        'Grupo de homens de máscara posa sob uma árvore, em área aberta de campo; um deles veste farda militar.',
      'camara-de-pocone-elege-novos-membros-das-comissoes-permanentes':
        'Placa da Sala das Sessões “Josefa Gonçalves”, no plenário da Câmara, com bandeiras logo abaixo.',
      'nova-mesa-diretora-da-camara-municipal-de-pocone-toma-posse':
        'Quatro vereadores posam juntos no plenário, sob a placa da Sala das Sessões “Josefa Gonçalves” e diante das bandeiras.',
    },
  },
  'barao-de-melgaco': {
    fonte:
      'baraodemelgaco.mt.leg.br, conferido em 09/12/2026: rodapé (endereço), página do SIC (horário e telefone), LGPD ' +
      '(encarregado; o e-mail fica escondido por um script contra spam), calendário das sessões ordinárias de 2026 e atas de ' +
      '2026 (sessões às 9h, na sede da Câmara). O "Sobre" foi montado com esses dados e com a origem do nome contada na página "História".',
    email: 'camara@baraodemelgaco.mt.leg.br',
    telefone: '(65) 3331-1318',
    endereco: 'Avenida Augusto Leverger, 1440, Barão de Melgaço/MT, CEP 78190-000',
    horarioAtendimento: 'Segunda a sexta-feira, das 8h às 11h30 e das 13h30 às 17h',
    sessoesOrdinarias: 'Sextas-feiras, às 9h, duas vezes por mês (calendário anual)',
    localDasSessoes: 'Câmara Municipal de Barão de Melgaço, Avenida Augusto Leverger, 1440',
    horaDasSessoes: '09:00',
    textoSobre:
      'A Câmara Municipal de Barão de Melgaço é o Poder Legislativo do município de Barão de Melgaço, em Mato Grosso. Os nove vereadores eleitos para a legislatura 2025–2028 representam a população, votam as leis municipais e fiscalizam a aplicação dos recursos públicos.\n\n' +
      'As sessões ordinárias acontecem às sextas-feiras, às 9h, duas vezes por mês, conforme o calendário anual publicado pela Câmara, na sede da Avenida Augusto Leverger, 1440. O atendimento ao público é de segunda a sexta-feira, das 8h às 11h30 e das 13h30 às 17h.\n\n' +
      'O nome do município homenageia o almirante Augusto Leverger, o Barão de Melgaço, que foi presidente da Província de Mato Grosso.',
    encarregado: { nome: 'Saulo Victor Arrais M. Neves', email: 'lgpd@baraodemelgaco.mt.leg.br' },
    // As 10 notícias mais recentes (página inicial e primeira página de notícias); as outras ficam
    // com o título como descrição, para a Câmara revisar no painel.
    imagensDasNoticias: {
      'pntp-2026-entra-na-etapa-de-garantia-da-qualidade-confira-os-proximos-passos':
        'Logotipo do Programa Nacional de Transparência Pública (PNTP), com o símbolo “TP” e formas geométricas em verde e amarelo.',
      'mais-de-2-6-milhoes-de-pessoas-estao-aptas-ao-voto-em-mato-grosso':
        'Seção eleitoral montada num salão: um eleitor junto à cabine de votação e três mesários sentados atrás das mesas.',
      'mais-saude-barao-realizado-na-comunidade-estirao-cumprido':
        'Arte do “Projeto + Saúde Barão!”: um rapaz e uma menina de pé, lado a lado, junto à parede de uma sala de aula, com as marcas da Prefeitura e das secretarias de Saúde e de Assistência Social.',
      'camara-de-vereadores-acompanha-obras-da-nova-eta-e-cobra-conclusao-dos-servicos':
        'Grupo de pessoas posa em pé num corredor com quadros nas paredes.',
      'copa-mato-grossense-de-futebol-society':
        'Cartaz da Copa Mato-grossense de Futebol Society Desembargador Carlos Avallone, em Barão de Melgaço: jogos no Mini Estádio em 21 e 28 de setembro, categoria sub-18, com prêmios de R$ 6 mil para o campeão e R$ 3 mil para o vice.',
      'segunda-edicao-do-tricotando-sobre-ouvidoria-abordara-uso-da-inteligencia-artifi':
        'Cartaz do evento on-line “Tricotando sobre Ouvidoria”, em 17 de julho, às 9h, com a palestra “Inteligência artificial aplicada em serviços de ouvidoria”, de um colaborador da Ouvidoria-Geral do TCE-MT.',
      'termina-hoje-30-06-prazo-para-entrega-de-prestacao-de-contas-de-2024':
        'Fachada do prédio do Tribunal Regional Eleitoral de Mato Grosso, com bandeiras hasteadas na frente.',
      'eleitora-de-mt-assina-o-direito-de-quem-ve-o-voto-como-promessa-de-um-futuro-mel':
        'Sequência de três fotos de uma mulher que assina com o pé, segurando a caneta entre os dedos, num aparelho de assinatura digital sobre a mesa.',
      '4-encontro-de-vereadores-a-do-estado-de-mato-grosso':
        'Cartaz do 4º Encontro de Vereadores(as) de Mato Grosso, da UCMMAT, em 27 de março de 2024, às 14h, no Teatro Zulmira Canavarros, em Cuiabá, com as fotos dos três palestrantes e os temas das palestras.',
      'com-nova-estrutura-ouvidoria-geral-do-tce-mt-amplia-debate-sobre-participacao-so':
        'Três homens de terno diante de uma parede com as palavras “Denúncia”, “Sugestão” e “Elogio” e a frase “Nós queremos te ouvir – Ouvidoria-Geral do Tribunal de Contas de Mato Grosso”; um deles aponta para a parede.',
    },
  },
  torixoreu: {
    fonte:
      'torixoreu.mt.leg.br, conferido em 09/12/2026: rodapé e página do SIC (endereço, horário, telefone e e-mail da ouvidoria) e ' +
      'página da LGPD (encarregado; o e-mail fica escondido por um script contra spam). O "Sobre" foi montado com esses dados. ' +
      'Sessões (segundas-feiras, às 20h): arte de divulgação da sessão de 23/02/2026 ("Segunda 20:00 horas"), atas de 2026 (todas ' +
      'de segunda-feira, menos a de 22/04) e Regimento Interno publicado no site (art. 65: início às 20h; o dia escrito lá, terça, ' +
      'é anterior: em agosto de 2025 a arte da sessão ainda marcava sexta-feira).',
    email: 'ouvidoria@torixoreu.mt.leg.br',
    telefone: '(66) 99644-2933',
    endereco: 'Rua Lázaro Teodoro de Freitas, 52, Torixoréu/MT, CEP 78695-000',
    horarioAtendimento: 'Segunda a sexta-feira, das 8h às 12h',
    sessoesOrdinarias: 'Segundas-feiras, às 20h',
    localDasSessoes: 'Câmara Municipal de Torixoréu, Rua Lázaro Teodoro de Freitas, 52',
    horaDasSessoes: '20:00',
    textoSobre:
      'A Câmara Municipal de Torixoréu é o Poder Legislativo do município de Torixoréu, em Mato Grosso. Os nove vereadores eleitos para a legislatura 2025–2028 representam a população, votam as leis municipais e fiscalizam a aplicação dos recursos públicos.\n\n' +
      'As sessões ordinárias acontecem às segundas-feiras, às 20h, na sede da Câmara, na Rua Lázaro Teodoro de Freitas, 52. O atendimento ao público é de segunda a sexta-feira, das 8h às 12h.',
    encarregado: { nome: 'Liomar Borges', email: 'lgpd@torixoreu.mt.leg.br' },
    imagensDasNoticias: {
      'pntp-2026-entra-na-etapa-de-garantia-da-qualidade-confira-os-proximos-passos':
        'Arte com o símbolo e o nome do Programa Nacional de Transparência Pública, sobre fundo cinza-claro com formas geométricas em verde-água e amarelo.',
      'mais-de-2-6-milhoes-de-pessoas-estao-aptas-ao-voto-em-mato-grosso':
        'Seção eleitoral numa sala com vista para as arquibancadas de um estádio: um eleitor vota na urna eletrônica, atrás da cabine, e três mesários aguardam sentados em carteiras escolares.',
      'camara-2026':
        'Doze pessoas posam no plenário da Câmara, diante das Armas Nacionais e de bandeiras; no centro, um homem e uma mulher seguram juntos um certificado verde e amarelo.',
      'sessao-ordinaria-23-de-fevereiro-de-2026':
        'Arte de divulgação: “Sessão ordinária – Câmara Municipal – Segunda 20:00 horas”, com um calendário no dia 23 de fevereiro, um microfone e o símbolo da Câmara Municipal de Torixoréu sobre uma foto da cidade em preto e branco.',
      'sessao-ordinaria-01-de-dezembro-de-2025-homenageia-pastor-ibraim-e-pastora-shirl':
        'Oito pessoas, entre elas um menino e uma menina, posam no plenário da Câmara, entre as bancadas azuis dos vereadores, diante das Armas Nacionais.',
      'presidente-da-camara-se-reune-com-vereadores-e-equipe-contabil-da-prefeitura-par':
        'Oito pessoas posam de pé numa sala da Câmara, com ar-condicionado e extintor de incêndio na parede ao fundo; dois homens fazem sinal de positivo.',
      'sessao-ordinaria-20-de-outubro-de-2025':
        'Mesa dos trabalhos durante a sessão: uma mulher fala ao microfone ao lado de três vereadores atrás das placas “Danilo Dias”, “Robson Ney” e “Jonas Santos”, com bandeiras ao fundo; em primeiro plano, a placa do vereador “Fabrício Coelho”.',
      'outubro-rosa':
        'Arte do Outubro Rosa, mês de prevenção ao câncer de mama, com a frase “Se ame, se toque, se cuide”, flores cor-de-rosa e o símbolo da Câmara Municipal de Torixoréu com o laço rosa.',
      'feira-de-ciencias-da-escola-arthur':
        'Estudantes de uniforme azul em volta de grandes maquetes de paisagens, com rio, árvores, plantações e uma casinha, montadas sobre mesas numa sala de aula.',
      'sessao-ordinaria-15-de-setembro-de-2025':
        'Mesa dos trabalhos no plenário: uma mulher e três vereadores sentados atrás das placas “Danilo Dias”, “Robson Ney” e “Jonas Santos Soares”, com bandeiras ao fundo.',
      'sessao-ordinaria-22-de-agosto-de-2025':
        'Quatro policiais militares fardados, três deles com certificados nas mãos, posam no plenário ao lado de vereadores e convidados, atrás das bancadas azuis.',
      'agosto-lilas-combate-a-violencia-contra-a-mulher':
        'Cartaz do Agosto Lilás: “Vamos falar a respeito? Mesa redonda sobre combate à violência contra a mulher”, dia 19/08, terça-feira, às 18h30, na Câmara Municipal de Torixoréu, com as fotos e os nomes das cinco convidadas (três psicólogas, uma assistente social e uma advogada) e o laço lilás.',
      'planejamento-orcamentario-ppa-plano-plurianual':
        'Telão no plenário com o slide “Planejamento Orçamentário – PPA Plano Plurianual – Quadriênio 2026–2029 – II Audiência Pública”, da Prefeitura de Torixoréu.',
      'sessao-ordinaria':
        'Arte de divulgação da sessão ordinária de 22 de agosto, sexta-feira, às 20 horas, com uma foto do plenário durante uma sessão, os contatos da Câmara (Instagram, site e ouvidoria) e o símbolo da Câmara Municipal de Torixoréu.',
      'mesa-redonda-sobre-o-combate-a-violencia-contra-a-mulher':
        'Cartaz da mesa redonda sobre combate à violência contra a mulher, no Agosto Lilás: dia 19/08, terça-feira, às 18h30, na Câmara Municipal de Torixoréu, com as fotos e os nomes das cinco convidadas e a frase “Juntas, pelo fim da violência contra a mulher”, da Prefeitura e do CRAS.',
    },
  },
};
