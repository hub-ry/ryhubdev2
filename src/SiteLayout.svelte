<script>
  import { onMount } from 'svelte'
  import { createBackground } from '../backgrounds/render.js'

  const preview = import.meta.env.DEV && document.querySelector('#proof')
  const comparing = import.meta.env.DEV && document.querySelector('#blocks')
  const system = matchMedia('(prefers-color-scheme: dark)')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let preference = $state('system')
  let systemDark = $state(system.matches)
  let dark = $derived(!preview && (comparing || preference === 'dark' || (preference === 'system' && systemDark)))
  let canvas = $state()
  let renderer = $state.raw(null)

  if (!preview) {
    try {
      preference = localStorage.getItem('theme') || 'system'
    } catch {}
  }

  onMount(() => {
    if (preview) return
    const syncTheme = () => systemDark = system.matches
    const syncMotion = () => renderer?.play(!motion.matches)
    system.addEventListener('change', syncTheme)
    motion.addEventListener('change', syncMotion)
    renderer = createBackground(canvas)
    syncMotion()
    return () => {
      renderer?.destroy()
      system.removeEventListener('change', syncTheme)
      motion.removeEventListener('change', syncMotion)
    }
  })

  $effect(() => {
    if (preview) return
    document.documentElement.classList.toggle('dark', dark)
    renderer?.show(dark ? 2 : 9)
    if (comparing) return
    try {
      localStorage.setItem('theme', preference)
    } catch {}
  })

  let { children, page } = $props()
  const links = ['Home', 'Blog', 'Projects', 'About']
</script>

{#if !preview}
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
{/if}

<div class="column" class:plain={!comparing && !preview}>
  <header>
    <h1>Ryan's Website</h1>
    <nav aria-label="Main navigation">
      {#each links as label, index (label)}
        {@const href = `#${label.toLowerCase()}`}
        {#if index > 0}<span aria-hidden="true">/</span>{/if}
        <a {href} aria-current={(page || '#home') === href ? 'page' : undefined}>{label}</a>
      {/each}
    </nav>
  </header>

  <main>{@render children?.()}</main>
  <footer>Created with <a href="https://svelte.dev/">Svelte</a>
    {#if !preview && !comparing}
      · <select aria-label="Color theme" bind:value={preference}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    {/if}
  </footer>
</div>

<style>
  canvas {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  select {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 0;
    cursor: pointer;
  }

  .column {
    --outer-gap: 16px;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: min(var(--column-width), calc(100% - 16px));
    position: relative;
    z-index: 1;
    margin: clamp(32px, 8vh, 80px) auto;
    padding: 24px 16px;
    background: var(--paper, rgba(243, 237, 228, 0.88));
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: var(--text, #1c1917);
    box-shadow: 0 0 48px rgba(8, 7, 7, 0.5), 0 0 0 1px rgba(243, 237, 228, 0.22);
  }

  :global(html:not(.dark)) .column.plain {
    box-shadow: 0 3px 12px rgb(45 36 25 / 22%);
  }

  .column.plain {
    background: var(--paper, #fff);
    padding: clamp(16px, 4vw, 30px);
    line-height: 1.45;
    box-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  header {
    text-align: center;
  }

  h1 {
    margin: 0;
    font: bold 36px/1.15 Arial, sans-serif;
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    margin-top: 6px;
    font: 12px/1.4 Arial, sans-serif;
    text-transform: uppercase;
    color: var(--muted, #42364f);
  }

  footer {
    margin-top: 28px;
    font: 12px/1.4 Arial, sans-serif;
    text-align: center;
    color: var(--muted, #555);
  }
</style>
