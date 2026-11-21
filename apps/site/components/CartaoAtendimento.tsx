import type { OrgaoDaVitrine } from '@/lib/orgao';
import { digitosDoTelefone } from '@/lib/texto';

/** Horário, endereço, sessões e contatos do órgão. Some se nada estiver cadastrado. */
export function CartaoAtendimento({ orgao }: { orgao: OrgaoDaVitrine }) {
  const itens = [
    { rotulo: 'Horário', valor: orgao.horarioAtendimento },
    { rotulo: 'Endereço', valor: orgao.endereco },
    { rotulo: 'Sessões ordinárias', valor: orgao.sessoesOrdinarias },
  ].filter((item) => item.valor);
  if (itens.length === 0 && !orgao.telefone && !orgao.email) return null;

  return (
    <section aria-labelledby="titulo-atendimento" className="rounded-lg border border-gray-300 p-6">
      <h2 id="titulo-atendimento" className="text-xl font-semibold">
        Atendimento
      </h2>
      <dl className="mt-3 space-y-3 text-sm">
        {itens.map((item) => (
          <div key={item.rotulo}>
            <dt className="font-medium text-gray-900">{item.rotulo}</dt>
            <dd className="text-gray-800">{item.valor}</dd>
          </div>
        ))}
        {orgao.telefone ? (
          <div>
            <dt className="font-medium text-gray-900">Telefone</dt>
            <dd>
              <a href={`tel:+55${digitosDoTelefone(orgao.telefone)}`} className="text-primaria-forte underline">
                {orgao.telefone}
              </a>
            </dd>
          </div>
        ) : null}
        {orgao.email ? (
          <div>
            <dt className="font-medium text-gray-900">E-mail</dt>
            <dd>
              <a href={`mailto:${orgao.email}`} className="break-all text-primaria-forte underline">
                {orgao.email}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
