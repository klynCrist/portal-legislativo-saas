import { type CategoriaTransparencia, type ItemDeTransparencia, listarTransparencia, SECOES_DA_TRANSPARENCIA } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone, type NomeDoIcone } from '@/components/Icone';
import { type Acesso, ListaDeAcessos } from '@/components/ListaDeAcessos';
import { linkDoArquivo } from '@/lib/arquivos';
import { dataCivil } from '@/lib/datas';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Transparência' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

/** Páginas do próprio portal que a LAI pede (atividade legislativa). Iguais para todos os órgãos do template. */
const ATIVIDADE_LEGISLATIVA: Acesso[] = [
  { href: '/documentos', rotulo: 'Documentos legislativos', descricao: 'Leis, resoluções, projetos e requerimentos.', icone: 'documento' },
  { href: '/agenda', rotulo: 'Agenda', descricao: 'Sessões, audiências públicas e reuniões de comissões.', icone: 'calendario' },
  { href: '/vereadores', rotulo: 'Vereadores', descricao: 'Composição da Câmara e contatos dos gabinetes.', icone: 'pessoas' },
  { href: '/comissoes', rotulo: 'Comissões', descricao: 'Comissões permanentes e seus membros.', icone: 'grupo' },
];

const ICONE_DA_SECAO: Record<CategoriaTransparencia, NomeDoIcone> = {
  RECEITAS_E_DESPESAS: 'grafico',
  LICITACOES_E_CONTRATOS: 'documento',
  PESSOAL: 'pessoas',
  PLANEJAMENTO_E_PRESTACAO_DE_CONTAS: 'calendario',
  OUTRAS: 'camara',
};

function Item({ item }: { item: ItemDeTransparencia }) {
  const link = linkDoArquivo(item.arquivo, item);
  const titulo = `${item.titulo}${item.referencia ? ` – ${item.referencia}` : ''}`;
  const detalhes = [item.data ? `Publicado em ${dataCivil(item.data)}` : null, link?.site ? `Site externo: ${link.site}` : null].filter(Boolean);

  return (
    <div className="flex gap-3">
      <Icone nome={link?.site ? 'externo' : link ? 'download' : 'documento'} className="mt-1 size-5 text-tinta-fraca" />
      <div className="min-w-0">
        {link ? (
          <a href={link.href} className="link font-semibold">
            {titulo}
          </a>
        ) : (
          <span className="font-semibold text-tinta">{titulo}</span>
        )}
        {link?.descricao ? <span className="text-sm text-tinta-fraca"> ({link.descricao})</span> : null}
        {item.descricao ? <p className="mt-1 text-tinta-suave">{item.descricao}</p> : null}
        {detalhes.length > 0 ? <p className="mt-1 text-sm text-tinta-fraca">{detalhes.join(' · ')}</p> : null}
      </div>
    </div>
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
      <CabecalhoDaPagina
        titulo="Transparência"
        descricao={
          <p>
            Informações públicas da {orgao.nomeOficial}, em cumprimento à Lei de Acesso à Informação (Lei nº 12.527/2011) e à Lei
            Complementar nº 131/2009.
          </p>
        }
      />

      {secoes.length === 0 ? (
        <p className="text-tinta-suave">Os links e arquivos de transparência serão publicados em breve.</p>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          {secoes.map((secao) => (
            <section key={secao.categoria} aria-labelledby={`transparencia-${secao.categoria}`} className="cartao grow basis-[26rem] p-6 sm:p-7">
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="a11y-hc-fundo flex size-11 shrink-0 items-center justify-center rounded-xl bg-primaria/10 text-primaria-forte"
                >
                  <Icone nome={ICONE_DA_SECAO[secao.categoria]} />
                </span>
                <div className="min-w-0">
                  <h2 id={`transparencia-${secao.categoria}`} className="font-serif text-xl leading-snug font-semibold text-tinta">
                    {secao.titulo}
                  </h2>
                  <p className="mt-0.5 text-sm text-tinta-fraca">{secao.descricao}</p>
                </div>
              </div>
              <ul className="mt-5 divide-y divide-linha border-t border-linha">
                {secao.itens.map((item) => (
                  <li key={item.id} className="py-4 last:pb-0">
                    <Item item={item} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <section aria-labelledby="transparencia-legislativo" className="mt-14">
        <h2 id="transparencia-legislativo" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta">
          Atividade legislativa
        </h2>
        <div className="mt-5">
          <ListaDeAcessos itens={ATIVIDADE_LEGISLATIVA} />
        </div>
      </section>

      {/* Transparência passiva (LAI, art. 10): o que não está aqui, o cidadão pede. */}
      <section aria-labelledby="transparencia-pedido" className="cartao mt-14 flex flex-wrap items-center justify-between gap-6 p-6 sm:p-7">
        <div className="min-w-0 grow basis-80">
          <h2 id="transparencia-pedido" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta">
            Não encontrou o que procurava?
          </h2>
          <p className="mt-2 text-tinta-suave">
            Peça a informação pelo e-SIC. Qualquer pessoa pode pedir, sem dizer por quê, e a Câmara responde em até 20 dias.
          </p>
        </div>
        <Link href="/e-sic" className="botao botao-primario">
          <Icone nome="documento" className="size-4" />
          Fazer um pedido de informação
        </Link>
      </section>
    </>
  );
}
