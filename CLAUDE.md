# Scanner Monitor

Qué es y cómo se corre: [README.md](README.md).

- **El Gestor no se toca**: ni su repo (es de Daniel), ni su carpeta en el servidor, ni su `.env`. Lo que haga falta se hace desde fuera: aquí o en `webhook-central`. El OCR Back también es de Daniel.
- Este repo es público: sin IPs, llaves ni datos de documentos.
- El servidor corre Node 20.20.2. Las versiones de `@sveltejs/kit` (2), `adapter-node` (5) y `better-sqlite3` (12.9) están elegidas por eso; antes de subir una, revisar que no pida Node 22. Desde la 12.10, `better-sqlite3` ya no trae binario para Node 20 y habría que compilarlo en cada despliegue.
- El guard de sesión vive en `src/hooks.server.ts` y cubre todo. No moverlo a un layout: las actions y los `+server.ts` no pasan por ahí.
- Lo que contestan los hooks está en `src/lib/motor.ts`. Si cambia en `webhook-central/scripts/motor.sh`, cambia también ahí, en `scripts/central-de-prueba.mjs` y en `prueba/`.
- App de CSI: solo Dev (rama `dev`). Pasarla a otro ambiente solo si el usuario lo pide.
