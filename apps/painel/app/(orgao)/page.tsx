import { resumoDasNoticias } from '@portal/db';
import Link from 'next/link';
import { CLASSE_LINK, CLASSE_LINK_BOTAO } from '@/components/ui';
import { obterMarcaDoOrgao, rotuloDoPapel } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

export default async function InicioDoPainel() {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const [marca, noticias] = await Promise.all([obterMarcaDoOrgao(orgaoId), resumoDasNoticias(orgaoId)]);
  const vitrine = marca ? enderecoNaVitrine(marca.slug) : null;
  const numeros = [
    { rotulo: 'Publicadas', valor: noticias.publicada, situacao: 'publicada' },
    { rotulo: 'Agendadas', valor: noticias.agendada, situacao: 'agendada' },
    { rotulo: 'Rascunhos', valor: noticias.rascunho, situacao: 'rascunho' },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">{marca?.nomeOficial ?? 'Painel'}</h1>
      <p className="mt-2 text-gray-700">
        Olá, {sessao.user.name}. Você entrou como {rotuloDoPapel(papel)} deste órgão.
      </p>
      {vitrine ? (
        <p className="mt-2">
          <a href={vitrine} className={CLASSE_LINK}>
            Ver o portal
          </a>
        </p>
      ) : null}

      <section aria-labelledby="titulo-noticias" className="mt-8 rounded-md border border-gray-300 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="titulo-noticias" className="text-xl font-semibold">
            Notícias
          </h2>
          <Link href="/noticias/nova" className={CLASSE_LINK_BOTAO}>
            Nova notícia
          </Link>
        </div>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          {numeros.map((numero) => (
            <li key={numero.situacao}>
              <Link
                href={`/noticias?situacao=${numero.situacao}`}
                className="block rounded-md border border-gray-300 p-4 hover:bg-gray-50 focus:outline-2 focus:outline-offset-2 focus:outline-blue-800"
              >
                <span className="block text-3xl font-semibold text-gray-900">{numero.valor}</span>
                <span className="text-gray-700">{numero.rotulo}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-6 text-sm text-gray-600">Agenda, documentos, transparência, vereadores e comissões entram nas próximas etapas.</p>
    </>
  );
}
