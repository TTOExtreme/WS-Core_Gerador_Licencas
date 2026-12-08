import type { Conector_Mysql } from '../Controllers/Lib/Conector_Mysql';

export interface QueryRegistrada {
    sql: string;
    valores: Array<unknown>;
}

/**
 * Fake do Conector_Mysql para testes unitarios.
 * Enfileire respostas com `enfileirar()`; cada chamada de Query consome a proxima.
 */
export class FakeBD {
    public queries: Array<QueryRegistrada> = [];
    private respostas: Array<unknown> = [];

    enfileirar(resposta: unknown): void {
        this.respostas.push(resposta);
    }

    Query(sql: string, valores: Array<unknown>): Promise<unknown> {
        this.queries.push({ sql, valores });
        const resposta = this.respostas.length > 0 ? this.respostas.shift() : [];
        return Promise.resolve(resposta);
    }

    /** Retorna o FakeBD tipado como Conector_Mysql para injecao nos Config_*. */
    comoConector(): Conector_Mysql {
        return this as unknown as Conector_Mysql;
    }
}
