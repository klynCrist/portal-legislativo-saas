'use client';

import '@puckeditor/core/no-external.css';
import type { DadosDaPagina, ProblemaDaPagina, TipoDePagina } from '@portal/blocos';
import { type Data, type Overrides, Puck } from '@puckeditor/core';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorDeTextoRico } from '@/components/EditorDeTextoRico';
import { CampoDaImagem } from '@/lib/construtor/CampoDaImagem';
import { type ConfigDoConstrutor, criarConfigDoConstrutor, DICIONARIO_DO_CONSTRUTOR, LARGURAS_DA_PREVIA } from '@/lib/construtor/config';
import { assinaturaDoRascunho, paraRascunho } from '@/lib/construtor/dados';
import { type ConflitoNoConstrutor, descartarRascunho, publicar, restaurarVersao, salvarRascunho } from './acoes';
import { type Construtor as ApiDoConstrutor, ContextoDoConstrutor, type SituacaoDoRascunho, type VersaoNaTela } from './contexto';
import { BarraDoBloco, CabecalhoDoConstrutor, ListaDosBlocos, ListaParaIncluir, MolduraDaPrevia } from './PartesDoConstrutor';

/**
 * Uma configuração para cada tipo de página, criadas uma vez só com o campo de imagem de
 * verdade (com envio e biblioteca). A da página própria tem o título e não tem a abertura.
 */
const CONFIGS: Record<TipoDePagina, ConfigDoConstrutor> = {
  inicial: criarConfigDoConstrutor(CampoDaImagem, EditorDeTextoRico, 'inicial'),
  propria: criarConfigDoConstrutor(CampoDaImagem, EditorDeTextoRico, 'propria'),
};

/** Pausa na edição antes de salvar o rascunho. */
const ESPERA_PARA_SALVAR = 1200;

/** Recado de uma ação que recarrega o construtor (publicar, descartar, restaurar), para o próximo mostrar. */
const CHAVE_DO_AVISO = 'construtor-aviso';

interface ConstrutorProps {
  /** Endereço da página ("inicio" é a inicial). */
  slug: string;
  tipoDaPagina: TipoDePagina;
  tituloDaPagina: string;
  noAr: boolean;
  dadosIniciais: DadosDaPagina;
  rascunho: { em: string; por: string | null } | null;
  publicadaEm: string | null;
  podePublicar: boolean;
  enderecoDaPrevia: string | null;
  enderecoDaVitrine: string | null;
  nomeDoOrgao: string;
  fuso: string;
  versoes: VersaoNaTela[];
}

/**
 * O construtor (Puck) com as partes da casa: a prévia é a vitrine numa moldura, a lista de
 * blocos para incluir, a barra do bloco escolhido e o cabeçalho com rascunho, versões e
 * publicação. O rascunho é salvo sozinho, sem passar por cima do de outra pessoa.
 */
export function Construtor(props: ConstrutorProps) {
  const router = useRouter();
  const { slug } = props;
  const situacaoInicial: SituacaoDoRascunho = props.rascunho
    ? { tipo: 'salvo', em: props.rascunho.em, por: props.rascunho.por }
    : { tipo: 'sem-alteracoes' };
  const [situacao, setSituacao] = useState<SituacaoDoRascunho>(situacaoInicial);
  /** O que o cabeçalho diz do que já está salvo: volta quando a pessoa desfaz a alteração. */
  const situacaoSalva = useRef<SituacaoDoRascunho>(situacaoInicial);
  const [temRascunho, setTemRascunho] = useState(props.rascunho !== null);
  const [publicando, setPublicando] = useState(false);
  const [problemas, setProblemas] = useState<ProblemaDaPagina[]>([]);
  const [conflito, setConflito] = useState<ConflitoNoConstrutor | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const dadosAtuais = useRef<unknown>(props.dadosIniciais);
  const assinaturaSalva = useRef(assinaturaDoRascunho(props.dadosIniciais));
  const esperado = useRef<string | null>(props.rascunho?.em ?? null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gravacao = useRef<Promise<boolean> | null>(null);
  /** Depois de um conflito, nada é salvo sozinho até a pessoa decidir. */
  const travado = useRef(false);

  // O recado deixado antes de recarregar (publicada, descartado, restaurada).
  useEffect(() => {
    try {
      const recado = sessionStorage.getItem(CHAVE_DO_AVISO);
      if (recado) {
        sessionStorage.removeItem(CHAVE_DO_AVISO);
        setAviso(recado);
      }
    } catch {
      // Sem sessionStorage, fica sem o recado.
    }
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const espera = window.setTimeout(() => setAviso(null), 6000);
    return () => window.clearTimeout(espera);
  }, [aviso]);

  const deixarRecado = useCallback((recado: string) => {
    try {
      sessionStorage.setItem(CHAVE_DO_AVISO, recado);
    } catch {
      setAviso(recado);
    }
  }, []);

  const salvarAgora = useCallback(async (porCimaDe?: string | null): Promise<boolean> => {
    if (espera.current) {
      clearTimeout(espera.current);
      espera.current = null;
    }
    // Uma gravação por vez: a próxima usa o instante que a anterior devolveu.
    if (gravacao.current) await gravacao.current;
    const sobrescrever = porCimaDe !== undefined;
    const dados = paraRascunho(dadosAtuais.current);
    const assinatura = JSON.stringify(dados);
    if (!sobrescrever && (assinatura === assinaturaSalva.current || travado.current)) return assinatura === assinaturaSalva.current;

    setSituacao({ tipo: 'salvando' });
    const promessa = (async () => {
      try {
        const resposta = await salvarRascunho(slug, dados, sobrescrever ? porCimaDe : esperado.current);
        if (resposta.ok) {
          esperado.current = resposta.rascunhoEm;
          assinaturaSalva.current = assinatura;
          travado.current = false;
          setConflito(null);
          setTemRascunho(true);
          situacaoSalva.current = { tipo: 'salvo', em: resposta.rascunhoEm, por: null };
          setSituacao(situacaoSalva.current);
          return true;
        }
        if (resposta.erro === 'conflito') {
          travado.current = true;
          setConflito(resposta);
          setSituacao({ tipo: 'erro', mensagem: 'Suas últimas alterações não foram salvas.' });
          return false;
        }
        setSituacao({
          tipo: 'erro',
          mensagem: resposta.erro === 'grande-demais' ? 'A página ficou grande demais para salvar.' : 'Não foi possível salvar o rascunho.',
        });
        return false;
      } catch {
        setSituacao({ tipo: 'erro', mensagem: 'Sem conexão: o rascunho não foi salvo. Tentamos de novo na próxima alteração.' });
        return false;
      } finally {
        gravacao.current = null;
      }
    })();
    gravacao.current = promessa;
    const salvo = await promessa;
    // Mudou de novo enquanto salvava: salva mais uma vez depois da pausa.
    if (salvo && assinaturaDoRascunho(dadosAtuais.current) !== assinaturaSalva.current) {
      setSituacao({ tipo: 'alterado' });
      espera.current = setTimeout(() => void salvarAgora(), ESPERA_PARA_SALVAR);
    }
    return salvo;
  }, [slug]);

  const aoMudar = useCallback(
    (dados: Data) => {
      dadosAtuais.current = dados;
      if (assinaturaDoRascunho(dados) === assinaturaSalva.current) {
        // Voltou ao que já está salvo (ex.: desceu e subiu o bloco): nada a gravar.
        if (espera.current) {
          clearTimeout(espera.current);
          espera.current = null;
        }
        if (!travado.current && !gravacao.current) setSituacao(situacaoSalva.current);
        return;
      }
      setSituacao({ tipo: 'alterado' });
      if (travado.current) return;
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(() => void salvarAgora(), ESPERA_PARA_SALVAR);
    },
    [salvarAgora],
  );

  // Fechar a aba com alteração por salvar: o navegador pergunta antes.
  useEffect(() => {
    function antesDeSair(evento: BeforeUnloadEvent) {
      if (assinaturaDoRascunho(dadosAtuais.current) !== assinaturaSalva.current) evento.preventDefault();
    }
    window.addEventListener('beforeunload', antesDeSair);
    return () => window.removeEventListener('beforeunload', antesDeSair);
  }, []);

  const publicarAgora = useCallback(async () => {
    setProblemas([]);
    setPublicando(true);
    try {
      if (!(await salvarAgora())) return;
      const resposta = await publicar(slug, paraRascunho(dadosAtuais.current), esperado.current);
      if (resposta.ok) {
        // A página recarrega o construtor com a versão publicada; o recado vai junto.
        deixarRecado('Página publicada: a vitrine já mostra esta versão.');
        return;
      }
      if (resposta.erro === 'problemas') setProblemas(resposta.problemas);
      else if (resposta.erro === 'conflito') {
        travado.current = true;
        setConflito(resposta);
      } else {
        setSituacao({ tipo: 'erro', mensagem: resposta.erro === 'sem-permissao' ? 'Só responsável e administradores publicam.' : 'Não foi possível publicar.' });
      }
    } catch {
      setSituacao({ tipo: 'erro', mensagem: 'Sem conexão: a página não foi publicada.' });
    } finally {
      setPublicando(false);
    }
  }, [slug, salvarAgora, deixarRecado]);

  const descartarAgora = useCallback(async () => {
    if (espera.current) clearTimeout(espera.current);
    if (gravacao.current) await gravacao.current;
    // Daqui em diante o construtor recarrega com a publicada: nada a salvar.
    assinaturaSalva.current = assinaturaDoRascunho(dadosAtuais.current);
    travado.current = true;
    deixarRecado('Rascunho descartado: o construtor voltou à página publicada.');
    await descartarRascunho(slug);
  }, [slug, deixarRecado]);

  const restaurarAgora = useCallback(
    async (versaoId: string) => {
      if (espera.current) clearTimeout(espera.current);
      if (gravacao.current) await gravacao.current;
      assinaturaSalva.current = assinaturaDoRascunho(dadosAtuais.current);
      travado.current = true;
      deixarRecado('A versão voltou como rascunho. Publique para ela aparecer na vitrine.');
      const { ok } = await restaurarVersao(slug, versaoId);
      if (!ok) {
        travado.current = false;
        setSituacao({ tipo: 'erro', mensagem: 'Essa versão não foi encontrada.' });
      }
    },
    [slug, deixarRecado],
  );

  const resolverConflito = useCallback(
    async (como: 'recarregar' | 'sobrescrever') => {
      if (como === 'sobrescrever') {
        await salvarAgora(conflito?.rascunhoEm ?? null);
        return;
      }
      // Abre o rascunho da outra pessoa: o que está na tela é deixado de lado.
      assinaturaSalva.current = assinaturaDoRascunho(dadosAtuais.current);
      router.refresh();
    },
    [conflito, router, salvarAgora],
  );

  const sairParaOPainel = useCallback(async () => {
    if (!travado.current) await salvarAgora();
    router.push('/paginas');
  }, [router, salvarAgora]);

  const api: ApiDoConstrutor = {
    tipoDaPagina: props.tipoDaPagina,
    tituloDaPagina: props.tituloDaPagina,
    noAr: props.noAr,
    situacao,
    temRascunho,
    publicadaEm: props.publicadaEm,
    podePublicar: props.podePublicar,
    publicando,
    problemas,
    conflito,
    aviso,
    versoes: props.versoes,
    nomeDoOrgao: props.nomeDoOrgao,
    enderecoDaVitrine: props.enderecoDaVitrine,
    enderecoDaPrevia: props.enderecoDaPrevia,
    fuso: props.fuso,
    publicarAgora,
    descartarAgora,
    restaurarAgora,
    resolverConflito,
    sairParaOPainel,
    fecharProblemas: () => setProblemas([]),
  };

  // Criado uma vez só: o Puck refaz a prévia (e recarrega a moldura) quando este objeto muda.
  const substituicoes = useMemo<Partial<Overrides<ConfigDoConstrutor>>>(
    () => ({
      header: () => <CabecalhoDoConstrutor />,
      preview: () => <MolduraDaPrevia />,
      components: () => <ListaParaIncluir />,
      outline: () => <ListaDosBlocos />,
      fields: ({ children, itemSelector }) => <BarraDoBloco itemSelector={itemSelector}>{children}</BarraDoBloco>,
    }),
    [],
  );

  return (
    <ContextoDoConstrutor.Provider value={api}>
      <main id="conteudo" className="h-dvh">
        <Puck
          config={CONFIGS[props.tipoDaPagina]}
          data={props.dadosIniciais}
          onChange={aoMudar}
          overrides={substituicoes}
          dictionary={DICIONARIO_DO_CONSTRUTOR}
          viewports={LARGURAS_DA_PREVIA}
          // Abre na largura de computador (o Puck reduz o zoom se não couber).
          ui={{ viewports: { current: { width: 1280, height: 'auto' }, controlsVisible: true, options: LARGURAS_DA_PREVIA } }}
          // A moldura é nossa (a vitrine): o Puck não espera os estilos de uma moldura dele.
          iframe={{ enabled: true, waitForStyles: false }}
          headerTitle={props.tituloDaPagina}
          height="100dvh"
        />
      </main>
    </ContextoDoConstrutor.Provider>
  );
}
