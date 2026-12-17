import { Modelo_Config } from "../../Models/Modelo_Configuracao";
import { Pacotes_Socket } from "../../Models/Modulos/Pacotes_Socket";
import { Conector_Mysql } from "../Lib/Conector_Mysql";
import { Logger } from "../Lib/Logger";
import { Socket_Client } from "../Modulos/Socket_Client";
import * as fs from "fs";
import * as pathLib from "path";

/** Pasta dos arquivos de frontend servidos ao Core (independente de config de WebServer). */
const PASTA_ARQUIVOS_HTML = "./Server/Views/_web";

/**
 * Resolve o caminho pedido dentro da pasta base. Recusa (null) caminho vazio, não-texto
 * ou que saia da pasta (ex.: "../../config/config.cfg").
 */
export function ResolverArquivoWeb(pastaBase: string, relativo: unknown): string | null {
    if (typeof relativo !== "string" || relativo.trim() === "" || relativo.indexOf("\0") >= 0) return null;
    const base = pathLib.resolve(pastaBase);
    const alvo = pathLib.resolve(base, relativo.replace(/^[\\/]+/, ""));
    return alvo.indexOf(base + pathLib.sep) === 0 ? alvo : null;
}

/**
 * Pasta dos arquivos web. Caminho relativo vale a partir do diretório de execução; se lá não
 * existir (ModuleManager roda o módulo na pasta da versão, com o código em dist/), usa a pasta
 * ao lado do código compilado (`dist/Server/Views/_web`). Mesmo critério do WebServer.
 */
export function ResolverPastaWeb(configurada: string, dirCodigo: string = __dirname): string {
    if (pathLib.isAbsolute(configurada)) return configurada;
    const candidatos = [pathLib.resolve(configurada), pathLib.resolve(dirCodigo, "../../Views/_web")];
    return candidatos.find((p) => fs.existsSync(p) && fs.statSync(p).isDirectory()) ?? candidatos[0];
}



export class Socket_WebFiles {
    private _Logger: Logger; // Instância do Logger para capturar logs
    private _BD: Conector_Mysql; // Conexão com o banco de dados MySQL
    private _Config: Modelo_Config; // Instância de configuração do sistema
    private _Core_Conection: Socket_Client; // instancia de comunicação socket com o Core
    //private _WebFiles: Config_WebFiles; // instancia da classe de controle de permissoes

    // Construtor inicializa o objeto com as configurações e a conexão ao banco de dados
    constructor(_config: Modelo_Config, _bd: Conector_Mysql, _core_conection: Socket_Client) {
        this._Config = _config; // Armazena a configuração passada
        this._BD = _bd; // Armazena a conexão com o banco de dados
        this._Core_Conection = _core_conection;
        this._Logger = new Logger(); // Cria uma nova instância de Logger

        /**
         * TODO Classe de controle de Menus
         */
        //this._WebFiles = new Config_WebFiles(this._Config, this._BD);
    }

    /**
     * Inicializa os listeners para receber requests e responder via socket
     */
    Inicializar_Listeners() {
        // // Adiciona os listeners de eventos do Socket
        // this._Core_Conection.socketClient.on("webfiles", (dadosRetorno: Pacotes_Socket, callback = (...retorno_callback: any) => { }) => {
        //     this._Logger.Log("Listar Menus", dadosRetorno);
        //     this._WebFiles.Listar_WebFiles(dadosRetorno.token).then((menus) => { callback(menus); })
        // })

        // Adiciona os listeners de eventos do Socket
        this._Core_Conection.socketClient.on("webfiles", (dadosRetorno: Pacotes_Socket, callback = (..._: unknown[]) => { }) => {
            if (!dadosRetorno.dados) { this._Logger.Error("Dados do arquivo não foram enviados"); return; }
            let pedido: unknown;
            try { pedido = JSON.parse(dadosRetorno.dados); } catch { callback({ status: "Erro", mensagem: "Payload inválido" }); return; }
            const relativo = typeof pedido === "object" && pedido !== null ? (pedido as { path?: unknown }).path : undefined;
            const alvo = ResolverArquivoWeb(ResolverPastaWeb(PASTA_ARQUIVOS_HTML), relativo);
            if (!alvo) { this._Logger.Error("[WebFiles] caminho recusado", String(relativo)); callback({ status: "Erro", mensagem: "Arquivo não permitido" }); return; }
            if (fs.existsSync(alvo) && fs.statSync(alvo).isFile()) {
                callback({ status: "OK", arquivo: fs.readFileSync(alvo).toString() });
                return;
            }
            // Sempre responde: sem callback o navegador fica com a requisição pendente para sempre.
            this._Logger.Error("[WebFiles] arquivo não encontrado", alvo);
            callback({ status: "Erro", mensagem: "Arquivo não encontrado" });
        })
    }
}