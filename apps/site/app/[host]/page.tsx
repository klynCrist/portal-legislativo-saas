import { listarNoticiasPublicadas, listarProximosEventos, obterMesaDiretora } from '@portal/db';
import Link from 'next/link';
import { CartaoAtendimento } from '@/components/CartaoAtendimento';
import { CartaoNoticia } from '@/components/CartaoNoticia';
import { FotoOuIniciais } from '@/components/FotoOuIniciais';
import { Icone } from '@/components/Icone';
import { ListaDeAcessos } from '@/components/ListaDeAcessos';
import { SeloDaData } from '@/components/SeloDaData';
import { chaveDoDia, enderecoNaAgenda, inicioDoDia, quandoAcontece } from '@/lib/agenda';
import { fusoDaUf } from '@/lib/datas';
import { exigirOrgao } from '@/lib/orgao';
import { comMaiuscula, paragrafos } from '@/lib/texto';
import { ACESSO_RAPIDO } from '@/templates/camara/v1/menu';

interface PaginaProps {
  params: Promise<{ host: string }>;
}

/** Título de seção com o link "ver tudo" ao lado (ou embaixo, se não couber). */
function TituloDaSecao({ id, titulo, href, rotulo }: { id: string; titulo: string; href?: string; rotulo?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <h2 id={id} className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta sm:text-3xl">
        {titulo}
      </h2>
      {href && rotulo ? (
        <Link href={href} className="group inline-flex items-center gap-1.5 font-semibold text-primaria-forte decoration-1 underline-offset-4 hover:underline">
          {rotulo}
          <Icone nome="seta-direita" className="size-4 transition-transform duration-300 ease-mola group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}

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
  const [principal, ...outras] = noticias;

  return (
    <>
      {/* Abertura: quem é o órgão, o que vem pela frente na agenda e como participar. */}
      <section aria-labelledby="titulo-inicio" className="sangria sobre-primaria a11y-hc-fundo bg-primaria text-primaria-texto">
        <div className="container-portal flex flex-wrap items-center gap-x-14 gap-y-10 py-14 sm:py-20">
          <div className="grow-[3] basis-[26rem]">
            <p className="rotulo">
              Poder Legislativo · {orgao.municipio}/{orgao.uf}
            </p>
            <h1 id="titulo-inicio" className="mt-4 font-serif text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">
              {orgao.nomeOficial}
            </h1>
            {resumo ? <p className="mt-6 max-w-[38rem] text-lg">{resumo}</p> : null}
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/sobre" className="botao botao-invertido">
                Conheça a Câmara
                <Icone nome="seta-direita" className="size-4" />
              </Link>
              <Link href="/ouvidoria" className="botao botao-contorno">
                Fale com a Ouvidoria
              </Link>
            </div>
          </div>

          {eventos.length > 0 ? (
            <section
              aria-labelledby="titulo-agenda"
              className="superficie a11y-hc-fundo grow-[2] basis-80 rounded-2xl bg-white p-6 text-tinta shadow-flutuante sm:p-7"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="titulo-agenda" className="font-serif text-xl font-semibold">
                  Próximos eventos
                </h2>
                <Link href="/agenda" className="link text-sm font-semibold">
                  Agenda completa
                </Link>
              </div>
              <ul className="mt-2 divide-y divide-linha">
                {eventos.map((evento) => (
                  <li key={evento.id} className="group relative flex gap-4 py-4 last:pb-0">
                    <SeloDaData data={evento.inicio} fuso={fuso} />
                    <div className="min-w-0">
                      {evento.tipo ? <p className="rotulo text-primaria-forte">{evento.tipo}</p> : null}
                      <h3 className="mt-1 leading-snug font-semibold">
                        <Link
                          href={enderecoNaAgenda(evento.inicio, fuso)}
                          className="link-esticado decoration-1 underline-offset-4 group-hover:underline"
                        >
                          {evento.titulo}
                        </Link>
                      </h3>
                      <p className="mt-1 text-sm text-tinta-suave">
                        <time dateTime={evento.inicio.toISOString()}>{comMaiuscula(quandoAcontece(evento.inicio, evento.fim, fuso))}</time>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : orgao.sessoesOrdinarias ? (
            <div className="superficie a11y-hc-fundo grow-[2] basis-80 rounded-2xl bg-white p-6 text-tinta shadow-flutuante sm:p-7">
              <p className="flex items-center gap-2 font-serif text-xl font-semibold">
                <Icone nome="calendario" className="text-primaria-forte" />
                Sessões ordinárias
              </p>
              <p className="mt-2 text-tinta-suave">{orgao.sessoesOrdinarias}</p>
              <Link href="/agenda" className="link mt-4 inline-block text-sm font-semibold">
                Ver a agenda
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="titulo-acesso" className="mt-14 sm:mt-16">
        <TituloDaSecao id="titulo-acesso" titulo="Acesso rápido" />
        <div className="mt-6">
          <ListaDeAcessos itens={ACESSO_RAPIDO} />
        </div>
      </section>

      {principal ? (
        <section aria-labelledby="titulo-noticias" className="mt-16 sm:mt-20">
          <TituloDaSecao id="titulo-noticias" titulo="Últimas notícias" href="/noticias" rotulo="Todas as notícias" />
          {/* A mais recente em destaque; as outras numa coluna ao lado (embaixo, se não couber). */}
          <div className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            <div className="grow-[3] basis-[28rem]">
              <CartaoNoticia noticia={principal} uf={orgao.uf} nivel={3} variante="destaque" />
            </div>
            {outras.length > 0 ? (
              <ul className="grow-[2] basis-72 divide-y divide-linha">
                {outras.map((noticia) => (
                  <li key={noticia.slug}>
                    <CartaoNoticia noticia={noticia} uf={orgao.uf} nivel={3} variante="compacta" />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="mt-16 flex flex-wrap items-start gap-x-10 gap-y-12 sm:mt-20">
        {mesa.length > 0 ? (
          <section aria-labelledby="titulo-mesa" className="grow-[2] basis-[30rem]">
            <TituloDaSecao id="titulo-mesa" titulo="Mesa Diretora" href="/vereadores" rotulo="Conheça os vereadores" />
            <ul className="mt-6 flex flex-wrap gap-4">
              {mesa.map((membro) => (
                <li key={membro.vereador.slug} className="cartao cartao-interativo group flex grow basis-64 items-center gap-4 p-4">
                  <FotoOuIniciais nome={membro.vereador.nome} foto={membro.vereador.fotoArquivo} url={membro.vereador.fotoUrl} tamanho={56} />
                  <div className="min-w-0">
                    <p className="text-sm text-tinta-fraca">{membro.cargo}</p>
                    <p className="font-serif text-lg leading-snug font-semibold text-tinta">
                      <Link
                        href={`/vereadores/${membro.vereador.slug}`}
                        className="link-esticado decoration-1 underline-offset-4 group-hover:underline"
                      >
                        {membro.vereador.nome}
                      </Link>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <CartaoAtendimento orgao={orgao} className="grow basis-80" />
      </div>
    </>
  );
}
