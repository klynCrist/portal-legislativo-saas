import { resumoDaAgenda, resumoDasNoticias, resumoDaTransparencia, resumoDosDocumentos } from '@portal/db';
import { fusoDaUf, inicioDoDiaNoFuso } from '@portal/ui';
import Link from 'next/link';
import { CLASSE_LINK, CLASSE_LINK_BOTAO } from '@/components/ui';
import { obterMarcaDoOrgao, rotuloDoPapel } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

interface SecaoDoResumo {
  id: string;
  titulo: string;
  novo: { href: string; rotulo: string };
  /** Cada número leva à lista já filtrada. */
  numeros: { rotulo: string; valor: number; href: string }[];
}

export default async function InicioDoPainel() {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const marca = await obterMarcaDoOrgao(orgaoId);
  const hoje = inicioDoDiaNoFuso(new Date(), fusoDaUf(marca?.uf ?? ''));
  const [noticias, agenda, documentos, transparencia] = await Promise.all([
    resumoDasNoticias(orgaoId),
    resumoDaAgenda(orgaoId, hoje),
    resumoDosDocumentos(orgaoId),
    resumoDaTransparencia(orgaoId),
  ]);
  const vitrine = marca ? enderecoNaVitrine(marca.slug) : null;

  const secoes: SecaoDoResumo[] = [
    {
      id: 'noticias',
      titulo: 'Notícias',
      novo: { href: '/noticias/nova', rotulo: 'Nova notícia' },
      numeros: [
        { rotulo: 'Publicadas', valor: noticias.publicada, href: '/noticias?situacao=publicada' },
        { rotulo: 'Agendadas', valor: noticias.agendada, href: '/noticias?situacao=agendada' },
        { rotulo: 'Rascunhos', valor: noticias.rascunho, href: '/noticias?situacao=rascunho' },
      ],
    },
    {
      id: 'agenda',
      titulo: 'Agenda',
      novo: { href: '/agenda/novo', rotulo: 'Novo evento' },
      numeros: [
        { rotulo: 'Próximos eventos no portal', valor: agenda.proximos, href: '/agenda?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: agenda.rascunhos, href: '/agenda?periodo=todos&situacao=rascunho' },
      ],
    },
    {
      id: 'documentos',
      titulo: 'Documentos legislativos',
      novo: { href: '/documentos/novo', rotulo: 'Novo documento' },
      numeros: [
        { rotulo: 'Publicados', valor: documentos.publicados, href: '/documentos?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: documentos.rascunhos, href: '/documentos?situacao=rascunho' },
      ],
    },
    {
      id: 'transparencia',
      titulo: 'Transparência',
      novo: { href: '/transparencia/novo', rotulo: 'Novo item' },
      numeros: [
        { rotulo: 'Publicados', valor: transparencia.publicados, href: '/transparencia?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: transparencia.rascunhos, href: '/transparencia?situacao=rascunho' },
      ],
    },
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

      {secoes.map((secao) => (
        <section key={secao.id} aria-labelledby={`titulo-${secao.id}`} className="mt-8 rounded-md border border-gray-300 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 id={`titulo-${secao.id}`} className="text-xl font-semibold">
              {secao.titulo}
            </h2>
            <Link href={secao.novo.href} className={CLASSE_LINK_BOTAO}>
              {secao.novo.rotulo}
            </Link>
          </div>
          <ul className="mt-4 flex flex-wrap gap-4">
            {secao.numeros.map((numero) => (
              <li key={numero.href} className="min-w-0 grow basis-48">
                <Link
                  href={numero.href}
                  className="block h-full rounded-md border border-gray-300 p-4 hover:bg-gray-50 focus:outline-2 focus:outline-offset-2 focus:outline-blue-800"
                >
                  <span className="block text-3xl font-semibold text-gray-900">{numero.valor}</span>
                  <span className="text-gray-700">{numero.rotulo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="mt-6 text-sm text-gray-600">Vereadores, mesa diretora, comissões e os contatos do órgão entram na próxima etapa.</p>
    </>
  );
}
