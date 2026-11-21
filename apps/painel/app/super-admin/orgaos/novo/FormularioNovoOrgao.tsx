'use client';

import { useActionState } from 'react';
import { Aviso, Botao, Campo, Selecao } from '@/components/ui';
import { UFS } from '@/lib/validacao';
import type { EstadoFormulario } from '@/lib/formulario';
import { criarOrgao } from '../../acoes';

const OPCOES_UF = [{ valor: '', rotulo: 'Escolha' }, ...UFS.map((uf) => ({ valor: uf, rotulo: uf }))];

export function FormularioNovoOrgao({ dominioVitrines }: { dominioVitrines: string }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(criarOrgao, {});
  const erros = estado.erros ?? {};
  const valores = estado.valores ?? {};

  return (
    <form action={acao} className="mt-6 max-w-xl space-y-4 rounded-md border border-gray-300 bg-white p-6">
      {estado.mensagem ? <Aviso tipo="erro">{estado.mensagem}</Aviso> : null}
      <Campo
        rotulo="Nome oficial"
        name="nome"
        required
        defaultValue={valores.nome}
        erro={erros.nome}
        ajuda="Ex.: Câmara Municipal de Cuiabá"
      />
      <Campo
        rotulo="Endereço padrão (slug)"
        name="slug"
        required
        defaultValue={valores.slug}
        erro={erros.slug}
        ajuda={`A vitrine responde em {slug}.${dominioVitrines}. Depois de criado, só a equipe WWS muda.`}
      />
      <Campo rotulo="CNPJ" name="cnpj" required defaultValue={valores.cnpj} erro={erros.cnpj} />
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        {/* A `key` remonta o select: o React 19 não reaplica o defaultValue de um <select> ao reiniciar o formulário. */}
        <Selecao
          key={valores.uf ?? ''}
          rotulo="UF"
          name="uf"
          opcoes={OPCOES_UF}
          required
          defaultValue={valores.uf}
          erro={erros.uf}
        />
        <Campo rotulo="Município" name="municipio" required defaultValue={valores.municipio} erro={erros.municipio} />
      </div>
      <Campo
        rotulo="E-mail do primeiro administrador"
        name="emailAdmin"
        type="email"
        required
        defaultValue={valores.emailAdmin}
        erro={erros.emailAdmin}
        ajuda="A pessoa recebe um link de convite para criar a senha."
      />
      <Botao pendente={pendente}>{pendente ? 'Implantando…' : 'Implantar órgão'}</Botao>
    </form>
  );
}
