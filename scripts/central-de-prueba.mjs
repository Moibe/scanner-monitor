// webhook-central de mentira, para desarrollar el panel sin tocar el servidor: contesta lo mismo que scripts/motor.sh.
//
//   npm run central              y, en otra terminal, npm run dev (con el .env igual a .env.example)
//   npm run central -- <caso>    para ver lo que casi no pasa: ocr-caido, rad-caido, apagado, ocupado, falla
//
import { createServer } from 'node:http';

const caso = process.argv[2] ?? '';
const puerto = Number(process.env.PUERTO ?? 18090);
const TOKEN = 'prueba';
const NOMBRE = { rad: 'RAD', ocr: 'el OCR' };
const problemas = {
	rad: caso === 'rad-caido' ? 'RAD no contesta' : null,
	ocr: caso === 'ocr-caido' ? 'el OCR no contesta' : null
};
let motor = caso === 'apagado' ? null : 'rad';
let ocupado = caso === 'ocupado';
const cambios = [];

createServer(async (req, res) => {
	const { pathname, searchParams } = new URL(req.url, 'http://central');
	const contestar = (codigo, cuerpo) => {
		res.writeHead(codigo, { 'Content-Type': 'application/json' });
		res.end(JSON.stringify(cuerpo));
	};
	const falla = (error) => contestar(500, { ok: false, error });
	const pedido = searchParams.get('motor');

	if (!['GET /hooks/motor-estado', 'POST /hooks/motor'].includes(`${req.method} ${pathname}`)) return contestar(404, {});
	if (req.headers['x-motor-token'] !== TOKEN) return falla('El token del switch no coincide con el del servidor.');
	if (req.method === 'GET') return contestar(200, { ok: true, simulado: true, motor, ocupado, problemas, cambios: cambios.slice(0, 10) });
	if (!(pedido in NOMBRE)) return falla('El motor es rad u ocr.');
	if (ocupado) return falla('El Gestor se está desplegando o cambiando de motor. Intenta en un momento.');
	if (!motor) return falla('No se cambió nada: el Gestor no está corriendo. Enciéndelo primero desde webhook-central.');
	if (motor === pedido) return contestar(200, { ok: true, motor, antes: motor, segundos: 0 });
	if (problemas[pedido]) return falla(`No se cambió nada: ${problemas[pedido]}.`);

	ocupado = true;
	await new Promise((listo) => setTimeout(listo, 2500));
	ocupado = false;
	const de = motor;
	const error = caso === 'falla' ? `El Gestor no arrancó con ${NOMBRE[pedido]}; sigue leyendo con ${NOMBRE[de]}.` : null;
	const quien = decodeURIComponent(req.headers['x-motor-quien'] ?? '');
	cambios.unshift({ fecha: new Date().toISOString(), de, a: pedido, quien, ok: !error, segundos: 2, error });
	if (error) return falla(`${error} El detalle está en el servidor, en webhook-central/logs/motor.log.`);
	motor = pedido;
	contestar(200, { ok: true, motor, antes: de, segundos: 2 });
}).listen(puerto, '127.0.0.1', () => console.log(`Central de prueba en http://127.0.0.1:${puerto}${caso ? ` · caso ${caso}` : ''}`));
