import * as nodemailer from 'nodemailer';
import { Logger } from './Logger';

export interface ConfigEmail {
    ativo: boolean;
    host: string;
    porta: number;
    usuario: string;
    senha: string;
    remetente: string;
    destinatario: string;
}

export interface ConfigTelegram {
    ativo: boolean;
    botToken: string;
    chatId: string;
}

/**
 * Servico compartilhado de notificacao por e-mail (SMTP) e Telegram.
 * Falhas de envio sao logadas, nunca propagadas (notificacao e best-effort).
 */
export class Notificador {
    private _Logger: Logger = new Logger();

    constructor(private email: ConfigEmail, private telegram: ConfigTelegram) { }

    public async enviarEmail(assunto: string, html: string): Promise<void> {
        if (!this.email.ativo || !this.email.host) return;
        try {
            const transporter = nodemailer.createTransport({
                host: this.email.host,
                port: this.email.porta,
                auth: { user: this.email.usuario, pass: this.email.senha },
                tls: { rejectUnauthorized: false },
            });
            await transporter.sendMail({
                from: this.email.remetente,
                to: this.email.destinatario,
                subject: assunto,
                html,
            });
            this._Logger.System('[RH] e-mail enviado:', assunto);
        } catch (err) {
            this._Logger.Error('[RH] falha ao enviar e-mail', err);
        }
    }

    public async enviarTelegram(texto: string): Promise<void> {
        if (!this.telegram.ativo || !this.telegram.botToken) return;
        try {
            const url = `https://api.telegram.org/bot${this.telegram.botToken}/sendMessage`;
            const resp = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chat_id: this.telegram.chatId, text: texto }),
            });
            if (!resp.ok) {
                this._Logger.Error('[RH] Telegram respondeu', resp.status);
            } else {
                this._Logger.System('[RH] mensagem Telegram enviada');
            }
        } catch (err) {
            this._Logger.Error('[RH] falha ao enviar Telegram', err);
        }
    }
}
