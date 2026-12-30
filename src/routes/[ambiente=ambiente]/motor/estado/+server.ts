import { json } from '@sveltejs/kit';
import { leerMotor } from '$lib/server/central';
import type { RequestHandler } from './$types';

// Para que la página se actualice sola cada rato
export const GET: RequestHandler = async ({ params }) => json(await leerMotor(params.ambiente));
