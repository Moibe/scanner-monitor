import type { LayoutServerLoad } from './$types';

// El guard (sin sesión → /login) vive en hooks.server.ts; aquí solo se pasa quién está dentro. `url` se lee a propósito: así SvelteKit vuelve
// a pedir este load en cada navegación y cada una pasa por el guard.
export const load: LayoutServerLoad = async ({ locals, url }) => {
	void url.pathname;
	return { usuario: locals.usuario };
};
