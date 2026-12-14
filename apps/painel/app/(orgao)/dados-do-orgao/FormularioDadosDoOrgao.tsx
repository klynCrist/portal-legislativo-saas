'use client';

import { useActionState } from 'react';
import { EditorDeTextoRico } from '@/components/EditorDeTextoRico';
import { Aviso, Botao, Campo } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { salvarDadosDoOrgao } from './acoes';

interface FormularioDadosDoOrgaoProps {
  /** Valores salvos, por nome de campo (as redes por `facebook`, `instagram`...). */
  dados: Record<string, string>;
  /** Campo, rótulo e exemplo de cada rede, na ordem da vitrine (vêm da página). */
  redes: readonly { campo: string; rotulo: string; exemplo: string }[];
}

const GRUPO = 'space-y-4 rounded-lg border border-linha p-4';
const LEGENDA = 'px-1 text-sm font-medium text-tinta';

export function FormularioDadosDoOrgao({ dados, redes }: FormularioDadosDoOrgaoProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarDadosDoOrgao, {});
  // Depois de um erro, vale o que voltou da Server Action; senão, o que está salvo.
  const valor = (campo: string) => (estado.valores ? (estado.valores[campo] ?? '') : (dados[campo] ?? ''));
  const erros = estado.erros ?? {};

  return (
    <form action={acao} className="mt-6 space-y-6 cartao p-5 sm:p-6">
      {estado.erros ? <Aviso tipo="erro">{erros.geral ?? 'Não foi possível salvar. Confira os campos marcados.'}</Aviso> : null}
      {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}
      <p className="text-sm text-tinta-suave">Campo em branco some do portal. Todos são opcionais.</p>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Contato</legend>
        <div className="flex flex-wrap gap-6">
          <div className="min-w-0 grow basis-64">
            <Campo type="email" rotulo="E-mail" name="email" defaultValue={valor('email')} erro={erros.email} maxLength={120} />
          </div>
          <div className="min-w-0 grow basis-48">
            <Campo
              type="tel"
              rotulo="Telefone"
              name="telefone"
              defaultValue={valor('telefone')}
              erro={erros.telefone}
              maxLength={40}
              placeholder="(65) 3000-0001"
              ajuda="Com DDD. No celular, o portal liga direto."
            />
          </div>
        </div>
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Atendimento</legend>
        <Campo
          rotulo="Endereço"
          name="endereco"
          defaultValue={valor('endereco')}
          erro={erros.endereco}
          maxLength={300}
          placeholder="Rua das Flores, 100, Centro, Cidade/UF"
        />
        <Campo
          rotulo="Horário de atendimento"
          name="horarioAtendimento"
          defaultValue={valor('horarioAtendimento')}
          erro={erros.horarioAtendimento}
          maxLength={200}
          placeholder="Segunda a sexta, das 8h às 14h"
        />
        <Campo
          rotulo="Sessões ordinárias"
          name="sessoesOrdinarias"
          defaultValue={valor('sessoesOrdinarias')}
          erro={erros.sessoesOrdinarias}
          maxLength={200}
          placeholder="Terças-feiras, às 9h"
          ajuda="Aparece também na agenda do portal."
        />
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Redes oficiais</legend>
        <p className="text-sm text-tinta-suave">Endereço completo da página da Câmara em cada rede, começando com https://.</p>
        {redes.map((rede) => (
          <Campo
            key={rede.campo}
            type="url"
            rotulo={rede.rotulo}
            name={rede.campo}
            defaultValue={valor(rede.campo)}
            erro={erros[rede.campo]}
            maxLength={300}
            placeholder={rede.exemplo}
          />
        ))}
      </fieldset>

      <EditorDeTextoRico
        rotulo="Texto da página “Sobre”"
        name="textoSobre"
        valorInicial={valor('textoSobre')}
        erro={erros.textoSobre}
        ajuda="Apresentação da Câmara, até 10 mil caracteres. O primeiro parágrafo também aparece na página inicial do portal. Os botões acima do texto dão negrito, itálico, subtítulos, listas, citação e link. Ao colar do Word ou de um site, fica só essa formatação."
      />

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Encarregado de dados pessoais (LGPD)</legend>
        <p className="text-sm text-tinta-suave">
          A pessoa indicada pela Câmara para atender os titulares de dados (LGPD, art. 41). Aparece na página de
          privacidade do portal.
        </p>
        <div className="flex flex-wrap gap-6">
          <div className="min-w-0 grow basis-64">
            <Campo
              rotulo="Nome"
              name="encarregadoNome"
              defaultValue={valor('encarregadoNome')}
              erro={erros.encarregadoNome}
              maxLength={120}
            />
          </div>
          <div className="min-w-0 grow basis-64">
            <Campo
              type="email"
              rotulo="E-mail do encarregado"
              name="encarregadoEmail"
              defaultValue={valor('encarregadoEmail')}
              erro={erros.encarregadoEmail}
              maxLength={120}
            />
          </div>
        </div>
      </fieldset>

      <Botao pendente={pendente}>Salvar dados</Botao>
    </form>
  );
}
