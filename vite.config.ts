import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// 3436 aquí y en el server de CSI (allá lo pone el .env con PORT, que es lo que lee adapter-node). strictPort: si está ocupado, falla
	// en vez de brincar a otro puerto en silencio.
	server: { port: 3436, strictPort: true },
	preview: { port: 3436, strictPort: true },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			adapter: adapter()
		})
	]
});
