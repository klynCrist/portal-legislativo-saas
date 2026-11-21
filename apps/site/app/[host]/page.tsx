import { listarNoticiasPublicadas, listarProximosEventos, obterMesaDiretora } from '@portal/db';
import Link from 'next/link';
import { CartaoAtendimento } from '@/components/CartaoAtendimento';
import { CartaoEvento } from '@/components/CartaoEvento';
import { CartaoNoticia } from '@/components/CartaoNoticia';
import { chaveDoDia, inicioDoDia } from '@/lib/agenda';
import { fusoDaUf } from '@/lib/datas';
import { exigirOrgao } from '@/lib/orgao';
import { paragrafos } from '@/lib/texto';

interface PaginaProps {
  params: Promise<{ host: string }>;
}

const LINK_DA_SECAO = 'font-medium text-primaria-forte underline';

export default async function Inicio({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const fuso = fusoDaUf(orgao.uf);
  // Desde o começo de hoje: a sessão que começou às 9h continua na lista durante o dia.
  const hoje = inicioDoDia(chaveDoDia(new Date(), fuso), fuso);
  const [{ itens: noticias }, mesa, eventos] = await Promise.all([
    listarNoticiasPublicadas(orgao.id, 1, 3),
    obterMesaDiretora(orgao.id),
    listarProximosEventos(orgao.id, hoje, 3),
  ]);
  const [resumo] = paragrafos(orgao.textoSobre);

  return (
    <>
      <section aria-labelledby="titulo-inicio" className="a11y-hc-fundo rounded-lg bg-primaria px-6 py-10 text-primaria-texto">
        <h1 id="titulo-inicio" className="text-3xl font-bold sm:text-4xl">
          {orgao.nomeOficial}
        </h1>
        <p className="mt-2 text-lg">
          Poder Legislativo do município de {orgao.municipio}/{orgao.uf}
        </p>
      </section>

      {noticias.length > 0 ? (
        <section aria-labelledby="titulo-noticias" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="titulo-noticias" className="text-2xl font-semibold">
              Últimas notícias
            </h2>
            <Link href="/noticias" className={LINK_DA_SECAO}>
              Todas as notícias
            </Link>
          </div>
          <ul className="mt-4 grid gap-6 md:grid-cols-3">
            {noticias.map((noticia) => (
              <li key={noticia.slug}>
                <CartaoNoticia noticia={noticia} uf={orgao.uf} nivel={3} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {eventos.length > 0 ? (
        <section aria-labelledby="titulo-agenda" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="titulo-agenda" className="text-2xl font-semibold">
              Próximos eventos
            </h2>
            <Link href="/agenda" className={LINK_DA_SECAO}>
              Agenda completa
            </Link>
          </div>
          <ul className="mt-4 grid gap-6 md:grid-cols-3">
            {eventos.map((evento) => (
              <li key={evento.id}>
                <CartaoEvento evento={evento} fuso={fuso} compacto />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-2">
          <section aria-labelledby="titulo-sobre" className="rounded-lg border border-gray-300 p-6">
            <h2 id="titulo-sobre" className="text-xl font-semibold">
              Sobre a Câmara
            </h2>
            <p className="mt-3 text-gray-800">{resumo ?? 'As informações institucionais da Câmara serão publicadas em breve.'}</p>
            <Link href="/sobre" className={`mt-4 inline-block ${LINK_DA_SECAO}`}>
              Conheça a Câmara
            </Link>
          </section>

          {mesa.length > 0 ? (
            <section aria-labelledby="titulo-mesa" className="rounded-lg border border-gray-300 p-6">
              <h2 id="titulo-mesa" className="text-xl font-semibold">
                Mesa Diretora
              </h2>
              <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr]">
                {mesa.map((membro) => (
                  <div key={membro.vereador.slug} className="contents">
                    <dt className="font-medium text-gray-900">{membro.cargo}</dt>
                    <dd>
                      <Link href={`/vereadores/${membro.vereador.slug}`} className="text-primaria-forte underline">
                        {membro.vereador.nome}
                      </Link>
                    </dd>
                  </div>
                ))}
              </dl>
              <Link href="/vereadores" className={`mt-4 inline-block ${LINK_DA_SECAO}`}>
                Conheça os vereadores
              </Link>
            </section>
          ) : null}
        </div>
        <CartaoAtendimento orgao={orgao} />
      </div>
    </>
  );
}
