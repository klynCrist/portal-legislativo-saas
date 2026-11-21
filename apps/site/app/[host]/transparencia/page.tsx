import { type CategoriaTransparencia, type ItemDeTransparencia, listarTransparencia, SECOES_DA_TRANSPARENCIA } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { linkDoArquivo } from '@/lib/arquivos';
import { dataCivil } from '@/lib/datas';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Transparência' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

/** Páginas do próprio portal que a LAI pede (atividade legislativa). Iguais para todos os órgãos do template. */
const ATIVIDADE_LEGISLATIVA = [
  { href: '/documentos', rotulo: 'Documentos legislativos', descricao: 'Leis, resoluções, projetos e requerimentos.' },
  { href: '/agenda', rotulo: 'Agenda', descricao: 'Sessões, audiências públicas e reuniões de comissões.' },
  { href: '/vereadores', rotulo: 'Vereadores', descricao: 'Composição da Câmara e contatos dos gabinetes.' },
  { href: '/comissoes', rotulo: 'Comissões', descricao: 'Comissões permanentes e seus membros.' },
];

const LINK = 'font-medium text-primaria-forte underline hover:no-underline focus:outline-2 focus:outline-offset-2';

function Item({ item }: { item: ItemDeTransparencia }) {
  const link = linkDoArquivo(item.arquivo, item);
  const titulo = `${item.titulo}${item.referencia ? ` – ${item.referencia}` : ''}`;
  return (
    <>
      {link ? (
        <a href={link.href} className={LINK}>
          {titulo}
        </a>
      ) : (
        <span className="font-medium">{titulo}</span>
      )}
      {link?.descricao ? <span className="text-sm text-gray-700"> ({link.descricao})</span> : null}
      {item.descricao ? <p className="mt-1 text-gray-800">{item.descricao}</p> : null}
      <p className="mt-1 text-sm text-gray-700">
        {item.data ? `Publicado em ${dataCivil(item.data)}` : null}
        {link?.site ? `Site externo: ${link.site}` : null}
      </p>
    </>
  );
}

export default async function Transparencia({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const itens = await listarTransparencia(orgao.id);
  const secoes = (Object.entries(SECOES_DA_TRANSPARENCIA) as [CategoriaTransparencia, { titulo: string; descricao: string }][])
    .map(([categoria, secao]) => ({ categoria, ...secao, itens: itens.filter((item) => item.categoria === categoria) }))
    .filter((secao) => secao.itens.length > 0);

  return (
    <>
      <h1 className="text-3xl font-bold">Transparência</h1>
      <p className="mt-2 max-w-3xl text-gray-800">
        Informações públicas da {orgao.nomeOficial}, em cumprimento à Lei de Acesso à Informação (Lei nº 12.527/2011) e à Lei
        Complementar nº 131/2009.
      </p>

      {secoes.length === 0 ? (
        <p className="mt-6 text-gray-800">Os links e arquivos de transparência serão publicados em breve.</p>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {secoes.map((secao) => (
            <section
              key={secao.categoria}
              aria-labelledby={`transparencia-${secao.categoria}`}
              className="rounded-lg border border-gray-300 p-6"
            >
              <h2 id={`transparencia-${secao.categoria}`} className="text-xl font-semibold">
                {secao.titulo}
              </h2>
              <p className="mt-1 text-sm text-gray-700">{secao.descricao}</p>
              <ul className="mt-4 space-y-4">
                {secao.itens.map((item) => (
                  <li key={item.id}>
                    <Item item={item} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <section aria-labelledby="transparencia-legislativo" className="mt-6 rounded-lg border border-gray-300 p-6">
        <h2 id="transparencia-legislativo" className="text-xl font-semibold">
          Atividade legislativa
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {ATIVIDADE_LEGISLATIVA.map((pagina) => (
            <li key={pagina.href}>
              <Link href={pagina.href} className={LINK}>
                {pagina.rotulo}
              </Link>
              <p className="mt-1 text-gray-800">{pagina.descricao}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
