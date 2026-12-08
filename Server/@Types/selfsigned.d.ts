declare module 'selfsigned' {
  interface Atributo { name: string; value: string; }
  interface Opcoes { days?: number; keySize?: number; algorithm?: string; }
  interface Pems { private: string; public: string; cert: string; fingerprint?: string; }
  export function generate(attrs?: Atributo[], opts?: Opcoes): Pems;
}
