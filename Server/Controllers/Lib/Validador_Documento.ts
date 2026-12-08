/**
 * Validacao e formatacao de documentos fiscais (CPF / CNPJ).
 *
 * O CNPJ aceita os dois formatos oficiais:
 *   - Numerico tradicional (14 digitos).
 *   - Alfanumerico (vigente a partir de jul/2026): 12 posicoes base [0-9A-Z]
 *     seguidas de 2 digitos verificadores numericos. O DV usa o valor
 *     (charCode - 48) de cada caractere, de forma que o mesmo algoritmo
 *     valida tanto numerico quanto alfanumerico.
 *
 * Espelhado no frontend em Server/Views/_web/js/WSRH_Validadores.js — mantenha
 * as duas implementacoes em sincronia.
 */

export type TipoPessoa = 'PJ' | 'PF';

export class DocumentoInvalidoError extends Error {
  /** Espelha `message` na chave `mensagem` esperada pelo padrao de resposta dos sockets. */
  public readonly mensagem: string;
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'DocumentoInvalidoError';
    this.mensagem = mensagem;
  }
}

function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

function limparCNPJ(valor: string): string {
  return valor.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function formatarCPF(valor: string): string {
  const s = soDigitos(valor).slice(0, 11);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i === 3 || i === 6) out += '.';
    if (i === 9) out += '-';
    out += s[i];
  }
  return out;
}

export function formatarCNPJ(valor: string): string {
  const bruto = limparCNPJ(valor).slice(0, 14);
  const base = bruto.slice(0, 12);
  const dv = bruto.slice(12, 14).replace(/[^0-9]/g, '');
  const s = base + dv;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i === 2 || i === 5) out += '.';
    if (i === 8) out += '/';
    if (i === 12) out += '-';
    out += s[i];
  }
  return out;
}

export function validarCPF(valor: string): boolean {
  const s = soDigitos(valor);
  if (s.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(s)) return false;
  const dig = s.split('').map((c) => Number(c));
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += dig[i] * (10 - i);
  let dv1 = 11 - (soma % 11);
  if (dv1 >= 10) dv1 = 0;
  if (dv1 !== dig[9]) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += dig[i] * (11 - i);
  let dv2 = 11 - (soma % 11);
  if (dv2 >= 10) dv2 = 0;
  return dv2 === dig[10];
}

export function validarCNPJ(valor: string): boolean {
  const s = limparCNPJ(valor);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(s)) return false;
  if (/^(.)\1{13}$/.test(s)) return false;
  const val = (ch: string): number => ch.charCodeAt(0) - 48;
  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let soma = 0;
  for (let i = 0; i < 12; i++) soma += val(s[i]) * pesos1[i];
  let dv1 = soma % 11;
  dv1 = dv1 < 2 ? 0 : 11 - dv1;
  if (dv1 !== Number(s[12])) return false;
  const base13 = s.slice(0, 12) + String(dv1);
  soma = 0;
  for (let i = 0; i < 13; i++) soma += val(base13[i]) * pesos2[i];
  let dv2 = soma % 11;
  dv2 = dv2 < 2 ? 0 : 11 - dv2;
  return dv2 === Number(s[13]);
}

/**
 * Valida e devolve o documento formatado conforme o tipo de pessoa.
 * String vazia/nula e considerada valida (campo opcional) e devolve null.
 * Lanca DocumentoInvalidoError quando o numero e invalido.
 */
export function normalizarDocumento(tipo_pessoa: TipoPessoa, valor: string | null | undefined): string | null {
  if (valor == null || valor.trim() === '') return null;
  if (tipo_pessoa === 'PF') {
    if (!validarCPF(valor)) throw new DocumentoInvalidoError('CPF inválido');
    return formatarCPF(valor);
  }
  if (!validarCNPJ(valor)) throw new DocumentoInvalidoError('CNPJ inválido');
  return formatarCNPJ(valor);
}
