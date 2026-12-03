import { obterMesaDiretora } from '@portal/db';
import Link from 'next/link';
import { CartaoAtendimento } from '@/components/CartaoAtendimento';
import { FotoOuIniciais } from '@/components/FotoOuIniciais';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

/** Os membros da Mesa e, ao lado (embaixo, se não couber), os contatos de atendimento. */
export async function MesaDiretora({ orgao, id, props, classe }: PropsDoComponente<'MesaDiretora'>) {
  const mesa = await obterMesaDiretora(orgao.id);
  if (mesa.length === 0 && !props.comAtendimento) return null;

  return (
    <div className={`flex flex-wrap items-start gap-x-10 gap-y-12 ${classe}`}>
      {mesa.length > 0 ? (
        <section aria-labelledby={`titulo-${id}`} className="grow-[2] basis-[30rem]">
          <TituloDaSecao id={`titulo-${id}`} titulo={props.titulo} href="/vereadores" rotulo="Conheça os vereadores" />
          <ul className="mt-6 flex flex-wrap gap-4">
            {mesa.map((membro) => (
              <li key={membro.vereador.slug} className="cartao cartao-interativo group flex grow basis-64 items-center gap-4 p-4">
                <FotoOuIniciais nome={membro.vereador.nome} foto={membro.vereador.fotoArquivo} url={membro.vereador.fotoUrl} tamanho={56} />
                <div className="min-w-0">
                  <p className="text-sm text-tinta-fraca">{membro.cargo}</p>
                  <p className="font-serif text-lg leading-snug font-semibold text-tinta">
                    <Link href={`/vereadores/${membro.vereador.slug}`} className="link-esticado decoration-1 underline-offset-4 group-hover:underline">
                      {membro.vereador.nome}
                    </Link>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {props.comAtendimento ? <CartaoAtendimento orgao={orgao} className="grow basis-80" /> : null}
    </div>
  );
}
