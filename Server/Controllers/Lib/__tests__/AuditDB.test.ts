import { describe, it, expect } from 'vitest';
import { AuditDB } from '../AuditDB';
import { FakeBD } from '../../../__tests__/FakeBD';

describe('AuditDB', () => {
  it('usa a tabela default (_Mod_Auditoria) quando nenhuma é informada', () => {
    const fake = new FakeBD();
    AuditDB.Inicializar(fake.comoConector());
    AuditDB.Gravar({ evento: 'teste', status: 'OK' });
    expect(fake.queries.length).toBe(1);
    expect(fake.queries[0].sql).toContain('_Mod_Auditoria');
  });
});
