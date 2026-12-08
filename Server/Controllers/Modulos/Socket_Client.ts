import { uint16 } from "../../@Types/Tipo_Inteiros";
import { Logger } from "../Lib/Logger";
import { Pacotes_Socket } from "../../Models/Modulos/Pacotes_Socket";
import EventEmitter from "events";
import { Modulos_Struct } from "../../Models/Modulos/Modulos_Struct";
import * as SocketIOClient from "socket.io-client";

export class Socket_Client {

    private port: uint16;
    private endereco: string;
    private socketIO!: any;
    public socketClient!: SocketIOClient.Socket;
    private _Logger: Logger;
    public Modulo_Dados: Modulos_Struct;

    private _handshakeFeito: boolean = false;
    private _callbacksPronto: Array<() => void> = [];
    private _callbacksNovoID: Array<(id: string) => void> = [];

    constructor(port?: uint16, endereco?: string, dados_modulos: Modulos_Struct = new Modulos_Struct()) {
        this.port     = port     ?? new uint16(7000);
        this.endereco = endereco ?? "127.0.0.1";
        this._Logger  = new Logger();
        this.Modulo_Dados = dados_modulos;
    }

    /**
     * Registra um callback chamado após cada conexão/reconexão bem-sucedida
     * (depois do handshake completo com o Core).
     */
    onPronto(cb: () => void): void {
        this._callbacksPronto.push(cb);
    }

    /**
     * Registra um callback chamado quando o Core atribui um ID novo a este módulo.
     * Usado para persistir o ID no arquivo de configuração.
     */
    onNovoID(cb: (id: string) => void): void {
        this._callbacksNovoID.push(cb);
    }

    Connect() {
        return new Promise<void>((resolv) => {
            const url = "http://" + this.endereco + ":" + this.port.value;
            this._Logger.System("[ClienteSocket] Iniciando conexão Socket com:", url);

            this.socketClient = SocketIOClient.connect(url, {
                autoConnect: false,
                reconnection: true,
                reconnectionDelay: 3000,
                reconnectionDelayMax: 15000,
                reconnectionAttempts: Infinity
            });

            this.socketClient.on("connect", () => {
                this._Logger.System("[ClienteSocket] Conexão TCP estabelecida. Aguardando handshake...");
                this._handshakeFeito = false;
            });

            // "on" em vez de "once" para repetir o handshake a cada reconexão
            this.socketClient.on("init/modulos/setup", (modData: Modulos_Struct) => {
                if (this._handshakeFeito) return;
                this._handshakeFeito = true;

                const idSalvo = this.Modulo_Dados.Modulo_ID;

                if (!idSalvo) {
                    // Primeira vez: Core atribuiu um novo UUID — persiste localmente
                    this.Modulo_Dados.Modulo_ID = modData.Modulo_ID;
                    this._Logger.System("[ClienteSocket] Novo ID atribuído pelo Core:", this.Modulo_Dados.Modulo_ID);
                    for (const cb of this._callbacksNovoID) cb(this.Modulo_Dados.Modulo_ID);
                } else {
                    // ID já salvo: envia ao Core para manter a mesma identidade
                    this._Logger.System("[ClienteSocket] Usando ID salvo:", idSalvo);
                }

                this.socketClient.emit("init/modulos/end_setup", this.Modulo_Dados.toJson());
            });

            this.socketClient.on("init/modulos/ack", () => {
                const primeiraConexao = !this._handshakeFeito || this._callbacksPronto.length === 0;
                this._Logger.System("[ClienteSocket] Módulo registrado com sucesso.");

                for (const cb of this._callbacksPronto) cb();

                if (primeiraConexao) resolv();
            });

            this.socketClient.on('disconnect', (reason: string) => {
                this._Logger.System("[ClienteSocket] Desconectado:", reason);
                this._handshakeFeito = false;
            });

            this.socketClient.on('connect_error', (err: Error) => {
                this._Logger.System("[ClienteSocket] Erro de conexão:", err.message);
            });

            this.socketClient.connect();
        });
    }

    /**
     * Realiza o envio de dados para o servidor socket conectado
     * @param evento Nome do evento para enviar ao servidor Socket
     * @param dados Dados em JSON para envio
     */
    emit(evento: string, destino: string, token: string, dados: Object, callback = (...retorno_callback: any) => { }) {

        // Cria o Pacote de dados para envio
        let PacoteModulo = new Pacotes_Socket();
        PacoteModulo.destino = destino;
        PacoteModulo.evento = evento;
        PacoteModulo.origem = this.Modulo_Dados.Modulo_ID;
        PacoteModulo.token = token;

        // Compacta os dados do módulo para agregar ao Pacote do Socket
        PacoteModulo.dados = JSON.stringify(dados);

        // Envia ao servidor Socket
        this.socketClient.emit("Pacote_Socket", PacoteModulo, callback);
    }
}