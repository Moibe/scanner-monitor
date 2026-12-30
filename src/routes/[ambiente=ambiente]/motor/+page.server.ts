import { fail } from '@sveltejs/kit';
import { esMotor } from '$lib/motor';
import { cambiarMotor, leerMotor, mensajeDeError } from '$lib/server/central';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => ({ lectura: await leerMotor(params.ambiente) });

export const actions: Actions = {
	cambiar: async ({ params, request, locals }) => {
		const yo = locals.usuario!;
		if (!yo.esAdmin) return fail(403, { error: 'Solo un admin puede cambiar el motor.' });
		// Llega el motor que se quiere y no «el otro»: dos clics, o dos personas a la vez, no lo regresan por accidente
		const motor = (await request.formData()).get('motor');
		if (!esMotor(motor)) return fail(400, { error: 'El motor es rad u ocr.' });
		try {
			return { cambio: await cambiarMotor(params.ambiente, motor, yo.usuario) };
		} catch (e) {
			return fail(502, { error: mensajeDeError(e) });
		}
	}
};
