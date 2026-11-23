import type { OrgaoDaVitrine } from '@/lib/orgao';
import { digitosDoTelefone } from '@/lib/texto';
import { Icone, type NomeDoIcone } from './Icone';

/** Horário, endereço, sessões e contatos do órgão. Some se nada estiver cadastrado. */
export function CartaoAtendimento({ orgao, className = '' }: { orgao: OrgaoDaVitrine; className?: string }) {
  const itens = [
    { rotulo: 'Horário', valor: orgao.horarioAtendimento, icone: 'relogio' },
    { rotulo: 'Endereço', valor: orgao.endereco, icone: 'local' },
    { rotulo: 'Sessões ordinárias', valor: orgao.sessoesOrdinarias, icone: 'calendario' },
  ].filter((item): item is { rotulo: string; valor: string; icone: NomeDoIcone } => Boolean(item.valor));
  if (itens.length === 0 && !orgao.telefone && !orgao.email) return null;

  const rotulo = 'flex items-center gap-2 text-sm font-semibold text-tinta';

  return (
    <section aria-labelledby="titulo-atendimento" className={`cartao p-6 sm:p-7 ${className}`}>
      <h2 id="titulo-atendimento" className="font-serif text-xl font-semibold text-tinta">
        Atendimento
      </h2>
      <dl className="mt-5 space-y-4">
        {itens.map((item) => (
          <div key={item.rotulo}>
            <dt className={rotulo}>
              <Icone nome={item.icone} className="size-4 text-primaria-forte" />
              {item.rotulo}
            </dt>
            <dd className="mt-0.5 pl-6 text-tinta-suave">{item.valor}</dd>
          </div>
        ))}
        {orgao.telefone ? (
          <div>
            <dt className={rotulo}>
              <Icone nome="telefone" className="size-4 text-primaria-forte" />
              Telefone
            </dt>
            <dd className="mt-0.5 pl-6">
              <a href={`tel:+55${digitosDoTelefone(orgao.telefone)}`} className="link">
                {orgao.telefone}
              </a>
            </dd>
          </div>
        ) : null}
        {orgao.email ? (
          <div>
            <dt className={rotulo}>
              <Icone nome="email" className="size-4 text-primaria-forte" />
              E-mail
            </dt>
            <dd className="mt-0.5 pl-6">
              <a href={`mailto:${orgao.email}`} className="link break-all">
                {orgao.email}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
