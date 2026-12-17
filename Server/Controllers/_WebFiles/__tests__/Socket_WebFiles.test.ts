import { describe, it, expect } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { ResolverArquivoWeb, ResolverPastaWeb } from '../Socket_WebFiles';

const base = path.resolve('./Server/Views/_web');

describe('ResolverArquivoWeb', () => {
    it('aceita arquivos dentro da pasta', () => {
        expect(ResolverArquivoWeb('./Server/Views/_web', 'js/Grupos.js')).toBe(path.join(base, 'js', 'Grupos.js'));
        expect(ResolverArquivoWeb('./Server/Views/_web', '/css/BackupSSH.css')).toBe(path.join(base, 'css', 'BackupSSH.css'));
    });

    it('recusa sair da pasta', () => {
        expect(ResolverArquivoWeb('./Server/Views/_web', '../../config/config.cfg')).toBeNull();
        expect(ResolverArquivoWeb('./Server/Views/_web', 'js/../../../config/config.cfg')).toBeNull();
    });

    it('recusa vazio, nao-texto, byte nulo e a propria pasta', () => {
        expect(ResolverArquivoWeb('./Server/Views/_web', '')).toBeNull();
        expect(ResolverArquivoWeb('./Server/Views/_web', 42)).toBeNull();
        expect(ResolverArquivoWeb('./Server/Views/_web', 'js/a.js\0.png')).toBeNull();
        expect(ResolverArquivoWeb('./Server/Views/_web', '.')).toBeNull();
    });
});

describe('ResolverPastaWeb', () => {
    it('caminho absoluto: usa como está', () => {
        expect(ResolverPastaWeb('/srv/web')).toBe('/srv/web');
    });

    it('relativo existente a partir do diretório de execução: usa ele', () => {
        expect(ResolverPastaWeb('./Server/Views/_web')).toBe(base);
    });

    it('relativo inexistente (MM roda na pasta da versão): usa a pasta ao lado do código compilado', () => {
        const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'wsweb-'));
        const codigo = path.join(raiz, 'dist', 'Server', 'Controllers', '_WebFiles');
        const web = path.join(raiz, 'dist', 'Server', 'Views', '_web');
        fs.mkdirSync(codigo, { recursive: true });
        fs.mkdirSync(web, { recursive: true });
        try {
            expect(ResolverPastaWeb('./nao/existe/_web', codigo)).toBe(web);
        } finally {
            fs.rmSync(raiz, { recursive: true, force: true });
        }
    });
});
