# Scanner Monitor

El panel desde el que se ve y se opera el Gestor Coopel (GestorDataAdminCoopel), el escáner de documentos. Es una app aparte: no modifica el Gestor. Todo lo hace desde fuera, a través de `webhook-central`, que es quien lo despliega.

## Motor de lectura

En `/dev/motor` hay un switch para elegir con qué lee el escáner:

- **RAD**: Google Document AI. Cobra por página.
- **OCR**: OCR Back, el de antes, en el servidor de CSI.

Al moverlo, `webhook-central` (`scripts/motor.sh`) comprueba que el motor nuevo conteste, vuelve a crear el contenedor del Gestor con la llave de RAD puesta o vacía y confirma en su página que ya lee con ese. Mientras tanto el escáner deja de contestar unos segundos.

- El código y el `.env` del Gestor no cambian, y sus escaneos tampoco.
- El motor elegido se conserva cuando se despliega el Gestor.
- Si el Gestor no arranca con el motor nuevo, regresa solo al anterior y lo dice.

## Desarrollar

```bash
npm ci
cp .env.example .env
npm run db:migrate && npm run db:seed:admin
npm run central      # un webhook-central de mentira
npm run dev          # en otra terminal: http://localhost:3436, con admin / admin
```

Con la central de prueba el switch no toca nada real. Para usar la de verdad desde tu equipo, pon en el `.env` su dirección en `CENTRAL_URL` y, en `MOTOR_TOKEN`, lo que dice `~/webhook-central/.motor_token` en el servidor. Ahí el switch sí cambia el Gestor.

## En el servidor

Solo hay Dev: rama `dev`, puerto 3436.

- La primera vez: `bash ~/webhook-central/scripts/crear-scanner-monitor.sh`
- Después, con el cohete de `webhook-central`.

## Prueba de punta a punta

`prueba/` arma en GitHub Actions lo mismo que hay en el servidor (`webhook-central`, el Gestor con su base y este panel; solo RAD y el OCR son de mentira) y mueve el switch de verdad. La corre `webhook-central`, que es donde vive `scripts/motor.sh`: sola cuando cambia algo de allá que la afecta y, si el cambio fue aquí, a mano desde su pestaña Actions («Prueba del switch»).
