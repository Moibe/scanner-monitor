/** Lo que la sesión sabe de quien está dentro. Vive fuera de $lib/server para que también lo usen los componentes del navegador. */
export type UsuarioSesion = { id: number; usuario: string; esAdmin: boolean };
