import type { OrgaoDaVitrine } from '@/lib/orgao';
import { digitosDoTelefone } from '@/lib/texto';

/**
 * O que a vitrine mostra quando o contrato do órgão está bloqueado ou encerrado (Fase 7a):
 * uma página neutra, sem falar de contrato com o cidadão, só com os contatos oficiais
 * da Câmara. Sem menu nem busca: nenhuma outra página do portal está disponível.
 */
export function PortalIndisponivel({ orgao }: { orgao: OrgaoDaVitrine }) {
  const contatos = [
    orgao.telefone ? { rotulo: 'Telefone', valor: orgao.telefone, href: `tel:${digitosDoTelefone(orgao.telefone)}` } : null,
    orgao.email ? { rotulo: 'E-mail', valor: orgao.email, href: `mailto:${orgao.email}` } : null,
    orgao.endereco ? { rotulo: 'Endereço', valor: orgao.endereco, href: null } : null,
    orgao.horarioAtendimento ? { rotulo: 'Atendimento', valor: orgao.horarioAtendimento, href: null } : null,
  ].filter((contato) => contato !== null);

  return (
    <main id="conteudo" className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-16 sm:px-6">
      <p className="text-sm font-semibold tracking-wide text-tinta-suave uppercase">
        {orgao.nomeOficial} · {orgao.municipio}/{orgao.uf}
      </p>
      <h1 className="mt-3 font-serif text-3xl leading-tight font-semibold text-tinta sm:text-4xl">Portal temporariamente indisponível</h1>
      <p className="mt-4 text-lg leading-relaxed text-tinta-suave">
        Este portal está fora do ar por enquanto. Para falar com a Câmara, inclusive sobre pedidos de informação e
        manifestações, use os contatos oficiais abaixo.
      </p>

      {contatos.length > 0 ? (
        <section aria-labelledby="titulo-contatos" className="mt-10">
          <h2 id="titulo-contatos" className="font-serif text-xl font-semibold text-tinta">
            Contatos oficiais da Câmara
          </h2>
          <dl className="mt-4 divide-y divide-linha border-y border-linha">
            {contatos.map((contato) => (
              <div key={contato.rotulo} className="flex flex-wrap gap-x-6 gap-y-0.5 py-3">
                <dt className="w-32 shrink-0 font-semibold text-tinta">{contato.rotulo}</dt>
                <dd className="min-w-0 break-words text-tinta-suave">
                  {contato.href ? (
                    <a href={contato.href} className="text-tinta underline decoration-1 underline-offset-4 hover:decoration-2">
                      {contato.valor}
                    </a>
                  ) : (
                    contato.valor
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </main>
  );
}
