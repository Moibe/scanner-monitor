/** Con qué lee los documentos el Gestor: RAD (document_ai) o el OCR de antes (OCR Back). */
export type Motor = 'rad' | 'ocr';

/** `a` y `con` traen el artículo ya puesto: «cambiar al OCR», «lee con RAD». */
export const MOTORES: Record<Motor, { nombre: string; a: string; con: string; detalle: string }> = {
	rad: { nombre: 'RAD', a: 'a RAD', con: 'con RAD', detalle: 'Google Document AI. Cobra por página.' },
	ocr: { nombre: 'OCR', a: 'al OCR', con: 'con el OCR', detalle: 'OCR Back, en el servidor de CSI.' }
};

export const esMotor = (valor: unknown): valor is Motor => valor === 'rad' || valor === 'ocr';

export type Cambio = {
	/** ISO, en UTC */
	fecha: string;
	de: Motor;
	a: Motor;
	quien: string;
	ok: boolean;
	segundos: number;
	error: string | null;
};

/** Lo que contesta el hook «motor-estado» de webhook-central (scripts/motor.sh). */
export type EstadoMotor = {
	/** null: el Gestor no está corriendo */
	motor: Motor | null;
	/** se está desplegando o cambiando de motor */
	ocupado: boolean;
	/** por qué no se puede leer con cada uno; null si está listo */
	problemas: Record<Motor, string | null>;
	/** los últimos, del más nuevo al más viejo */
	cambios: Cambio[];
	/** solo lo pone scripts/central-de-prueba.mjs */
	simulado?: boolean;
};

export type LecturaMotor = { estado: EstadoMotor; error: null } | { estado: null; error: string };
