import * as mysql from "mysql2";
import { uint16 } from "../../@Types/Tipo_Inteiros";
import { Logger } from "./Logger";


/**
 * Define a estrutura de uma tabela para ser validada/criada pelo Conector_Mysql
 */
export interface DefinicaoTabela {
    /** Nome exato da tabela no banco de dados */
    nome: string;
    /** Script SQL completo de criação da tabela (CREATE TABLE IF NOT EXISTS ...) */
    sql: string;
}


export class Conector_Mysql {

    // Instancia da conexão com o Banco de dados
    private _Pool: mysql.Pool | undefined;

    // Dados de credencial de conexão com o banco de dados Mysql
    private _credenciais!: credenciais_bd;

    // Classe Logger para log de ações / erros
    private _Logger: Logger = new Logger();


    constructor(mysql_usuario: string, mysql_senha: string, mysql_database: string, mysql_host: string, mysql_porta: uint16) {
        /**
         *  Gambiarra para conversão / extração do valor numerico "number" do type "uint16", o mesmo diretamente na definição do 
         *    this._credenciais não aceita devido a divergencia de Type.
         */
        const nporta: number | any = mysql_porta;

        /**
         * Transform dos dados recebidos para formato aceito do mysql2
         */
        this._credenciais = {
            user: mysql_usuario,
            password: mysql_senha,
            database: mysql_database,
            host: mysql_host,
            port: nporta,
        }
    }


    /**
     * Valida a existência do database configurado e de cada tabela informada,
     * criando-os automaticamente caso não existam.
     *
     * Etapa 1 — Database: conecta sem selecionar nenhum banco e executa
     *   SHOW DATABASES LIKE para confirmar a existência. Se ausente, executa
     *   CREATE DATABASE com charset utf8mb4.
     *
     * Etapa 2 — Tabelas: para cada item em `tabelas` executa
     *   SHOW TABLES LIKE. Se a tabela estiver ausente, executa o SQL fornecido.
     *
     * @param tabelas Lista de tabelas a validar, cada uma com nome e SQL de criação
     */
    async ValidarECriarBanco(tabelas: Array<DefinicaoTabela>): Promise<void> {

        // ── Etapa 1: Verificar / criar o database ──────────────────────────
        const opcoesSemDB: mysql.ConnectionOptions = {
            user: this._credenciais.user,
            password: this._credenciais.password,
            host: this._credenciais.host,
            port: this._credenciais.port,
        };

        const connSemDB = mysql.createConnection(opcoesSemDB).promise();

        try {
            await connSemDB.connect();

            const [rowsDB] = await connSemDB.query<mysql.RowDataPacket[]>(
                'SHOW DATABASES LIKE ?',
                [this._credenciais.database]
            );

            if (rowsDB.length === 0) {
                this._Logger.System('[BD] Database não encontrado, criando:', this._credenciais.database);
                await connSemDB.query(
                    `CREATE DATABASE \`${this._credenciais.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
                );
                this._Logger.System('[BD] Database criado com sucesso:', this._credenciais.database);
            } else {
                this._Logger.System('[BD] Database verificado:', this._credenciais.database);
            }
        } finally {
            await connSemDB.end();
        }

        // ── Etapa 2: Verificar / criar cada tabela ─────────────────────────
        await this.Conectar();
        const connComDB = this.PoolAtivo().promise();

        for (const tabela of tabelas) {
            const [rowsTab] = await connComDB.query<mysql.RowDataPacket[]>(
                'SHOW TABLES LIKE ?',
                [tabela.nome]
            );

            if (rowsTab.length === 0) {
                this._Logger.System('[BD] Tabela não encontrada, criando:', tabela.nome);
                await connComDB.query(tabela.sql);
                this._Logger.System('[BD] Tabela criada com sucesso:', tabela.nome);
            } else {
                this._Logger.System('[BD] Tabela OK:', tabela.nome);
            }
        }
    }


    /**
     * Inicializa o pool de conexões com o banco de dados.
     *
     * Pool em vez de conexão única: quando o servidor derruba uma conexão ociosa
     * (wait_timeout), o pool a descarta e abre outra na próxima query. Com uma
     * conexão única, o evento 'error' sem tratamento derrubava o processo.
     * O idleTimeout fecha as conexões ociosas antes do wait_timeout padrão.
     */
    Conectar(): Promise<void> {
        if (this._Pool != undefined) return Promise.resolve();

        const pool = mysql.createPool({
            ...this._credenciais,
            waitForConnections: true,
            connectionLimit: 10,
            maxIdle: 2,
            idleTimeout: 60000,
            queueLimit: 0,
            enableKeepAlive: true,
            keepAliveInitialDelay: 10000,
        });
        this._Pool = pool;

        // Valida o acesso no boot, mantendo o mesmo contrato de erro da conexão única.
        return new Promise((resolve, reject) => {
            pool.getConnection((err, conexao) => {
                if (err) {
                    this._Pool = undefined;
                    pool.end(() => undefined);
                    this._Logger.Error("Ao conectar no banco de dados:", err);
                    reject("Ao conectar no banco de dados, favor verificar o log de erros");
                } else {
                    conexao.release();
                    this._Logger.System("Conectado ao Banco de dados:", this._credenciais.host + ":" + this._credenciais.port);
                    resolve();
                }
            });
        });
    }

    /** Pool já inicializado (chame Conectar antes). */
    private PoolAtivo(): mysql.Pool {
        if (this._Pool == undefined) throw new Error("Pool de conexões indisponível");
        return this._Pool;
    }

    /**
     * Executa uma query no banco garantindo a tratativa quanto a SQL injection.
     * @param sql Código SQL para ser executado, com ? nos locais de variaveis/valores
     * @param valores Array contendo os valores para a query solicitada em sequencia
     * @returns Promessa contendo o resultado
     */
    async Query(sql: string, valores: unknown[]): Promise<mysql.QueryResult> {
        await this.Conectar();
        const pool = this.PoolAtivo();

        return new Promise((resolve, reject) => {
            pool.query(sql, valores, (err, result) => {
                if (err) {
                    this._Logger.Error("Ao executar a Query SQL: ", sql, valores);
                    this._Logger.Error(err);
                    reject(err);
                } else {
                    resolve(result);
                }
            });
        });
    }
}


/**
 * Classe para modelo das configurações da credencial de acesso ao Banco de Dados
 */
class credenciais_bd {
    user!: string;
    password!: string;
    database!: string;
    host!: string;
    port!: number;
}
