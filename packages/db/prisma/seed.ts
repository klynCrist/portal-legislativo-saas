/**
 * Dados de desenvolvimento: dois órgãos fictícios. Idempotente.
 * Endereços locais: http://camara-teste.localhost:3001 e http://camara-exemplo.localhost:3001
 */
import { type DadosDoOrgao, implantarOrgao, obterPrismaPlataforma } from '../src';

const ORGAOS: DadosDoOrgao[] = [
  {
    id: 'orgao-camara-teste',
    nome: 'Câmara Municipal de Teste',
    slug: 'camara-teste',
    cnpj: '00.000.000/0000-01',
    uf: 'MT',
    municipio: 'Teste',
    status: 'ATIVO',
  },
  {
    id: 'orgao-camara-exemplo',
    nome: 'Câmara Municipal de Exemplo',
    slug: 'camara-exemplo',
    cnpj: '00.000.000/0000-02',
    uf: 'MT',
    municipio: 'Exemplo',
    hosts: ['www.camara-exemplo.test'],
    status: 'ATIVO',
  },
];

const plataforma = obterPrismaPlataforma();

for (const orgao of ORGAOS) {
  const existe = await plataforma.organization.findUnique({ where: { slug: orgao.slug } });
  if (existe) {
    console.log(`já existe: ${orgao.nome}`);
    continue;
  }
  await implantarOrgao(plataforma, orgao);
  console.log(`criado: ${orgao.nome}`);
}

await plataforma.$disconnect();
