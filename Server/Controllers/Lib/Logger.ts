import colors from 'ansi-colors';
import type { LoggerDB } from './LoggerDB';

class Logger {
    /** Campo estático: uma única configuração de DB serve todas as instâncias */
    private static _db: LoggerDB | null = null;

    constructor() {}

    /** Habilita espelhamento de logs no banco para TODAS as instâncias de Logger. */
    static SetDB(db: LoggerDB): void {
        Logger._db = db;
    }

    Log(...args: unknown[]) {
        console.log(colors.gray("(" + this._FormatTime() + ") "), ...args);
        Logger._db?.Gravar('LOG', ...args);
    }
    Error(...args: unknown[]) {
        console.log(colors.gray("(" + this._FormatTime() + ") "), colors.red("[Error]"), ...args);
        Logger._db?.Gravar('ERROR', ...args);
    }
    Warning(...args: unknown[]) {
        console.log(colors.gray("(" + this._FormatTime() + ") "), colors.yellow("[Warning]"), ...args);
        Logger._db?.Gravar('WARNING', ...args);
    }
    Info(...args: unknown[]) {
        console.log(colors.gray("(" + this._FormatTime() + ") "), colors.blueBright("[Info]"), ...args);
        Logger._db?.Gravar('INFO', ...args);
    }
    System(...args: unknown[]) {
        console.log(colors.gray("(" + this._FormatTime() + ") "), colors.yellow("[System]"), ...args);
        Logger._db?.Gravar('SYSTEM', ...args);
    }

    _FormatTime() {
        return colors.green(new Date().getTime().toString());
    }
}

export { Logger }