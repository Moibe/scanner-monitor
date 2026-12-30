// webhook-central es quien de verdad cambia el motor del Gestor (scripts/motor.sh); este panel solo se lo pide por sus hooks. Solo corre en el
// servidor de SvelteKit: el token del switch nunca llega al navegador.
import { env } from '$env/dynamic/private';
import type { Ambiente } from '$lib/ambientes';
import type { EstadoMotor, LecturaMotor, Motor } from '$lib/motor';

/** Falla con un mensaje que ya se puede mostrar en pantalla. */
class ErrorCentral extends Error {}

export function mensajeDeError(e: unknown) {
	if (e instanceof ErrorCentral) return e.message;
	console.error('[central]', e);
	return 'Algo falló al hablar con webhook-central. Revisa el log del panel.';
}

// El .env dice qué app de webhook-central es el Gestor de cada ambiente
const VARIABLE: Record<Ambiente, string> = { dev: 'GESTOR_DEV' };

type Opciones = { metodo: 'GET' | 'POST'; espera: number; lento: string; query?: Record<string, string>; quien?: string };

async function pedir<T>(ambiente: Ambiente, hook: string, { metodo, espera, lento, query, quien }: Opciones): Promise<T> {
	const base = (env.CENTRAL_URL ?? '').trim().replace(/\/+$/, '');
	const token = (env.MOTOR_TOKEN ?? '').trim();
	const id = (env[VARIABLE[ambiente]] ?? '').trim();
	if (!base || !token || !id) throw new ErrorCentral(`Falta CENTRAL_URL, MOTOR_TOKEN o ${VARIABLE[ambiente]} en el .env del panel.`);

	let res: Response;
	let cuerpo: { ok?: boolean; error?: string } | null = null;
	try {
		res = await fetch(`${base}/hooks/${hook}?${new URLSearchParams({ id, ...query })}`, {
			method: metodo,
			headers: { 'X-Motor-Token': token, ...(quien ? { 'X-Motor-Quien': encodeURIComponent(quien) } : {}) },
			signal: AbortSignal.timeout(espera)
		});
		const texto = await res.text();
		if (texto.startsWith('{')) cuerpo = JSON.parse(texto);
	} catch (e) {
		if (e instanceof DOMException && e.name === 'TimeoutError') throw new ErrorCentral(lento);
		console.error('[central] sin conexión', base, e);
		throw new ErrorCentral('No se pudo hablar con webhook-central. ¿Está arriba?');
	}

	if (cuerpo?.ok) return cuerpo as T;
	if (cuerpo?.error) throw new ErrorCentral(cuerpo.error);
	if (res.status === 404) throw new ErrorCentral('webhook-central todavía no tiene el switch: falta desplegarlo.');
	throw new ErrorCentral(`webhook-central respondió algo que no esperábamos (${res.status}).`);
}

/** Con qué lee el Gestor ahora, o por qué no se pudo saber. */
export async function leerMotor(ambiente: Ambiente): Promise<LecturaMotor> {
	try {
		const estado = await pedir<EstadoMotor>(ambiente, 'motor-estado', {
			metodo: 'GET',
			espera: 20_000,
			lento: 'webhook-central tardó demasiado en decir con qué lee el Gestor.'
		});
		return { estado, error: null };
	} catch (e) {
		return { estado: null, error: mensajeDeError(e) };
	}
}

/** Pide el cambio y espera a que termine. Suele tardar segundos; con una lectura a medias o si hay que regresar, varios minutos. */
export const cambiarMotor = (ambiente: Ambiente, motor: Motor, quien: string) =>
	pedir<{ motor: Motor; antes: Motor; segundos: number }>(ambiente, 'motor', {
		metodo: 'POST',
		espera: 290_000,
		lento: 'El cambio está tardando más de lo normal y sigue en marcha en el servidor. Esta página lo muestra en cuanto termine.',
		query: { motor },
		quien
	});
