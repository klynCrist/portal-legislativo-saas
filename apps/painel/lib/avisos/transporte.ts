/**
 * Como os avisos saem: por SMTP (`SMTP_URL`, qualquer provedor) em produção; no
 * desenvolvimento, sem SMTP, cada e-mail vira um arquivo .eml em `EMAILS_DIR`, para
 * abrir e conferir. Sem nenhum dos dois (ou sem `EMAIL_REMETENTE`), não há envio: a fila
 * espera e o que vencer é descartado.
 */
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer, { type SendMailOptions } from 'nodemailer';

export interface MensagemDeAviso {
  para: string[];
  assunto: string;
  texto: string;
  /** Nome do órgão no remetente; o endereço é o da plataforma (`EMAIL_REMETENTE`). */
  nomeDoRemetente: string;
  /** E-mail público do órgão, para o cidadão responder. */
  responderPara?: string | null;
}

export interface ResultadoDoEnvio {
  aceitos: number;
  recusados: number;
}

export interface Transporte {
  enviar(mensagem: MensagemDeAviso): Promise<ResultadoDoEnvio>;
}

/** O e-mail em si: texto simples, com o cabeçalho que evita resposta automática em cadeia. */
export function montarEmail(remetente: string, mensagem: MensagemDeAviso): SendMailOptions {
  return {
    from: { name: mensagem.nomeDoRemetente, address: remetente },
    to: mensagem.para,
    replyTo: mensagem.responderPara ?? undefined,
    subject: mensagem.assunto,
    text: mensagem.texto,
    headers: { 'Auto-Submitted': 'auto-generated' },
  };
}

function contar(lista: unknown[] | undefined): number {
  return lista?.length ?? 0;
}

export function transporteDoAmbiente(ambiente: NodeJS.ProcessEnv = process.env): Transporte | null {
  const remetente = ambiente.EMAIL_REMETENTE?.trim();
  if (!remetente) return null;

  if (ambiente.SMTP_URL) {
    const smtp = nodemailer.createTransport(ambiente.SMTP_URL);
    return {
      async enviar(mensagem) {
        const info = await smtp.sendMail(montarEmail(remetente, mensagem));
        return { aceitos: contar(info.accepted), recusados: contar(info.rejected) };
      },
    };
  }

  if (ambiente.EMAILS_DIR) {
    // Só no desenvolvimento: o e-mail inteiro (com a chave de consulta) vai para o disco.
    const pasta = path.resolve(ambiente.EMAILS_DIR);
    const arquivo = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
    return {
      async enviar(mensagem) {
        const info = await arquivo.sendMail(montarEmail(remetente, mensagem));
        await mkdir(pasta, { recursive: true });
        const nome = `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}.eml`;
        await writeFile(path.join(pasta, nome), info.message as Buffer);
        return { aceitos: mensagem.para.length, recusados: 0 };
      },
    };
  }

  return null;
}
