import { estatisticasDoEsic } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { fusoDaUf } from '@/lib/datas';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Relatório de pedidos de informação' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

const NUMERO = new Intl.NumberFormat('pt-BR');

/** A média vem arredondada em dias: zero quer dizer menos de meio dia. */
function tempoMedio(dias: number | null): string {
  if (dias === null) return 'Nenhum pedido deste ano foi respondido ainda.';
  if (dias === 0) return 'Tempo médio de resposta: menos de 1 dia.';
  return `Tempo médio de resposta: ${NUMERO.format(dias)} ${dias === 1 ? 'dia corrido' : 'dias corridos'}.`;
}

export default async function RelatorioDoEsic({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const anos = await estatisticasDoEsic(orgao.id, fusoDaUf(orgao.uf));

  return (
    <>
      <CabecalhoDaPagina
        titulo="Relatório de pedidos de informação"
        rotuloNaTrilha="Relatório"
        trilha={[{ href: '/e-sic', rotulo: 'e-SIC' }]}
        descricao={
          <p>
            Quantos pedidos a {orgao.nomeOficial} recebeu pelo e-SIC, como respondeu e quantos recursos houve, ano a ano (Lei de
            Acesso à Informação, art. 30). Os números são atualizados a cada resposta.
          </p>
        }
      />

      {anos.length === 0 ? (
        <p className="text-tinta-suave">
          Ainda não há pedidos registrados neste portal.{' '}
          <Link href="/e-sic" className="link">
            Faça um pedido de informação
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-8">
          {anos.map((ano) => {
            const numeros = [
              { rotulo: 'Pedidos recebidos', valor: ano.recebidos, destaque: true },
              { rotulo: 'Acesso concedido', valor: ano.concedidos },
              { rotulo: 'Acesso concedido em parte', valor: ano.parcialmenteConcedidos },
              { rotulo: 'Acesso negado', valor: ano.negados },
              { rotulo: 'Outras respostas', valor: ano.outrasRespostas },
              { rotulo: 'Em andamento', valor: ano.emAndamento },
              { rotulo: 'Respondidos no prazo', valor: ano.respondidosNoPrazo },
              { rotulo: 'Recursos', valor: ano.recursos },
              { rotulo: 'Recursos aceitos', valor: ano.recursosProvidos },
            ];
            return (
              <section key={ano.ano} aria-labelledby={`ano-${ano.ano}`} className="cartao p-6 sm:p-7">
                <h2 id={`ano-${ano.ano}`} className="font-serif text-2xl font-semibold text-tinta">
                  {ano.ano}
                </h2>
                {/* Lado a lado enquanto couber: com a fonte grande, um embaixo do outro. */}
                <dl className="mt-5 flex flex-wrap gap-3">
                  {numeros.map((numero) => (
                    <div
                      key={numero.rotulo}
                      className={`min-w-0 grow basis-44 rounded-xl border border-linha p-4 ${numero.destaque ? 'bg-papel' : ''}`}
                    >
                      <dt className="text-sm font-semibold text-tinta-fraca">{numero.rotulo}</dt>
                      <dd className="mt-1 font-serif text-3xl font-semibold text-tinta">{NUMERO.format(numero.valor)}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-sm text-tinta-suave">{tempoMedio(ano.diasParaResponder)}</p>
              </section>
            );
          })}
          <p className="max-w-3xl text-sm text-tinta-fraca">
            “Outras respostas” reúne informação inexistente, pedido fora da competência da Câmara, pedido repetido e o que não
            era pedido de informação. “Respondidos no prazo” conta os respondidos até a data-limite, já com a prorrogação.
          </p>
        </div>
      )}
    </>
  );
}
