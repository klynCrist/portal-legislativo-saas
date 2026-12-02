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
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

interface SecaoDoResumo {
  id: string;
  titulo: string;
  icone: NomeDoIcone;
  /** Atalho para cadastrar (a Ouvidoria não tem: quem cria é o cidadão). */
  novo?: { href: string; rotulo: string };
  /** Cada número leva à lista já filtrada. Com `alerta`, o número pede atenção (prazo). */
  numeros: { rotulo: string; valor: number; href: string; alerta?: 'vermelho' | 'ambar' }[];
}

const COR_DO_ALERTA = { vermelho: 'text-red-700', ambar: 'text-amber-700' } as const;

/** Seções com prazo legal correndo: ocupam a linha toda, no alto da página. */
const PRAZO_LEGAL = new Set(['ouvidoria', 'esic', 'lgpd']);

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
  const vitrine = marca ? enderecoNaVitrine(marca.slug) : null;

  const secoes: SecaoDoResumo[] = [
    // Prazo legal correndo: a Ouvidoria vem primeiro para quem atende.
    ...(ouvidoria
      ? [
          {
            id: 'ouvidoria',
            titulo: 'Ouvidoria',
            icone: 'balao' as const,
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
            icone: 'documento' as const,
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
            titulo: 'LGPD: solicitações do titular',
            icone: 'escudo' as const,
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
    {
      id: 'noticias',
      titulo: 'Notícias',
      icone: 'noticia',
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
      novo: { href: '/agenda/novo', rotulo: 'Novo evento' },
      numeros: [
        { rotulo: 'Próximos eventos no portal', valor: agenda.proximos, href: '/agenda?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: agenda.rascunhos, href: '/agenda?periodo=todos&situacao=rascunho' },
      ],
    },
    {
      id: 'documentos',
      titulo: 'Documentos legislativos',
      icone: 'documento',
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
      novo: { href: '/transparencia/novo', rotulo: 'Novo item' },
      numeros: [
        { rotulo: 'Publicados', valor: transparencia.publicados, href: '/transparencia?situacao=publicado' },
        { rotulo: 'Rascunhos', valor: transparencia.rascunhos, href: '/transparencia?situacao=rascunho' },
      ],
    },
    {
      id: 'vereadores',
      titulo: 'Vereadores, Mesa e comissões',
      icone: 'pessoas',
      novo: { href: '/vereadores/novo', rotulo: 'Novo vereador' },
      numeros: [
        { rotulo: 'Vereadores em exercício', valor: vereadores.emExercicio, href: '/vereadores' },
        { rotulo: 'Na Mesa Diretora', valor: vereadores.naMesa, href: '/mesa-diretora' },
        { rotulo: 'Comissões ativas', valor: vereadores.comissoes, href: '/comissoes' },
      ],
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="titulo-da-pagina sm:text-4xl">{marca?.nomeOficial ?? 'Painel'}</h1>
          <p className="mt-2 text-tinta-suave">
            Olá, {sessao.user.name}. Você entrou como {rotuloDoPapel(papel)} deste órgão.
          </p>
        </div>
        {vitrine ? (
          <a href={vitrine} className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}>
            Ver o portal
            <Icone nome="externo" className="size-4" />
          </a>
        ) : null}
      </div>

      {/* Seções lado a lado enquanto couberem; as de prazo legal (Ouvidoria, e-SIC e LGPD) ocupam a linha toda. */}
      <div className="mt-10 flex flex-wrap gap-6">
        {secoes.map((secao) => (
          <section
            key={secao.id}
            aria-labelledby={`titulo-${secao.id}`}
            className={`cartao min-w-0 grow p-5 sm:p-6 ${PRAZO_LEGAL.has(secao.id) ? 'basis-full' : 'basis-[26rem]'}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id={`titulo-${secao.id}`} className="flex items-center gap-3 text-lg font-semibold text-tinta">
                <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-xl bg-marca-suave text-marca">
                  <Icone nome={secao.icone} className="size-5" />
                </span>
                {secao.titulo}
              </h2>
              {secao.novo ? (
                <Link href={secao.novo.href} className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario} min-h-9 py-1.5`}>
                  <Icone nome="mais" className="size-4" />
                  {secao.novo.rotulo}
                </Link>
              ) : null}
            </div>
            <ul className="mt-5 flex flex-wrap gap-3">
              {secao.numeros.map((numero) => (
                <li key={numero.href} className="flex min-w-0 grow basis-32">
                  <Link
                    href={numero.href}
                    className="movel group flex w-full flex-col justify-between gap-2 rounded-xl border border-linha bg-papel p-4 transition-[transform,background-color,border-color,box-shadow] duration-200 ease-mola hover:-translate-y-0.5 hover:border-linha-media hover:bg-white hover:shadow-cartao focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca active:translate-y-0 active:scale-[0.98]"
                  >
                    <span className={`font-titulo text-4xl leading-none font-semibold tabular-nums ${numero.alerta ? COR_DO_ALERTA[numero.alerta] : 'text-tinta'}`}>
                      {numero.valor}
                    </span>
                    <span className="flex items-end justify-between gap-2 text-sm text-tinta-suave">
                      {numero.rotulo}
                      <Icone nome="seta-direita" className="size-4 shrink-0 text-tinta-fraca transition-transform duration-200 group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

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
