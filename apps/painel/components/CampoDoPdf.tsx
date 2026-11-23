import { Icone } from '@portal/ui';
import { CLASSE_LINK, Campo } from './ui';

interface CampoDoPdfProps {
  /** PDF atual: o salvo ou o que a Server Action devolveu depois de um erro. */
  arquivoId: string;
  arquivoChave: string;
  arquivoNome: string;
  erro?: string;
  /** Ex.: "Enviar o texto integral (PDF)". */
  rotulo: string;
  ajuda: string;
}

/**
 * PDF de um formulário: o atual (com prévia e "remover") e o campo de envio. Os
 * campos ocultos mantêm o PDF já enviado quando o resto do formulário volta com erro.
 */
export function CampoDoPdf({ arquivoId, arquivoChave, arquivoNome, erro, rotulo, ajuda }: CampoDoPdfProps) {
  return (
    <div className="space-y-4">
      <input type="hidden" name="arquivoId" value={arquivoId} />
      <input type="hidden" name="arquivoChave" value={arquivoChave} />
      <input type="hidden" name="arquivoNome" value={arquivoNome} />
      {arquivoId && arquivoChave ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-linha bg-papel p-3.5 text-sm">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white text-red-700 ring-1 ring-linha ring-inset">
            <Icone nome="documento" className="size-5" />
          </span>
          <p className="min-w-0 grow text-tinta-suave">
            PDF atual:{' '}
            <a href={`/api/arquivos/${arquivoChave}`} target="_blank" rel="noopener" className={`font-semibold break-all ${CLASSE_LINK}`}>
              {arquivoNome || 'abrir o arquivo'}
              <span className="sr-only"> (abre em outra aba)</span>
            </a>
            . Para trocar, envie outro abaixo.
          </p>
          <label className="flex cursor-pointer items-center gap-2 font-medium text-tinta">
            <input key={arquivoId} type="checkbox" name="removerArquivo" className="size-4 accent-red-700" />
            Remover o PDF
          </label>
        </div>
      ) : null}
      <Campo
        type="file"
        rotulo={arquivoId ? 'Trocar o PDF' : rotulo}
        name="arquivo"
        accept="application/pdf"
        erro={erro}
        ajuda={ajuda}
      />
    </div>
  );
}
