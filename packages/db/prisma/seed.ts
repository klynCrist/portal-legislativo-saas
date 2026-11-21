/**
 * Dados de desenvolvimento: dois órgãos fictícios, com identidades diferentes.
 * Pode rodar de novo: cria o que falta e atualiza a identidade dos dois.
 * Endereços locais: http://camara-teste.localhost:3001 e http://camara-exemplo.localhost:3001
 */
import { type DadosDoOrgao, implantarOrgao, obterPrismaPlataforma } from '../src';
import type { Prisma } from '../src/generated/prisma/client';
import { CONTEUDO_EXEMPLO, CONTEUDO_TESTE, type ConteudoDeExemplo, semearConteudo } from './seed-conteudo';

interface OrgaoDeTeste {
  orgao: DadosDoOrgao & { id: string };
  identidade: Prisma.OrgaoConfigUpdateInput;
  conteudo: ConteudoDeExemplo;
}

const ORGAOS: OrgaoDeTeste[] = [
  {
    orgao: {
      id: 'orgao-camara-teste',
      nome: 'Câmara Municipal de Teste',
      slug: 'camara-teste',
      cnpj: '00.000.000/0000-01',
      uf: 'MT',
      municipio: 'Teste',
      status: 'ATIVO',
    },
    identidade: {
      corPrimaria: '#14532d',
      corDestaque: '#ca8a04',
      telefone: '(65) 3000-0001',
      email: 'contato@camara-teste.test',
      endereco: 'Rua das Flores, 100, Centro, Teste/MT',
      horarioAtendimento: 'Segunda a sexta, das 8h às 14h',
      sessoesOrdinarias: 'Terças-feiras, às 9h',
      encarregadoNome: 'Encarregado de Dados (exemplo)',
      encarregadoEmail: 'lgpd@camara-teste.test',
      textoSobre:
        'A Câmara Municipal de Teste é o Poder Legislativo do município. Representa a população, faz as leis municipais e fiscaliza a aplicação dos recursos públicos.\n\nAs sessões ordinárias são abertas ao público e transmitidas pela internet. Os vereadores também recebem a população nos gabinetes, no horário de atendimento.',
    },
    conteudo: CONTEUDO_TESTE,
  },
  {
    orgao: {
      id: 'orgao-camara-exemplo',
      nome: 'Câmara Municipal de Exemplo',
      slug: 'camara-exemplo',
      cnpj: '00.000.000/0000-02',
      uf: 'MT',
      municipio: 'Exemplo',
      hosts: ['www.camara-exemplo.test'],
      status: 'ATIVO',
    },
    identidade: {
      corPrimaria: '#7f1d1d',
      corDestaque: '#1d4ed8',
      telefone: '(65) 3000-0002',
      email: 'contato@camara-exemplo.test',
      endereco: 'Avenida Central, 2000, Centro, Exemplo/MT',
      horarioAtendimento: 'Segunda a sexta, das 7h30 às 13h30',
      sessoesOrdinarias: 'Quintas-feiras, às 18h',
      textoSobre:
        'Fundada junto com o município, a Câmara Municipal de Exemplo reúne os vereadores eleitos para legislar e fiscalizar o Executivo.\n\nO plenário recebe as sessões ordinárias semanais e as audiências públicas, e o portal reúne as informações de transparência da Casa.',
    },
    conteudo: CONTEUDO_EXEMPLO,
  },
];

const plataforma = obterPrismaPlataforma();

for (const { orgao, identidade, conteudo } of ORGAOS) {
  const existe = await plataforma.organization.findUnique({ where: { slug: orgao.slug } });
  if (!existe) await implantarOrgao(plataforma, orgao);
  const orgaoId = existe?.id ?? orgao.id;
  await plataforma.orgaoConfig.update({ where: { orgaoId }, data: identidade });
  await semearConteudo(plataforma, orgaoId, conteudo);
  console.log(`${existe ? 'atualizado' : 'criado'}: ${orgao.nome} (com notícias, vereadores, mesa, comissões, agenda, documentos e transparência)`);
}

await plataforma.$disconnect();
