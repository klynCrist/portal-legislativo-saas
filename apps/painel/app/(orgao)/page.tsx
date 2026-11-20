import { obterMarcaDoOrgao, rotuloDoPapel } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

export default async function InicioDoPainel() {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const marca = await obterMarcaDoOrgao(orgaoId);

  return (
    <>
      <h1 className="text-2xl font-semibold">{marca?.nomeOficial ?? 'Painel'}</h1>
      <p className="mt-2 text-gray-700">
        Olá, {sessao.user.name}. Você entrou como {rotuloDoPapel(papel)} deste órgão.
      </p>
      <p className="mt-6 rounded-md border border-gray-300 bg-white p-4 text-gray-700">
        Notícias, agenda, Ouvidoria, e-SIC e o construtor de páginas vão aparecer aqui.
      </p>
    </>
  );
}
