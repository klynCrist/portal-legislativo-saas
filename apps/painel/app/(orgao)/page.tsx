import {
  resumoDaAgenda,
  resumoDaLgpd,
  resumoDaOuvidoria,
  resumoDasNoticias,
  resumoDaTransparencia,
  resumoDoEsic,
  resumoDosDocumentos,
  resumoDosVereadores,
} from '@portal/db';
import { diaNoFuso, fusoDaUf, Icone, inicioDoDiaNoFuso, type NomeDoIcone } from '@portal/ui';
import Link from 'next/link';
import { CLASSE_BOTAO, CLASSE_LINK, VARIANTES_DO_BOTAO } from '@/components/ui';
import {
  obterMarcaDoOrgao,
  obterModulosNoPainel,
  podeAtenderEsic,
  podeAtenderLgpd,
  podeAtenderOuvidoria,
  podeEditarDadosDoOrgao,
  rotuloDoPapel,
} from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

interface Numero {
  rotulo: string;
  valor: number;
  /** Cada número leva à lista já filtrada. */
  href: string;
  /** O número pede atenção (prazo). */
  alerta?: 'vermelho' | 'ambar';
}

interface SecaoDoResumo {
  id: string;
  titulo: string;
  icone: NomeDoIcone;
  /** A lista inteira da seção. */
  href: string;
  /** Atalho para cadastrar (a Ouvidoria não tem: quem cria é o cidadão). */
  novo?: { href: string; rotulo: string };
  numeros: Numero[];
  /** Ocupa a largura toda (seção com três números). */
  larga?: boolean;
}

const COR_DO_ALERTA = { vermelho: 'text-red-700', ambar: 'text-amber-700' } as const;
const PONTO_DO_ALERTA = { vermelho: 'bg-red-600', ambar: 'bg-amber-500' } as const;

/** O primeiro nome para a saudação ("Olá, Ana"); sem nome, a saudação fica sem ele. */
function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? '';
}

/** Ouvidoria, e-SIC e LGPD: prazo legal correndo, no alto da página, com o que vence em destaque. */
function SecaoDePrazo({ secao }: { secao: SecaoDoResumo }) {
  return (
    <section aria-labelledby={`titulo-${secao.id}`} className="cartao flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-3 px-5 pt-4">
        <h3 id={`titulo-${secao.id}`} className="flex items-center gap-2.5 font-semibold text-tinta">
          <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-md bg-marca-suave text-marca">
            <Icone nome={secao.icone} className="size-4" />
          </span>
          {secao.titulo}
        </h3>
      </div>
      <ul className="mt-2 px-2 pb-2">
        {secao.numeros.map((numero) => (
          <li key={numero.href}>
            <Link
              href={numero.href}
              className="group flex min-h-10 items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-sm text-tinta-suave transition-colors hover:bg-papel hover:text-tinta focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca"
            >
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${numero.alerta ? PONTO_DO_ALERTA[numero.alerta] : 'bg-linha-media'}`}
                />
                {numero.rotulo}
              </span>
              <span
                className={`text-lg font-semibold tabular-nums ${numero.alerta ? COR_DO_ALERTA[numero.alerta] : 'text-tinta'}`}
              >
                {numero.valor}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Seção do conteúdo: título que leva à lista e os números lado a lado, cada um para a lista filtrada. */
function SecaoDoConteudo({ secao }: { secao: SecaoDoResumo }) {
  return (
    <section aria-labelledby={`titulo-${secao.id}`} className={`cartao min-w-0 overflow-hidden ${secao.larga ? 'lg:col-span-2' : ''}`}>
      <div className="flex items-center justify-between gap-3 px-5 pt-4">
        <h3 id={`titulo-${secao.id}`} className="flex items-center gap-2.5 font-semibold text-tinta">
          <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-md bg-marca-suave text-marca">
            <Icone nome={secao.icone} className="size-4" />
          </span>
          {secao.titulo}
        </h3>
        <Link
          href={secao.href}
          className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-sm font-medium text-tinta-fraca transition-colors hover:bg-papel hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
        >
          Ver tudo
          <span className="sr-only"> em {secao.titulo}</span>
          <Icone nome="chevron-direita" className="size-4" />
        </Link>
      </div>
      {/* Uma coluna por número, sempre na mesma linha: no celular o rótulo quebra, a grade não. */}
      <ul
        className="mt-3 grid divide-x divide-linha border-t border-linha"
        style={{ gridTemplateColumns: `repeat(${secao.numeros.length}, minmax(0, 1fr))` }}
      >
        {secao.numeros.map((numero) => (
          <li key={numero.href} className="flex min-w-0">
            <Link
              href={numero.href}
              className="group flex w-full flex-col gap-1 px-4 py-4 transition-colors hover:bg-papel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca sm:px-5"
            >
              <span className="text-[1.75rem] leading-none font-semibold tracking-tight text-tinta tabular-nums">
                {numero.valor}
              </span>
              <span className="flex items-center gap-1 text-sm text-tinta-suave group-hover:text-tinta">
                {numero.rotulo}
                <Icone
                  nome="seta-direita"
                  className="size-3.5 shrink-0 text-tinta-fraca opacity-0 transition-[opacity,translate] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function InicioDoPainel() {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const [marca, modulos] = await Promise.all([obterMarcaDoOrgao(orgaoId), obterModulosNoPainel(orgaoId)]);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const hoje = inicioDoDiaNoFuso(new Date(), fuso);
  // Em outro sistema, a seção só aparece enquanto houver registros recebidos pelo portal.
  const atendeOuvidoria = podeAtenderOuvidoria(papel) && modulos.ouvidoria.mostrar;
  const atendeEsic = podeAtenderEsic(papel) && modulos.esic.mostrar;
  const atendeLgpd = podeAtenderLgpd(papel);
  const [ouvidoria, esic, lgpd, noticias, agenda, documentos, transparencia, vereadores] = await Promise.all([
    atendeOuvidoria ? resumoDaOuvidoria(orgaoId, diaNoFuso(new Date(), fuso)) : null,
    atendeEsic ? resumoDoEsic(orgaoId, diaNoFuso(new Date(), fuso)) : null,
    atendeLgpd ? resumoDaLgpd(orgaoId, diaNoFuso(new Date(), fuso)) : null,
    resumoDasNoticias(orgaoId),
    resumoDaAgenda(orgaoId, hoje),
    resumoDosDocumentos(orgaoId),
    resumoDaTransparencia(orgaoId),
    resumoDosVereadores(orgaoId),
  ]);

  const prazos: SecaoDoResumo[] = [
    ...(ouvidoria
      ? [
          {
            id: 'ouvidoria',
            titulo: 'Ouvidoria',
            icone: 'balao' as const,
            href: '/ouvidoria',
            numeros: [
              { rotulo: 'Em aberto', valor: ouvidoria.abertas, href: '/ouvidoria' },
              {
                rotulo: 'Vencem em até 5 dias',
                valor: ouvidoria.vencendo,
                href: '/ouvidoria?prazo=vencendo',
                alerta: ouvidoria.vencendo > 0 ? ('ambar' as const) : undefined,
              },
              {
                rotulo: 'Com prazo vencido',
                valor: ouvidoria.vencidas,
                href: '/ouvidoria?prazo=vencidas',
                alerta: ouvidoria.vencidas > 0 ? ('vermelho' as const) : undefined,
              },
            ],
          },
        ]
      : []),
    ...(esic
      ? [
          {
            id: 'esic',
            titulo: 'e-SIC',
            icone: 'informacao' as const,
            href: '/e-sic',
            numeros: [
              { rotulo: 'Pedidos em aberto', valor: esic.abertos, href: '/e-sic' },
              {
                rotulo: 'Recursos a decidir',
                valor: esic.recursos,
                href: '/e-sic?situacao=em-recurso',
                alerta: esic.recursos > 0 ? ('ambar' as const) : undefined,
              },
              {
                rotulo: 'Com prazo vencido',
                valor: esic.vencidos,
                href: '/e-sic?situacao=todos&prazo=vencidos',
                alerta: esic.vencidos > 0 ? ('vermelho' as const) : undefined,
              },
            ],
          },
        ]
      : []),
    ...(lgpd
      ? [
          {
            id: 'lgpd',
            titulo: 'LGPD',
            icone: 'escudo' as const,
            href: '/lgpd',
            numeros: [
              { rotulo: 'Em aberto', valor: lgpd.abertas, href: '/lgpd' },
              {
                rotulo: 'Vencem em até 5 dias',
                valor: lgpd.vencendo,
                href: '/lgpd?prazo=vencendo',
                alerta: lgpd.vencendo > 0 ? ('ambar' as const) : undefined,
              },
              {
                rotulo: 'Com prazo vencido',
                valor: lgpd.vencidas,
                href: '/lgpd?prazo=vencidas',
                alerta: lgpd.vencidas > 0 ? ('vermelho' as const) : undefined,
              },
            ],
          },
        ]
      : []),
  ];

  const conteudo: SecaoDoResumo[] = [
    {
      id: 'noticias',
      titulo: 'Notícias',
      icone: 'noticia',
      href: '/noticias',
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
      icone: 'calendario',
      href: '/agenda',
      novo: { href: '/agenda/novo', rotulo: 'Novo evento' },
      numeros: [
        { rotulo: 'Próximos no portal', valor: agenda.proximos, href: '/agenda?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: agenda.rascunhos, href: '/agenda?periodo=todos&situacao=rascunho' },
      ],
    },
    {
      id: 'documentos',
      titulo: 'Documentos legislativos',
      icone: 'documento',
      href: '/documentos',
      novo: { href: '/documentos/novo', rotulo: 'Novo documento' },
      numeros: [
        { rotulo: 'Publicados', valor: documentos.publicados, href: '/documentos?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: documentos.rascunhos, href: '/documentos?situacao=rascunho' },
      ],
    },
    {
      id: 'transparencia',
      titulo: 'Transparência',
      icone: 'grafico',
      href: '/transparencia',
      novo: { href: '/transparencia/novo', rotulo: 'Novo item de transparência' },
      numeros: [
        { rotulo: 'Publicados', valor: transparencia.publicados, href: '/transparencia?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: transparencia.rascunhos, href: '/transparencia?situacao=rascunho' },
      ],
    },
    {
      id: 'vereadores',
      titulo: 'Vereadores, Mesa e comissões',
      icone: 'pessoas',
      href: '/vereadores',
      novo: { href: '/vereadores/novo', rotulo: 'Novo vereador' },
      larga: true,
      numeros: [
        { rotulo: 'Vereadores em exercício', valor: vereadores.emExercicio, href: '/vereadores' },
        { rotulo: 'Na Mesa Diretora', valor: vereadores.naMesa, href: '/mesa-diretora' },
        { rotulo: 'Comissões ativas', valor: vereadores.comissoes, href: '/comissoes' },
      ],
    },
  ];

  const nome = primeiroNome(sessao.user.name);
  const pendencias = prazos.reduce(
    (total, secao) => total + secao.numeros.filter((numero) => numero.alerta === 'vermelho').reduce((soma, n) => soma + n.valor, 0),
    0,
  );

  return (
    <>
      <div>
        <p className="text-sm font-medium text-tinta-fraca">{marca?.nomeOficial ?? 'Painel'}</p>
        <h1 className="titulo-da-pagina mt-1">{nome ? `Olá, ${nome}` : 'Olá'}</h1>
        <p className="mt-1.5 text-tinta-suave">Você entrou como {rotuloDoPapel(papel)} deste órgão.</p>
      </div>

      {/* Atalhos: o que mais se cadastra, a um clique de qualquer seção. */}
      <section aria-labelledby="titulo-atalhos" className="mt-8">
        <h2 id="titulo-atalhos" className="text-sm font-semibold text-tinta-suave">
          Atalhos
        </h2>
        <ul className="mt-2.5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {conteudo.flatMap((secao) =>
            secao.novo ? (
              <li key={secao.novo.href}>
                <Link
                  href={secao.novo.href}
                  className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario} h-full w-full justify-start pl-3 text-left sm:w-auto`}
                >
                  <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-md bg-marca-suave text-marca">
                    <Icone nome="mais" className="size-3.5" />
                  </span>
                  {secao.novo.rotulo}
                </Link>
              </li>
            ) : (
              []
            ),
          )}
        </ul>
      </section>

      {prazos.length ? (
        <section aria-labelledby="titulo-prazos" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="titulo-prazos" className="text-lg font-semibold text-tinta">
              Prazos de atendimento
            </h2>
            <p className={`text-sm ${pendencias > 0 ? 'font-semibold text-red-700' : 'text-tinta-fraca'}`}>
              {pendencias > 0
                ? `${pendencias} ${pendencias === 1 ? 'atendimento com prazo vencido' : 'atendimentos com prazo vencido'}`
                : 'Nenhum prazo vencido'}
            </p>
          </div>
          <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {prazos.map((secao) => (
              <SecaoDePrazo key={secao.id} secao={secao} />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="titulo-conteudo" className="mt-10">
        <h2 id="titulo-conteudo" className="text-lg font-semibold text-tinta">
          Conteúdo do portal
        </h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {conteudo.map((secao) => (
            <SecaoDoConteudo key={secao.id} secao={secao} />
          ))}
        </div>
      </section>

      {podeEditarDadosDoOrgao(papel) ? (
        <p className="mt-8 flex items-start gap-2 text-sm text-tinta-suave">
          <Icone nome="camara" className="mt-0.5 size-4 text-tinta-fraca" />
          <span>
            Telefone, endereço, horário, redes e encarregado de dados do portal ficam em{' '}
            <Link href="/dados-do-orgao" className={CLASSE_LINK}>
              Dados do órgão
            </Link>
            .
          </span>
        </p>
      ) : null}
    </>
  );
}
