import { Conector_Mysql } from './Conector_Mysql';

/** Nome do módulo gravado no campo `origem` de todos os registros */
const MODULO_ORIGEM = 'WSCore_RH';

/** Regex para extrair tags como [Bind9], [Install], [BD] do início da mensagem */
const RX_TAG = /^\[([^\]]{1,60})\]/;

/** Mapeamento de nível interno → valor gravado na coluna `nivel` */
const NIVEL_LABEL: Record<string, string> = {
    ERROR:   'Erro',
    WARNING: 'Warning',
    INFO:    'Info',
    SYSTEM:  'Sistema',
    LOG:     'Log',
};

export class LoggerDB {
    private readonly _bd: Conector_Mysql;

    constructor(bd: Conector_Mysql) {
        this._bd = bd;
    }

    /**
     * Grava um registro na tabela `_Modulos_Log` de forma fire-and-forget.
     * Nunca lança — falha silenciosa para não impactar fluxos críticos.
     *
     * Mapeamento de colunas:
     *   nivel      → nível traduzido (Erro, Warning, Info, Sistema, Log)
     *   origem     → 'WSCore_RH'
     *   informacao → tag extraída do início da mensagem, ex: [Bind9]
     *   detalhes   → mensagem completa serializada
     *   criado_em  → timestamp atual
     */
    Gravar(nivel: 'ERROR' | 'WARNING' | 'INFO' | 'SYSTEM' | 'LOG', ...args: unknown[]): void {
        const detalhes   = args.map(a => this._serializar(a)).join(' ');
        const match      = RX_TAG.exec(detalhes);
        const informacao = match ? match[1] : null;

        this._bd.Query(
            `INSERT INTO _Modulos_Log (nivel, origem, informacao, detalhes, criado_em)
             VALUES (?, ?, ?, ?, ?)`,
            [NIVEL_LABEL[nivel] ?? nivel, MODULO_ORIGEM, informacao, detalhes, new Date()]
        ).catch(() => {});
    }

    private _serializar(valor: unknown): string {
        if (valor === null || valor === undefined) return String(valor);
        if (typeof valor === 'string') return valor;
        if (valor instanceof Error) return `${valor.message}${valor.stack ? '\n' + valor.stack : ''}`;
        try { return JSON.stringify(valor); } catch { return String(valor); }
    }
}
