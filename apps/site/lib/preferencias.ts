/** Preferências de leitura guardadas no navegador do cidadão (nada vai para o servidor). */
export const CHAVE_ESCALA_FONTE = 'a11y-escala-fonte';
export const CHAVE_CONTRASTE = 'a11y-contraste';

/** Níveis de fonte: de -2 (87,5%) a 5 (200%, o pedido pela WCAG 1.4.4). */
export const ESCALA_MINIMA = -2;
export const ESCALA_MAXIMA = 5;

/**
 * Roda no <head>, antes da primeira pintura, para quem usa fonte grande ou alto
 * contraste não ver a página "piscar" no padrão. Texto fixo, sem dado externo.
 */
export const SCRIPT_PREFERENCIAS = `try{var d=document.documentElement,s=Number(localStorage.getItem('${CHAVE_ESCALA_FONTE}'));if(s>=${ESCALA_MINIMA}&&s<=${ESCALA_MAXIMA})d.setAttribute('data-a11y-escala',String(s));if(localStorage.getItem('${CHAVE_CONTRASTE}')==='alto')d.setAttribute('data-a11y-contraste','alto')}catch(e){}`;
