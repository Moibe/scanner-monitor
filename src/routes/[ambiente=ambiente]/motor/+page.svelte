<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Table from '$lib/components/ui/table';
	import { MOTORES, type LecturaMotor, type Motor } from '$lib/motor';
	import type { PageProps, SubmitFunction } from './$types';

	let { data }: PageProps = $props();

	// `consultar` lo reemplaza cada rato sin recargar la página
	let lectura: LecturaMotor = $derived(data.lectura);
	let cambiandoA = $state<Motor | null>(null);
	/** Cómo salió el último intento hecho desde aquí */
	let aviso = $state<{ mal: boolean; texto: string } | null>(null);
	let sinConexion = $state(false);

	const estado = $derived(lectura.estado);
	const destino = $derived<Motor>(estado?.motor === 'rad' ? 'ocr' : 'rad');
	/** El lado en el que se dibuja el switch: mientras cambia, ya en el nuevo */
	const lado = $derived(cambiandoA ?? estado?.motor ?? 'rad');
	/** Por qué no se puede mover ahora; vacío si se puede */
	const bloqueo = $derived.by(() => {
		if (!estado) return '';
		if (estado.ocupado) return 'El Gestor se está desplegando o cambiando de motor. En cuanto termine, el switch se vuelve a activar.';
		if (!estado.motor) return 'El Gestor no está corriendo. Enciéndelo desde webhook-central.';
		const problema = estado.problemas[destino];
		return problema ? `Por ahora no se puede cambiar ${MOTORES[destino].a}: ${problema}.` : '';
	});

	async function consultar() {
		const r = await fetch(`${page.url.pathname}/estado`).catch(() => null);
		const nueva: LecturaMotor | null = r?.ok ? await r.json().catch(() => null) : null;
		sinConexion = !nueva;
		if (!nueva) return;
		// Hubo otro cambio después del intento de aquí: su aviso ya no describe lo que se ve
		if (nueva.estado?.cambios[0]?.fecha !== estado?.cambios[0]?.fecha) aviso = null;
		lectura = nueva;
	}

	// Otra persona puede cambiarlo, o un motor dejar de contestar
	$effect(() => {
		const reloj = setInterval(() => !cambiandoA && !document.hidden && consultar(), estado?.ocupado ? 3_000 : 20_000);
		return () => clearInterval(reloj);
	});

	const cambiar: SubmitFunction = () => {
		cambiandoA = destino;
		aviso = null;
		return async ({ result, update }) => {
			if (result.type === 'redirect') return update(); // se acabó la sesión: al login
			await consultar();
			if (result.type === 'success' && result.data) {
				const { motor, antes, segundos } = result.data.cambio;
				const con = MOTORES[motor].con;
				aviso = { mal: false, texto: motor === antes ? `El escáner ya leía ${con}.` : `Listo: el escáner ya lee ${con}. Tardó ${segundos} s.` };
			} else {
				const texto = result.type === 'failure' ? result.data?.error : undefined;
				aviso = { mal: true, texto: texto ?? 'Se cortó la conexión con el panel antes de saber cómo terminó. Aquí abajo se ve cómo quedó.' };
			}
			cambiandoA = null;
		};
	};

	const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
	const cuando = new Intl.DateTimeFormat('es-MX', {
		day: 'numeric',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		timeZone: 'America/Mexico_City'
	});
</script>

<svelte:head><title>Motor de lectura · Scanner Monitor</title></svelte:head>
<svelte:document onvisibilitychange={() => !cambiandoA && !document.hidden && consultar()} />

{#snippet tarjeta(motor: Motor)}
	{@const problema = estado?.problemas[motor]}
	{@const enUso = estado?.motor === motor}
	<div class="motor" class:elegido={lado === motor && (!!estado?.motor || !!cambiandoA)}>
		<span class="text-xl font-semibold">{MOTORES[motor].nombre}</span>
		<span class="situacion">
			{#if cambiandoA}
				{cambiandoA === motor ? 'Cambiando…' : 'Dejando de usarse'}
			{:else if !estado?.motor}
				—
			{:else if enUso}
				<i class:bien={!problema} class:mal={problema}></i>{problema ? `En uso, pero ${problema}` : 'Leyendo ahora'}
			{:else}
				<i class:ojo={problema}></i>{problema ? mayuscula(problema) : 'Listo para usarse'}
			{/if}
		</span>
		<span class="text-xs text-muted-foreground">{MOTORES[motor].detalle}</span>
	</div>
{/snippet}

<div class="flex max-w-4xl flex-col gap-6 py-2">
	<div class="flex flex-col gap-1">
		<h1 class="text-2xl font-semibold">Motor de lectura</h1>
		<p class="text-sm text-muted-foreground">Con qué lee los documentos el escáner del Gestor Coopel.</p>
	</div>

	{#if estado?.simulado}
		<p class="franja ojo">Central de prueba: aquí el switch no toca nada del servidor.</p>
	{/if}

	<Card.Root>
		<Card.Content class="flex flex-col gap-5">
			{#if estado}
				<form method="POST" action="?/cambiar" class="lados" use:enhance={cambiar}>
					<input type="hidden" name="motor" value={destino} />
					{@render tarjeta('rad')}
					<button
						type="submit"
						class="switch"
						role="switch"
						aria-checked={lado === 'ocr'}
						aria-label="Leer con el OCR en lugar de RAD"
						title={bloqueo || cambiandoA ? undefined : `Cambiar ${MOTORES[destino].a}`}
						disabled={!!bloqueo || !!cambiandoA}
					>
						<span class="perilla">
							{#if cambiandoA}<LoaderCircle class="size-5 animate-spin" aria-hidden="true" />{/if}
						</span>
					</button>
					{@render tarjeta('ocr')}
				</form>

				<div aria-live="polite">
					{#if cambiandoA}
						<p class="text-sm">Cambiando {MOTORES[cambiandoA].a}. El escáner vuelve a contestar en unos segundos.</p>
					{:else if aviso}
						<p class="franja" class:mal={aviso.mal} class:bien={!aviso.mal}>
							{#if aviso.mal}<CircleAlert class="mt-0.5 size-4 shrink-0" />{:else}<CircleCheck class="mt-0.5 size-4 shrink-0" />{/if}
							{aviso.texto}
						</p>
					{:else if bloqueo}
						<p class="franja ojo"><CircleAlert class="mt-0.5 size-4 shrink-0" />{bloqueo}</p>
					{:else}
						<p class="text-sm text-muted-foreground">
							Al cambiar, el escáner deja de contestar unos segundos. Quien esté escaneando justo entonces puede tener que repetir la foto.
						</p>
					{/if}
				</div>
			{:else}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="franja mal grow" role="alert"><CircleAlert class="mt-0.5 size-4 shrink-0" />{lectura.error}</p>
					<Button variant="outline" onclick={consultar}>Volver a preguntar</Button>
				</div>
			{/if}
			{#if sinConexion}
				<p class="text-sm text-destructive">Este panel no contesta. Lo que se ve puede estar atrasado.</p>
			{/if}
		</Card.Content>
	</Card.Root>

	{#if estado}
		<Card.Root>
			<Card.Header><Card.Title>Últimos cambios</Card.Title></Card.Header>
			<Card.Content>
				{#if estado.cambios.length}
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head>Cuándo</Table.Head>
								<Table.Head>Cambio</Table.Head>
								<Table.Head>Quién</Table.Head>
								<Table.Head>Resultado</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each estado.cambios as c, i (i)}
								<Table.Row>
									<Table.Cell>{cuando.format(new Date(c.fecha))}</Table.Cell>
									<Table.Cell class="font-medium">{MOTORES[c.de].nombre} → {MOTORES[c.a].nombre}</Table.Cell>
									<Table.Cell>{c.quien || '—'}</Table.Cell>
									<Table.Cell class="whitespace-normal">
										{#if c.ok}Listo en {c.segundos} s{:else}<span class="text-destructive">{c.error}</span>{/if}
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				{:else}
					<p class="text-sm text-muted-foreground">Todavía no se ha cambiado desde aquí.</p>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</div>

<style>
	.lados {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 1.25rem;
	}
	.motor {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		height: 100%;
		box-sizing: border-box;
		padding: 1.1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: 0.75rem;
		color: var(--muted-foreground);
		transition:
			background 0.2s ease,
			border-color 0.2s ease;
	}
	.motor.elegido {
		border-color: var(--primary);
		background: var(--primary-bg);
		color: var(--foreground);
	}
	.situacion {
		font-size: 0.875rem;
		font-weight: 500;
	}
	.situacion i {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-right: 0.45rem;
		border-radius: 999px;
		background: #94a3b8;
	}
	.situacion i.bien {
		background: var(--bien);
	}
	.situacion i.ojo {
		background: var(--ojo);
	}
	.situacion i.mal {
		background: var(--destructive);
	}

	/* Los dos lados son válidos: ninguno se pinta de «apagado» */
	.switch {
		width: 6rem;
		height: 3.25rem;
		padding: 0.25rem;
		border: none;
		border-radius: 999px;
		background: var(--primary);
		cursor: pointer;
		transition: opacity 0.15s ease;
	}
	.switch:hover:enabled {
		opacity: 0.9;
	}
	.switch:focus-visible {
		outline: 3px solid var(--ring);
		outline-offset: 2px;
	}
	.switch:disabled {
		cursor: not-allowed;
	}
	.switch:disabled:not(:has(.animate-spin)) {
		background: #cbd5e1;
	}
	.perilla {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 999px;
		background: #fff;
		color: var(--primary);
		box-shadow: 0 1px 3px rgba(15, 23, 42, 0.3);
		transition: transform 0.25s ease;
	}
	.switch[aria-checked='true'] .perilla {
		transform: translateX(2.75rem);
	}

	.franja {
		display: flex;
		gap: 0.6rem;
		padding: 0.7rem 0.9rem;
		border-radius: 0.6rem;
		font-size: 0.875rem;
		--tono: var(--bien);
		border: 1px solid color-mix(in srgb, var(--tono) 35%, var(--border));
		background: color-mix(in srgb, var(--tono) 7%, var(--card));
	}
	.franja.ojo {
		--tono: var(--ojo);
	}
	.franja.mal {
		--tono: var(--destructive);
	}
	.franja :global(svg) {
		color: var(--tono);
	}

	@media (max-width: 680px) {
		.lados {
			grid-template-columns: 1fr;
			justify-items: center;
		}
		.motor {
			width: 100%;
			height: auto;
		}
		/* Apilados, el switch va de arriba a abajo */
		.switch {
			rotate: 90deg;
			margin: 1.25rem 0;
		}
	}
</style>
