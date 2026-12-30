// Los ambientes del Gestor Coopel que se operan desde aquí. Hoy solo existe Dev; para sumar otro van aquí su renglón y, en el .env, su
// GESTOR_<ID> (ver lib/server/central.ts). El ambiente viaja en la URL (/dev/motor), como en nexus-monitor: siempre está a la vista y una
// pestaña vieja no actúa sobre otro sin que se note.
export type Ambiente = 'dev';

export const AMBIENTES: { id: Ambiente; etiqueta: string }[] = [{ id: 'dev', etiqueta: 'Dev' }];

export const esAmbiente = (valor: string): valor is Ambiente => AMBIENTES.some((a) => a.id === valor);
