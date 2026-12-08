import { describe, it, expect } from 'vitest';
import * as path from 'path';
import { ResolverArquivoWeb } from '../Socket_WebFiles';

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
