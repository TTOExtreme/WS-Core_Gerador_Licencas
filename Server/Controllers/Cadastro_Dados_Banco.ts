import { Modelo_Config } from "../Models/Modelo_Configuracao";
import { Conector_Mysql } from "./Lib/Conector_Mysql";
import { Logger } from "./Lib/Logger";
import * as fs from 'fs';



export class Cadastro_Dados_Banco {
    private _Logger: Logger; // Instância do Logger para capturar logs
    private _BD: Conector_Mysql; // Conexão com o banco de dados MySQL
    private _Config: Modelo_Config; // Instância de configuração do sistema

    // Tabelas efetivamente criadas nesta execução (não existiam antes).
    // Usado para decidir a carga de dados das tabelas próprias do módulo.
    private _TabelasCriadas: Set<string> = new Set<string>();

    // Tabelas compartilhadas cujo seed é sempre validado linha a linha (INSERT IGNORE).
    private static readonly _TABELAS_COMPARTILHADAS = new Set<string>(['_Permissoes', '_Menus']);

    // Construtor inicializa o objeto com as configurações e a conexão ao banco de dados
    constructor(_config: Modelo_Config, _bd: Conector_Mysql) {
        this._Config = _config; // Armazena a configuração passada
        this._BD = _bd; // Armazena a conexão com o banco de dados
        this._Logger = new Logger(); // Cria uma nova instância de Logger
    }

    /**
     * Divide um script SQL em statements individuais respeitando aspas
     * (simples, duplas e crase), evitando quebrar em `;` dentro de strings.
     */
    private _dividirStatements(sql: string): string[] {
        const out: string[] = [];
        let cur = '';
        let aspa: string | null = null;
        for (let i = 0; i < sql.length; i++) {
            const c = sql[i];
            const prev = sql[i - 1];
            if (aspa) {
                cur += c;
                if (c === aspa && prev !== '\\') aspa = null;
            } else if (c === "'" || c === '"' || c === '`') {
                aspa = c;
                cur += c;
            } else if (c === ';') {
                if (cur.trim() !== '') out.push(cur.trim());
                cur = '';
            } else {
                cur += c;
            }
        }
        if (cur.trim() !== '') out.push(cur.trim());
        return out;
    }

    /** Extrai o primeiro grupo capturado do regex sobre o SQL, ou null. */
    private _extrairNome(regex: RegExp, sql: string): string | null {
        const m = sql.match(regex);
        return m ? m[1] : null;
    }

    /** Verifica no information_schema se uma tabela já existe no database atual. */
    private async _TabelaExiste(tabela: string): Promise<boolean> {
        const rows = await this._BD.Query(
            "SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?",
            [this._Config.BD.Database, tabela]
        ) as Array<{ total: number }>;
        return Array.isArray(rows) && rows.length > 0 && Number(rows[0].total) > 0;
    }

    /** Verifica se uma coluna já existe em uma tabela. */
    private async _ColunaExiste(tabela: string, coluna: string): Promise<boolean> {
        const rows = await this._BD.Query(
            "SELECT COUNT(*) AS total FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?",
            [this._Config.BD.Database, tabela, coluna]
        ) as Array<{ total: number }>;
        return Array.isArray(rows) && rows.length > 0 && Number(rows[0].total) > 0;
    }

    /** Verifica se um índice já existe em uma tabela. */
    private async _IndiceExiste(tabela: string, indice: string): Promise<boolean> {
        const rows = await this._BD.Query(
            "SELECT COUNT(*) AS total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?",
            [this._Config.BD.Database, tabela, indice]
        ) as Array<{ total: number }>;
        return Array.isArray(rows) && rows.length > 0 && Number(rows[0].total) > 0;
    }

    /** Verifica se uma constraint (ex.: FK) já existe no database. */
    private async _ConstraintExiste(nome: string): Promise<boolean> {
        const rows = await this._BD.Query(
            "SELECT COUNT(*) AS total FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND CONSTRAINT_NAME = ?",
            [this._Config.BD.Database, nome]
        ) as Array<{ total: number }>;
        return Array.isArray(rows) && rows.length > 0 && Number(rows[0].total) > 0;
    }

    /**
     * Determina, via information_schema, se um statement `ALTER TABLE ... ADD ...`
     * já foi aplicado (o primeiro objeto adicionado já existe). Compatível com
     * MySQL e MariaDB — não depende de `IF NOT EXISTS` (que o MySQL não suporta em
     * ADD COLUMN/INDEX). Statements que não são ALTER (ex.: UPDATE) retornam false.
     */
    private async _AlterJaAplicado(stmt: string): Promise<boolean> {
        const mtab = stmt.match(/ALTER\s+TABLE\s+`?(\w+)`?/i);
        if (!mtab) return false;
        const tabela = mtab[1];

        const mcol = stmt.match(/ADD\s+COLUMN\s+`?(\w+)`?/i);
        if (mcol) return this._ColunaExiste(tabela, mcol[1]);

        const midx = stmt.match(/ADD\s+(?:UNIQUE\s+|FULLTEXT\s+|SPATIAL\s+)?(?:KEY|INDEX)\s+`?(\w+)`?/i);
        if (midx) return this._IndiceExiste(tabela, midx[1]);

        const mfk = stmt.match(/ADD\s+CONSTRAINT\s+`?(\w+)`?/i);
        if (mfk) return this._ConstraintExiste(mfk[1]);

        return false;
    }

    /**
     * Cria as tabelas ausentes (primárias antes das relacionais, para respeitar FKs).
     * Registra em `_TabelasCriadas` apenas as que não existiam antes desta execução.
     */
    Inicializar_Tabelas(): Promise<void> {
        return new Promise<void>(async (resolve, reject) => {
            try {
                this._Logger.System('[Install] Iniciando criação/validação de tabelas');

                const dir = __dirname + '/../SQL';
                const arquivos = fs.readdirSync(dir).sort();
                const main_files = arquivos.filter(f => f.indexOf('_') === 0);   // tabelas primárias
                const rlc_files = arquivos.filter(f => f.indexOf('rlc_') === 0); // tabelas relacionais

                // main antes de rlc para garantir FKs válidas
                for (const arquivo of [...main_files, ...rlc_files]) {
                    const conteudo = fs.readFileSync(dir + '/' + arquivo).toString();
                    const statements = this._dividirStatements(conteudo);

                    for (const stmt of statements) {
                        const nome = this._extrairNome(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?/i, stmt);
                        if (!nome) { continue; }

                        if (await this._TabelaExiste(nome)) {
                            this._Logger.System('[Install] Tabela já existe:', nome);
                            continue;
                        }
                        await this._BD.Query(stmt, []);
                        this._TabelasCriadas.add(nome);
                        this._Logger.System('[Install] Tabela criada:', nome);
                    }
                }

                this._Logger.System('[Install] Finalizado preparo das tabelas');
                resolve();
            } catch (err) {
                this._Logger.Error('[Install] Erro ao criar tabelas', err);
                reject(err);
            }
        });
    }

    /** Garante que um INSERT use `INSERT IGNORE` (idempotência em _Permissoes/_Menus). */
    private _forcarInsertIgnore(stmt: string): string {
        if (/INSERT\s+IGNORE\s+INTO/i.test(stmt)) return stmt;
        return stmt.replace(/INSERT\s+INTO/i, 'INSERT IGNORE INTO');
    }

    /**
     * Executa um único statement de carga (vindo de alter_ ou data_) aplicando a regra:
     *   - ALTER TABLE ADD ...  → pré-checa no information_schema; roda só se faltar;
     *   - INSERT em _Permissoes/_Menus → força INSERT IGNORE (valida linha a linha);
     *   - INSERT em tabela própria → só insere se a tabela foi criada agora; senão pula;
     *   - demais (UPDATE, etc.) → executa de forma tolerante.
     */
    private async _executarStatement(stmt: string, arquivo: string): Promise<void> {
        // Ajustes de esquema
        if (/ALTER\s+TABLE/i.test(stmt)) {
            try {
                if (await this._AlterJaAplicado(stmt)) return; // já aplicado — pula
                await this._BD.Query(stmt, []);
            } catch (err) {
                this._Logger.Info('[Install] alter ignorado em', arquivo, '-', String(err));
            }
            return;
        }

        // Inserções de dados
        const alvo = this._extrairNome(/INSERT\s+(?:IGNORE\s+)?INTO\s+`?(\w+)`?/i, stmt);
        if (alvo) {
            if (Cadastro_Dados_Banco._TABELAS_COMPARTILHADAS.has(alvo)) {
                // _Permissoes/_Menus: valida linha a linha (INSERT IGNORE)
                try {
                    await this._BD.Query(this._forcarInsertIgnore(stmt), []);
                } catch (err) {
                    this._Logger.Info('[Install] insert ignorado em', alvo, '-', String(err));
                }
            } else if (this._TabelasCriadas.has(alvo)) {
                // Tabela própria recém-criada: insere os dados iniciais
                try {
                    await this._BD.Query(stmt, []);
                } catch (err) {
                    this._Logger.Error('[Install] Erro ao inserir em', alvo, '-', String(err));
                }
            } else {
                // Tabela própria já existente: pula a inserção (segurança)
                this._Logger.System('[Install] Tabela já existente, seed ignorado:', alvo);
            }
            return;
        }

        // Outros statements (UPDATE, etc.) — tolerante
        try {
            await this._BD.Query(stmt, []);
        } catch (err) {
            this._Logger.Info('[Install] statement ignorado em', arquivo, '-', String(err));
        }
    }

    /**
     * Carga idempotente de esquema (alter_) e dados (data_). Cada statement — venha de
     * um arquivo alter_ ou data_ — é despachado por `_executarStatement`, garantindo:
     *   - ALTERs pré-checados (sem depender de IF NOT EXISTS, incompatível com MySQL);
     *   - _Permissoes/_Menus sempre via INSERT IGNORE (nunca duplica nem atualiza);
     *   - tabelas próprias só recebem seed quando criadas agora.
     * alter_ é processado antes de data_ para garantir colunas/índices na carga.
     */
    Inicializar_Dados(): Promise<void> {
        return new Promise<void>(async (resolve) => {
            this._Logger.System('[Install] Iniciando carga idempotente de dados/esquema');

            const dir = __dirname + '/../SQL';
            const arquivos = fs.readdirSync(dir).sort();
            const alter_files = arquivos.filter(f => f.indexOf('alter_') === 0);
            const data_files = arquivos.filter(f => f.indexOf('data_') === 0);

            for (const arquivo of [...alter_files, ...data_files]) {
                const statements = this._dividirStatements(fs.readFileSync(dir + '/' + arquivo).toString());
                for (const stmt of statements) {
                    await this._executarStatement(stmt, arquivo);
                }
                this._Logger.System('[Install] Processado:', arquivo);
            }

            this._Logger.System('[Install] Finalizada carga de dados/esquema');
            resolve();
        });
    }
}
