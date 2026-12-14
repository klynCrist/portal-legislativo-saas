import { SECOES_DA_TRANSPARENCIA, type SecaoPublicadaDaTransparencia, secoesPublicadasDaTransparencia } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { type Acesso, ListaDeAcessos } from '@/components/ListaDeAcessos';
import { PedidoDeInformacao } from '@/components/PedidoDeInformacao';
import { dataCivil } from '@/lib/datas';
import { exigirOrgao } from '@/lib/orgao';
import { enderecoDaSecao, ICONE_DA_SECAO } from '@/lib/transparencia';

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

const NUMERO = new Intl.NumberFormat('pt-BR');

/** Cartão da seção: o título leva à página dela (o cartão inteiro é clicável). Sem a lista dos itens. */
function CartaoDaSecao({ secao }: { secao: SecaoPublicadaDaTransparencia }) {
  const { titulo, descricao } = SECOES_DA_TRANSPARENCIA[secao.categoria];
  return (
    <div className="cartao cartao-interativo group flex w-full items-start gap-4 p-5 sm:p-6">
      <span
        aria-hidden="true"
        className="a11y-hc-fundo flex size-12 shrink-0 items-center justify-center rounded-xl bg-primaria/10 text-primaria-forte transition-colors duration-300 group-hover:bg-primaria group-hover:text-primaria-texto"
      >
        <Icone nome={ICONE_DA_SECAO[secao.categoria]} className="size-6" />
      </span>
      <div className="min-w-0 grow">
        <h2 className="font-serif text-xl leading-snug font-semibold text-tinta">
          <Link href={enderecoDaSecao(secao.categoria)} className="link-esticado decoration-2 underline-offset-4 group-hover:underline">
            {titulo}
          </Link>
        </h2>
        <p className="mt-1 text-tinta-suave">{descricao}</p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-tinta-fraca">
          <span className="font-semibold text-tinta-suave">
            {NUMERO.format(secao.total)} {secao.total === 1 ? 'item' : 'itens'}
          </span>
          {secao.ultimaPublicacao ? <span>Última publicação em {dataCivil(secao.ultimaPublicacao)}</span> : null}
        </p>
      </div>
      <Icone
        nome="chevron-direita"
        className="mt-1 size-5 text-tinta-fraca transition-transform duration-300 ease-mola group-hover:translate-x-0.5"
      />
    </div>
  );
}

export default async function Transparencia({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const secoes = await secoesPublicadasDaTransparencia(orgao.id);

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
        // Colunas de largura igual, com mínimo em rem: com a fonte em 200%, fica uma coluna só.
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))] gap-4">
          {secoes.map((secao) => (
            <li key={secao.categoria} className="flex">
              <CartaoDaSecao secao={secao} />
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="transparencia-legislativo" className="mt-14">
        <h2 id="transparencia-legislativo" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta">
          Atividade legislativa
        </h2>
        <div className="mt-5">
          <ListaDeAcessos itens={ATIVIDADE_LEGISLATIVA} />
        </div>
      </section>

      <PedidoDeInformacao />
    </>
  );
}
