import { describe, it, expect } from 'vitest';
import {
  validarCPF, validarCNPJ, formatarCPF, formatarCNPJ, normalizarDocumento, DocumentoInvalidoError,
} from '../Validador_Documento';

describe('Validador_Documento — CPF', () => {
  it('aceita CPF valido (com e sem mascara)', () => {
    expect(validarCPF('529.982.247-25')).toBe(true);
    expect(validarCPF('52998224725')).toBe(true);
  });
  it('rejeita CPF com digito verificador errado', () => {
    expect(validarCPF('52998224724')).toBe(false);
  });
  it('rejeita CPF com todos os digitos iguais e tamanho errado', () => {
    expect(validarCPF('11111111111')).toBe(false);
    expect(validarCPF('123')).toBe(false);
  });
  it('formata CPF progressivamente', () => {
    expect(formatarCPF('52998224725')).toBe('529.982.247-25');
    expect(formatarCPF('5299')).toBe('529.9');
  });
});

describe('Validador_Documento — CNPJ numerico', () => {
  it('aceita CNPJ numerico valido (com e sem mascara)', () => {
    expect(validarCNPJ('11.222.333/0001-81')).toBe(true);
    expect(validarCNPJ('11222333000181')).toBe(true);
  });
  it('rejeita CNPJ numerico com DV errado', () => {
    expect(validarCNPJ('11222333000180')).toBe(false);
  });
  it('formata CNPJ numerico', () => {
    expect(formatarCNPJ('11222333000181')).toBe('11.222.333/0001-81');
  });
});

describe('Validador_Documento — CNPJ alfanumerico (padrao Receita jul/2026)', () => {
  it('aceita o exemplo oficial 12.ABC.345/01DE-35', () => {
    expect(validarCNPJ('12ABC34501DE35')).toBe(true);
    expect(validarCNPJ('12.ABC.345/01DE-35')).toBe(true);
    expect(validarCNPJ('12abc34501de35')).toBe(true); // normaliza caixa
  });
  it('rejeita alfanumerico com DV incorreto', () => {
    expect(validarCNPJ('12ABC34501DE34')).toBe(false);
  });
  it('rejeita DV nao numerico', () => {
    expect(validarCNPJ('12ABC34501DEAB')).toBe(false);
  });
  it('formata alfanumerico mantendo letras na base', () => {
    expect(formatarCNPJ('12ABC34501DE35')).toBe('12.ABC.345/01DE-35');
  });
});

describe('Validador_Documento — normalizarDocumento', () => {
  it('devolve null para vazio (campo opcional)', () => {
    expect(normalizarDocumento('PJ', '')).toBeNull();
    expect(normalizarDocumento('PF', null)).toBeNull();
  });
  it('formata quando valido', () => {
    expect(normalizarDocumento('PF', '52998224725')).toBe('529.982.247-25');
    expect(normalizarDocumento('PJ', '12ABC34501DE35')).toBe('12.ABC.345/01DE-35');
  });
  it('lanca DocumentoInvalidoError quando invalido', () => {
    expect(() => normalizarDocumento('PF', '11111111111')).toThrow(DocumentoInvalidoError);
    expect(() => normalizarDocumento('PJ', '11222333000180')).toThrow(DocumentoInvalidoError);
  });
});
