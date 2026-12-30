// Mueve el switch de verdad en lo que dejó armar.sh y revisa que el Gestor lea con el motor elegido, que no pierda nada y que nadie lo haya tocado.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const WC = `${process.env.HOME}/webhook-central`;
const ID = 'GestorDataAdminCoopel_dev';
const PANEL = 'http://127.0.0.1:3436';
const GESTOR = 'http://127.0.0.1:3404';
const CENTRAL = 'http://127.0.0.1:8090';
const LECTORES = '/tmp/lectores';

const espera = (ms) => new Promise((listo) => setTimeout(listo, ms));
/** Corre un comando con las variables del .conf del Gestor y en su carpeta */
const sh = (comando) =>
	execFileSync('bash', ['-c', `source ${WC}/projects/${ID}.conf && cd "$PROJECT_ROOT" && ${comando}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

let pruebas = 0;
let mal = 0;
function si(ok, nombre, detalle) {
	pruebas++;
	if (!ok) mal++;
	console.log(ok ? `ok   ${nombre}` : `MAL  ${nombre} → ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`);
}
const paso = (t) => console.log(`\n── ${t}`);

// ── El Gestor, como lo usa una persona ──
let tarro = {};
const guardar = (r) => {
	for (const c of r.headers.getSetCookie()) {
		const [par] = c.split(';');
		tarro[par.slice(0, par.indexOf('='))] = par.slice(par.indexOf('=') + 1);
	}
	return r;
};
const cookies = () => Object.entries(tarro).map(([k, v]) => `${k}=${v}`).join('; ');

const xsrf = () => ({ 'x-xsrf-token': decodeURIComponent(tarro['XSRF-TOKEN'] ?? '') });

/** Inicia sesión con la cuenta que creó armar.sh: sin ella no se escanea. Las sesiones están en la base, así que sobrevive a los cambios. */
async function entrarAlGestor() {
	guardar(await fetch(`${GESTOR}/login`));
	const r = guardar(
		await fetch(`${GESTOR}/login`, {
			method: 'POST',
			headers: { cookie: cookies(), accept: 'application/json', 'content-type': 'application/json', ...xsrf() },
			body: JSON.stringify({ email: 'prueba@example.com', password: 'clave-de-prueba' })
		})
	);
	return r.status;
}

/** Con qué dice su página que lee (con RAD lee varios documentos a la vez) */
async function motorDeLaPagina() {
	const texto = await guardar(await fetch(`${GESTOR}/escaner`, { headers: { cookie: cookies() } })).text();
	const paralelo = Number(texto.match(/(?:&quot;|")parallel(?:&quot;|"):(\d+)/)?.[1]);
	return paralelo > 1 ? 'rad' : paralelo === 1 ? 'ocr' : `? ${texto.slice(0, 200)}`;
}
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let escaneos = 0;
async function escanear() {
	const datos = new FormData();
	datos.set('file', new File([FOTO], 'foto.png', { type: 'image/png' }));
	datos.set('tipo', 'ine');
	const r = guardar(
		await fetch(`${GESTOR}/escaner/extraer`, {
			method: 'POST',
			headers: { cookie: cookies(), accept: 'application/json', ...xsrf() },
			body: datos
		})
	);
	const cuerpo = await r.json().catch(() => ({}));
	if (r.ok) escaneos++;
	return { http: r.status, ...cuerpo };
}
const ultimaLectura = () => readFileSync(`${LECTORES}/lecturas`, 'utf8').trim().split('\n').at(-1);

// ── Los hooks y el panel ──
const token = readFileSync(`${WC}/.motor_token`, 'utf8').trim();
const hook = async (metodo, ruta, conToken = token) => {
	const r = await fetch(`${CENTRAL}/hooks/${ruta}`, { method: metodo, headers: conToken ? { 'X-Motor-Token': conToken } : {} });
	return { http: r.status, ...(await r.json()) };
};
const estado = () => hook('GET', `motor-estado?id=${ID}`);
const pedir = (motor) => hook('POST', `motor?id=${ID}&motor=${motor}`);

const clave = readFileSync(`${process.env.HOME}/code/scanner-monitor/.env`, 'utf8').match(/^ADMIN_PASSWORD=(.+)$/m)[1];
const ORIGIN = readFileSync(`${process.env.HOME}/code/scanner-monitor/.env`, 'utf8').match(/^ORIGIN=(.+)$/m)[1];
const enviar = (ruta, campos, cookie = '') =>
	fetch(PANEL + ruta, {
		method: 'POST',
		redirect: 'manual',
		headers: { origin: ORIGIN, cookie, accept: 'application/json', 'x-sveltekit-action': 'true', 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams(campos).toString()
	});
const entrada = await enviar('/login', { usuario: 'admin', contrasena: clave });
const sesion = entrada.headers.getSetCookie().find((c) => c.startsWith('sesion='))?.split(';')[0];
const moverSwitch = async (motor) => (await enviar('/dev/motor?/cambiar', { motor }, sesion)).json();
const verPanel = async () => (await fetch(`${PANEL}/dev/motor/estado`, { headers: { cookie: sesion } })).json();

/** Cuánto estuvo sin contestar el Gestor mientras corría `accion` */
async function midiendo(accion) {
	let caido = 0;
	let sigue = true;
	const reloj = (async () => {
		while (sigue) {
			const t = Date.now();
			const ok = await fetch(`${GESTOR}/up`, { signal: AbortSignal.timeout(1000) }).then((r) => r.ok, () => false);
			await espera(100);
			if (!ok) caido += Date.now() - t;
		}
	})();
	const r = await accion();
	sigue = false;
	await reloj;
	return [r, (caido / 1000).toFixed(1)];
}

const app = () => sh('docker compose ps -q app');
const base = () => sh(`docker inspect -f '{{.Id}} {{.State.StartedAt}}' $(docker compose ps -q db)`);
const huella = () => sh('sha256sum .env && git rev-parse HEAD && git status --porcelain');
const antes = { huella: huella(), base: base() };

paso('como está al empezar');
let r = await hook('GET', `motor-estado?id=${ID}`, '');
si(r.http === 500 && /token/.test(r.error), 'sin token los hooks no contestan nada', r);
r = await estado();
si(r.motor === 'rad' && !r.ocupado && !r.problemas.rad && !r.problemas.ocr && !r.cambios.length, 'lee con RAD y los dos motores están listos', r);
r = await escanear();
si(r.http === 401 || r.http === 419, 'sin cuenta no se escanea', r);
r = await entrarAlGestor();
si(r === 200, 'el Gestor deja entrar', r);
si((await motorDeLaPagina()) === 'rad', 'la página del Gestor dice lo mismo', await motorDeLaPagina());
si(sesion, 'el panel deja entrar con la cuenta que creó el instalador', entrada.status);
r = await escanear();
si(r.backend === 'rad' && ultimaLectura() === 'rad /procesa_ine/', 'un escaneo lo lee RAD', r);

paso('de RAD al OCR, desde el panel');
let sin;
[r, sin] = await midiendo(() => moverSwitch('ocr'));
si(r.type === 'success', 'el panel dice que cambió', r);
console.log(`     el escáner estuvo ${sin} s sin contestar`);
si((await motorDeLaPagina()) === 'ocr', 'la página del Gestor dice que lee con el OCR', await motorDeLaPagina());
r = await escanear();
si(r.backend === 'ocr' && ultimaLectura() === 'ocr /v1/documents/extract', 'un escaneo lo lee el OCR', r);
r = await verPanel();
si(r.estado?.motor === 'ocr' && r.estado.cambios[0].quien === 'admin' && r.estado.cambios[0].ok, 'el panel lo muestra y anota quién fue', r);

paso('desplegar el Gestor respeta el motor elegido');
await fetch(`${CENTRAL}/hooks/despliegue-${ID}`, { method: 'POST' });
await espera(1500);
r = await estado();
si(r.ocupado, 'mientras se despliega dice ocupado', r);
r = await pedir('rad');
si(!r.ok && /desplegando/.test(r.error), 'y no deja cambiar', r);
for (let i = 0; i < 180 && (await estado()).ocupado; i++) await espera(1000);
const despliegue = JSON.parse(readFileSync(`${WC}/logs/deploys.jsonl`, 'utf8').trim().split('\n').at(-1));
si(despliegue.status === 'success', 'el despliegue terminó bien', despliegue);
si((await motorDeLaPagina()) === 'ocr', 'sigue leyendo con el OCR', await motorDeLaPagina());

paso('cuando no se puede, no cambia nada');
const mismo = app();
writeFileSync(`${LECTORES}/rad_caido`, '');
r = await moverSwitch('rad');
si(r.type === 'failure' && r.data.includes('RAD no contesta'), 'RAD caído: lo dice y se queda en el OCR', r);
rmSync(`${LECTORES}/rad_caido`);
const nuevo = sh('echo "$PROJECT_ROOT"') + '/public/version-nueva.txt';
writeFileSync(nuevo, 'x');
sh('docker compose build -q app');
r = await pedir('rad');
si(!r.ok && /sin desplegar/.test(r.error), 'una versión construida y sin desplegar no se estrena por accidente', r);
rmSync(nuevo);
sh('docker compose build -q app');
si(app() === mismo, 'el contenedor es el mismo', `${mismo} → ${app()}`);

paso('del OCR a RAD, con una lectura a medias');
writeFileSync(`${LECTORES}/lento`, '6');
await motorDeLaPagina();
const lectura = escanear();
await espera(1500);
r = await pedir('rad');
const leido = await lectura;
rmSync(`${LECTORES}/lento`);
si(leido.http === 200 && leido.backend === 'ocr', 'la lectura que ya iba termina bien', leido);
si(r.ok && r.motor === 'rad', `y el cambio la espera (${r.segundos} s)`, r);
si((await motorDeLaPagina()) === 'rad', 'la página del Gestor dice que lee con RAD', await motorDeLaPagina());
r = await escanear();
si(r.backend === 'rad', 'un escaneo lo lee RAD', r);
r = await pedir('rad');
si(r.ok && r.antes === 'rad' && r.segundos <= 1, 'pedir el que ya está no lo reinicia', r);

paso('si el Gestor no arranca con el motor nuevo, regresa solo');
appendFileSync(`${WC}/docker/gestor-coopel/motor-ocr.yml`, '    command: ["false"]\n');
r = await moverSwitch('ocr');
si(r.type === 'failure' && r.data.includes('sigue leyendo con RAD'), 'lo dice', r);
execFileSync('git', ['-C', WC, 'checkout', '-q', 'docker/gestor-coopel/motor-ocr.yml']);
si((await motorDeLaPagina()) === 'rad', 'y quedó leyendo con RAD', await motorDeLaPagina());
r = await escanear();
si(r.backend === 'rad', 'y escaneando', r);

paso('con el Gestor apagado');
sh('docker compose stop app');
r = await estado();
si(r.ok && r.motor === null, 'dice que no está corriendo', r);
r = await pedir('ocr');
si(!r.ok && /no está corriendo/.test(r.error), 'y no deja cambiar', r);
sh('docker compose start app');

paso('no se perdió ni se tocó nada');
si(huella() === antes.huella, 'el código y el .env del Gestor son los mismos', `${antes.huella} → ${huella()}`);
si(base() === antes.base, 'su base nunca se reinició', `${antes.base} → ${base()}`);
const filas = Number(sh(`docker compose exec -T db sh -c 'mysql -N -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" -e "select count(*) from document_scans" 2>/dev/null'`));
si(filas === escaneos, `están los ${escaneos} escaneos`, filas);

console.log(`\n── ${pruebas} pruebas, ${mal} mal`);
process.exit(mal ? 1 : 0);
