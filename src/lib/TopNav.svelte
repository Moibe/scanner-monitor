<script lang="ts">
	// Barra superior blanca, como la de NexusDoc / nexus-monitor: la marca, los ambientes del Gestor y, a la derecha, la cuenta.
	import { page } from '$app/state';
	import CircleUserRound from '@lucide/svelte/icons/circle-user-round';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ScanEye from '@lucide/svelte/icons/scan-eye';
	import { AMBIENTES } from '$lib/ambientes';

	let { usuario }: { usuario: string } = $props();
</script>

<header class="topnav">
	<a href="/" class="brand" aria-label="Inicio">
		<span class="brand-ico" aria-hidden="true"><ScanEye size={20} strokeWidth={2} /></span>
		<span class="brand-info">
			<span class="brand-title">Scanner Monitor</span>
			<span class="brand-sub">Gestor Coopel</span>
		</span>
	</a>

	<nav class="ambientes" aria-label="Ambiente">
		{#each AMBIENTES as a (a.id)}
			<a href="/{a.id}/motor" class="item" aria-current={page.params.ambiente === a.id ? 'page' : undefined}>{a.etiqueta}</a>
		{/each}
	</nav>

	<div class="cuenta">
		<a href="/mi-cuenta" class="item" title="Mi cuenta" aria-current={page.url.pathname === '/mi-cuenta' ? 'page' : undefined}>
			<CircleUserRound size={16} aria-hidden="true" />
			<span class="texto">{usuario}</span>
		</a>
		<form method="POST" action="/logout">
			<button type="submit" class="item salir" aria-label="Salir">
				<LogOut size={16} aria-hidden="true" />
				<span class="texto">Salir</span>
			</button>
		</form>
	</div>
</header>

<style>
	.topnav {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 9;
		box-sizing: border-box;
		height: var(--topnav-height);
		padding: 0 1.5rem;
		display: flex;
		align-items: center;
		background: var(--card);
		border-bottom: 1px solid var(--border);
		user-select: none;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		color: var(--foreground);
		text-decoration: none;
		border-radius: 10px;
	}
	.brand-ico {
		width: 36px;
		height: 36px;
		border-radius: 10px;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.brand-info {
		display: flex;
		flex-direction: column;
		gap: 2px;
		white-space: nowrap;
	}
	.brand-title {
		font-size: 0.95rem;
		font-weight: 600;
		letter-spacing: -0.005em;
	}
	.brand-sub {
		font-size: 0.72rem;
		font-weight: 500;
		color: var(--muted-foreground);
	}
	.ambientes {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		height: 32px;
		margin-left: 1.5rem;
		padding-left: 1.5rem;
		border-left: 1px solid var(--border);
	}
	.cuenta {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.item {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.55rem 0.8rem;
		border: 1px solid transparent;
		border-radius: 8px;
		background: transparent;
		color: var(--foreground);
		font: inherit;
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
		transition: background 0.15s ease;
	}
	.item:hover {
		background: var(--muted);
	}
	.item[aria-current='page'] {
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.salir {
		border-color: var(--border);
		background: var(--card);
	}
	@media (max-width: 680px) {
		.topnav {
			padding: 0 0.75rem;
		}
		.brand-info,
		.texto {
			display: none;
		}
		.ambientes {
			margin-left: 0.75rem;
			padding-left: 0.75rem;
		}
	}
</style>
