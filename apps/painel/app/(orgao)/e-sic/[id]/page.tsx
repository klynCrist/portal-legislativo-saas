import {
  CANAL_DO_ESIC,
  DECISAO_DO_PEDIDO,
  DECISAO_DO_RECURSO,
  formatarProtocolo,
  obterPedido,
  PRORROGACAO_DO_ESIC_DIAS,
  SITUACAO_DO_PEDIDO,
  SITUACOES_DO_PEDIDO_EM_ABERTO,
} from '@portal/db';
import { diaNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormularioDeAtendimento } from '@/components/FormularioDeAtendimento';
import { FormularioDeResposta } from '@/components/FormularioDeResposta';
import { Aviso, CLASSE_LINK, Etiqueta } from '@/components/ui';
import { DECISOES_DO_PEDIDO, DECISOES_DO_RECURSO, tomDoPedido } from '@/lib/esic';
import { dataHora, textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao, podeAtenderEsic } from '@/lib/orgao';
import { situacaoDoPrazo } from '@/lib/ouvidoria';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { decidirRecursoNoPainel, iniciarAnaliseNoPainel, prorrogarNoPainel, responderNoPainel } from '../acoes';

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// A mesma checagem da página: para quem não pode, nem o título aparece (404).
export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderEsic(papel)) return {};
  const pedido = await obterPedido(orgaoId, (await params).id);
  return pedido ? { title: `Pedido ${formatarProtocolo(pedido.ano, pedido.numero, CANAL_DO_ESIC)}` } : {};
}

const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

const AVISOS: Record<string, string> = {
  'em-analise': 'Análise iniciada. Você ficou como responsável.',
  prorrogado: 'Prazo prorrogado. O cidadão recebe um aviso por e-mail e vê a nova data e a justificativa na consulta.',
  respondido: 'Resposta registrada. O cidadão recebe um aviso por e-mail, lê a resposta na consulta e pode recorrer em 10 dias.',
  'recurso-decidido': 'Decisão do recurso registrada. O cidadão recebe um aviso por e-mail e lê a decisão na consulta.',
};

function Paragrafos({ texto }: { texto: string }) {
  return (
    <div className="mt-2 space-y-3 whitespace-pre-line text-tinta-suave">
      {texto.split(/\n\s*\n/).map((paragrafo, indice) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: parágrafos de um texto que não muda nesta página.
        <p key={indice}>{paragrafo.trim()}</p>
      ))}
    </div>
  );
}

function Anexo({ arquivo }: { arquivo: { chave: string; nome: string } | null }) {
  if (!arquivo) return null;
  return (
    <p className="mt-3 text-sm">
      PDF anexado:{' '}
      <a href={`/api/arquivos/${arquivo.chave}`} target="_blank" rel="noopener" className={CLASSE_LINK}>
        {arquivo.nome}
        <span className="sr-only"> (abre em outra aba)</span>
      </a>
    </p>
  );
}

export default async function AtendimentoDoPedido({ params, searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderEsic(papel)) notFound();
  const p = await obterPedido(orgaoId, (await params).id);
  if (!p) notFound();

  const marca = await obterMarcaDoOrgao(orgaoId);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const hoje = diaNoFuso(new Date(), fuso);
  const aberto = SITUACOES_DO_PEDIDO_EM_ABERTO.includes(p.situacao);
  const prazo = situacaoDoPrazo(p.prazo, hoje);
  const feito = textoDoParametro((await searchParams).feito);
  const protocolo = formatarProtocolo(p.ano, p.numero, CANAL_DO_ESIC);
  const recursoPendente = p.recurso && !p.recurso.respondidoEm ? p.recurso : null;

  return (
    <>
      <Link href="/e-sic" className="voltar">
        e-SIC
      </Link>
      <h1 className="titulo-da-pagina mt-3 font-mono">{protocolo}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-tinta-suave">
        <Etiqueta tom={tomDoPedido(p.situacao)}>{SITUACAO_DO_PEDIDO[p.situacao]}</Etiqueta>
        {p.decisao ? <span>{DECISAO_DO_PEDIDO[p.decisao].rotulo}</span> : null}
        {recursoPendente ? <Etiqueta tom="ambar">Recurso a decidir</Etiqueta> : null}
        {p.recurso?.decisao ? <span>{DECISAO_DO_RECURSO[p.recurso.decisao].rotulo}</span> : null}
        {p.responsavelNome ? <span>Responsável: {p.responsavelNome}</span> : null}
      </p>

      {feito && AVISOS[feito] ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">{AVISOS[feito]}</Aviso>
        </div>
      ) : null}

      {aberto ? (
        <section aria-labelledby="titulo-prazo" className="mt-6 cartao p-5 sm:p-6">
          <h2 id="titulo-prazo" className="text-lg font-semibold">
            Prazo
          </h2>
          <p className="mt-2 flex flex-wrap items-center gap-3">
            <span>
              Responder até <strong>{DATA.format(p.prazo)}</strong>
            </span>
            <Etiqueta tom={prazo.tom}>{prazo.texto}</Etiqueta>
          </p>
          {p.prorrogadoEm && p.justificativaProrrogacao ? (
            <div className="mt-3 text-sm text-tinta-suave">
              <p>Prorrogado em {dataHora(p.prorrogadoEm, fuso)}. Justificativa (aparece para o cidadão):</p>
              <Paragrafos texto={p.justificativaProrrogacao} />
            </div>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="titulo-pedido" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-pedido" className="text-lg font-semibold">
          Pedido
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">Recebido em {dataHora(p.recebidoEm, fuso)} pelo portal.</p>
        <Paragrafos texto={p.pedido} />
        <h3 className="mt-6 font-semibold">Quem pediu</h3>
        <dl className="mt-1 space-y-1 text-tinta-suave">
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-medium">Nome:</dt>
            <dd>{p.nome}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-medium">E-mail:</dt>
            <dd>
              <a href={`mailto:${p.email}`} className={CLASSE_LINK}>
                {p.email}
              </a>
            </dd>
          </div>
          {p.telefone ? (
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Telefone:</dt>
              <dd>{p.telefone}</dd>
            </div>
          ) : null}
        </dl>
        <p className="mt-3 text-sm text-tinta-suave">
          Dado pessoal (Lei 12.527, art. 31): use só para atender o pedido. O motivo do pedido não pode ser exigido.
        </p>
      </section>

      {aberto ? (
        <>
          {p.situacao === 'RECEBIDO' ? (
            <section aria-labelledby="titulo-analise" className="mt-6 cartao p-5 sm:p-6">
              <h2 id="titulo-analise" className="text-lg font-semibold">
                Iniciar a análise
              </h2>
              <p className="mt-1 text-sm text-tinta-suave">Mostra ao cidadão que o pedido está em análise e põe você como responsável.</p>
              <div className="mt-4">
                <FormularioDeAtendimento acao={iniciarAnaliseNoPainel} id={p.id} botao="Iniciar análise" variante="secundario" />
              </div>
            </section>
          ) : null}

          <section aria-labelledby="titulo-responder" className="mt-6 cartao p-5 sm:p-6">
            <h2 id="titulo-responder" className="text-lg font-semibold">
              Responder
            </h2>
            <div className="mt-4">
              <FormularioDeResposta
                acao={responderNoPainel}
                id={p.id}
                decisoes={DECISOES_DO_PEDIDO}
                legenda="Resposta ao pedido"
                rotuloDoTexto="Texto da resposta"
                ajudaDoTexto="O cidadão lê na consulta pelo protocolo. Na negativa, diga as razões de fato e de direito e a quem recorrer (Lei 12.527, art. 11, § 4º). A resposta não pode ser alterada depois."
                botao="Enviar resposta"
              />
            </div>
          </section>

          {p.prorrogadoEm ? null : (
            <section aria-labelledby="titulo-prorrogar" className="mt-6 cartao p-5 sm:p-6">
              <h2 id="titulo-prorrogar" className="text-lg font-semibold">
                Prorrogar o prazo
              </h2>
              <div className="mt-4">
                <FormularioDeAtendimento
                  acao={prorrogarNoPainel}
                  id={p.id}
                  campo={{
                    name: 'justificativa',
                    rotulo: 'Justificativa',
                    ajuda: `Mais ${PRORROGACAO_DO_ESIC_DIAS} dias, uma vez só (Lei 12.527, art. 11, § 2º). O cidadão lê a justificativa na consulta.`,
                    linhas: 3,
                    maximo: 2000,
                  }}
                  botao={`Prorrogar por mais ${PRORROGACAO_DO_ESIC_DIAS} dias`}
                  variante="secundario"
                />
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          <section aria-labelledby="titulo-resposta" className="mt-6 cartao p-5 sm:p-6">
            <h2 id="titulo-resposta" className="text-lg font-semibold">
              Resposta: {p.decisao ? DECISAO_DO_PEDIDO[p.decisao].rotulo : ''}
            </h2>
            {p.respondidoEm ? (
              <p className="mt-1 text-sm text-tinta-suave">
                Em {dataHora(p.respondidoEm, fuso)}
                {p.responsavelNome ? `, por ${p.responsavelNome}` : ''}.
              </p>
            ) : null}
            {p.resposta ? <Paragrafos texto={p.resposta} /> : null}
            <Anexo arquivo={p.arquivo} />
          </section>

          {p.recurso ? (
            <section aria-labelledby="titulo-recurso" className="mt-6 cartao p-5 sm:p-6">
              <h2 id="titulo-recurso" className="text-lg font-semibold">
                Recurso
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-tinta-suave">
                <span>
                  Recebido em {dataHora(p.recurso.recebidoEm, fuso)}. Decidir até <strong>{DATA.format(p.recurso.prazo)}</strong>.
                </span>
                {recursoPendente ? (
                  <Etiqueta tom={situacaoDoPrazo(p.recurso.prazo, hoje).tom}>{situacaoDoPrazo(p.recurso.prazo, hoje).texto}</Etiqueta>
                ) : null}
              </p>
              <h3 className="mt-4 font-semibold">Razões do cidadão</h3>
              <Paragrafos texto={p.recurso.razoes} />

              {recursoPendente ? (
                <div className="mt-6 border-t border-linha pt-6">
                  <h3 className="font-semibold">Decisão da autoridade superior</h3>
                  <p className="mt-1 text-sm text-tinta-suave">O recurso cabe à autoridade hierarquicamente superior a quem respondeu (Lei 12.527, art. 15).</p>
                  <div className="mt-4">
                    <FormularioDeResposta
                      acao={decidirRecursoNoPainel}
                      id={p.id}
                      decisoes={DECISOES_DO_RECURSO}
                      legenda="Decisão"
                      rotuloDoTexto="Texto da decisão"
                      ajudaDoTexto="O cidadão lê na consulta pelo protocolo. Se o recurso for aceito, entregue a informação aqui ou no PDF."
                      botao="Registrar a decisão"
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-6 border-t border-linha pt-6">
                  <h3 className="font-semibold">Decisão: {p.recurso.decisao ? DECISAO_DO_RECURSO[p.recurso.decisao].rotulo : ''}</h3>
                  {p.recurso.respondidoEm ? (
                    <p className="mt-1 text-sm text-tinta-suave">
                      Em {dataHora(p.recurso.respondidoEm, fuso)}
                      {p.recurso.responsavelNome ? `, por ${p.recurso.responsavelNome}` : ''}.
                    </p>
                  ) : null}
                  {p.recurso.resposta ? <Paragrafos texto={p.recurso.resposta} /> : null}
                  <Anexo arquivo={p.recurso.arquivo} />
                </div>
              )}
            </section>
          ) : p.limiteDoRecurso ? (
            <p className="mt-6 text-sm text-tinta-suave">
              {hoje <= p.limiteDoRecurso
                ? `Sem recurso. O cidadão pode recorrer até ${DATA.format(p.limiteDoRecurso)}.`
                : `Sem recurso. O prazo para recorrer terminou em ${DATA.format(p.limiteDoRecurso)}.`}
            </p>
          ) : null}
        </>
      )}
    </>
  );
}
