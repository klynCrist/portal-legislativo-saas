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
    <div className="space-y-3">
      <input type="hidden" name="arquivoId" value={arquivoId} />
      <input type="hidden" name="arquivoChave" value={arquivoChave} />
      <input type="hidden" name="arquivoNome" value={arquivoNome} />
      {arquivoId && arquivoChave ? (
        <div className="space-y-2 text-sm">
          <p className="text-gray-700">
            PDF atual:{' '}
            <a href={`/api/arquivos/${arquivoChave}`} target="_blank" rel="noopener" className={CLASSE_LINK}>
              {arquivoNome || 'abrir o arquivo'}
              <span className="sr-only"> (abre em outra aba)</span>
            </a>
            . Para trocar, envie outro abaixo.
          </p>
          <label className="flex items-center gap-2">
            <input key={arquivoId} type="checkbox" name="removerArquivo" className="h-4 w-4 accent-blue-800" />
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
