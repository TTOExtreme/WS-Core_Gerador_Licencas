
export class _Usuarios {
    id!: number;
    nome!: string;
    nome_social!: string;
    usuario!: string;
    senha!: string;
    email!: string;
    preferencias!: string;
    preferencias_JSON!: object;
    data_login!: Date;
    data_logout!: Date;
    token!: string;
    data_token!: Date;
    is_api!: boolean;
    criado_em!: Date;
    criado_por!: number;
    editado_em!: Date;
    editado_por!: number;
    excluido_em!: Date;
    excluido_por!: number;
    ativado_em!: Date;
    ativado_por!: number;
    inativado_em!: Date;
    inativado_por!: number;
    ativo!: boolean;
    excluido!: boolean;
    /** Persiste no banco: atualizado pelo evento usuarios/online via socket do Core */
    online: boolean = false;
    /** Data da última atualização do estado online (persiste no banco) */
    data_online!: Date;
}

export class _UserLogin {
    id!: number;
    Usuario!: string;
    Senha!: string;
    timestamp!: number;
    token!: string;
}