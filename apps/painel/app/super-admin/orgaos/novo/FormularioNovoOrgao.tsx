'use client';

import { useActionState, useState } from 'react';
import { Aviso, Botao, Campo, Selecao } from '@/components/super-admin/controles';
import type { EstadoFormulario } from '@/lib/formulario';
import { UFS } from '@/lib/validacao';
import { criarOrgao } from '../../acoes';

const OPCOES_UF = [{ valor: '', rotulo: 'Escolha' }, ...UFS.map((uf) => ({ valor: uf, rotulo: uf }))];

const GRUPO = 'space-y-5 border-t border-linha pt-6 first-of-type:border-0 first-of-type:pt-0';
// float + w-full: a legenda fica dentro do bloco, e não sobre a borda (o conteúdo seguinte limpa o float).
const LEGENDA = 'float-left mb-5 w-full text-xs font-bold tracking-[0.08em] text-tinta-fraca uppercase';

export function FormularioNovoOrgao({ dominioVitrines }: { dominioVitrines: string }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(criarOrgao, {});
  const erros = estado.erros ?? {};
  const valores = estado.valores ?? {};
  // Só para a prévia do endereço; o campo continua não controlado (volta com `valores` depois de erro).
  const [slug, setSlug] = useState(valores.slug ?? '');

  return (
    <form action={acao} className="space-y-6 rounded-2xl border border-linha bg-white p-6 shadow-[0_1px_2px_rgb(28_25_23/0.04)] sm:p-8">
      {estado.mensagem ? <Aviso tipo="erro">{estado.mensagem}</Aviso> : null}

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Identificação</legend>
        <Campo
          rotulo="Nome oficial"
          name="nome"
          required
          defaultValue={valores.nome}
          erro={erros.nome}
          ajuda="Ex.: Câmara Municipal de Cuiabá"
          className="clear-left"
        />
        <Campo rotulo="CNPJ" name="cnpj" required defaultValue={valores.cnpj} erro={erros.cnpj} />
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Localização e endereço</legend>
        {/* Lado a lado enquanto couber; com zoom alto, um embaixo do outro. */}
        <div className="clear-left flex flex-wrap gap-4">
          {/* A `key` remonta o select: o React 19 não reaplica o defaultValue de um <select> ao reiniciar o formulário. */}
          <Selecao
            key={valores.uf ?? ''}
            rotulo="UF"
            name="uf"
            opcoes={OPCOES_UF}
            required
            defaultValue={valores.uf}
            erro={erros.uf}
            className="grow basis-32"
          />
          <Campo rotulo="Município" name="municipio" required defaultValue={valores.municipio} erro={erros.municipio} className="grow-[3] basis-56" />
        </div>
        <Campo
          rotulo="Endereço padrão (slug)"
          name="slug"
          required
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={valores.slug}
          onChange={(evento) => setSlug(evento.target.value)}
          erro={erros.slug}
          ajuda={
            <>
              A vitrine responde em{' '}
              <span className="font-mono font-medium text-tinta">
                {slug.trim().toLowerCase() || '{slug}'}.{dominioVitrines}
              </span>
              . Depois de criado, só a equipe WWS muda.
            </>
          }
        />
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Primeiro administrador</legend>
        <Campo
          rotulo="E-mail do primeiro administrador"
          name="emailAdmin"
          type="email"
          required
          autoComplete="off"
          defaultValue={valores.emailAdmin}
          erro={erros.emailAdmin}
          ajuda="A pessoa recebe um link de convite para criar a senha."
          className="clear-left"
        />
      </fieldset>

      <div className="flex flex-wrap items-center gap-3 border-t border-linha pt-6">
        <Botao pendente={pendente}>{pendente ? 'Implantando…' : 'Implantar órgão'}</Botao>
      </div>
    </form>
  );
}
