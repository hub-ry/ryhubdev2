<script>
  import { createAnalogPatch } from './analog/patch.js'

  let canvas = $state(/** @type {HTMLCanvasElement | undefined} */ (undefined))

  $effect(() => {
    if (!canvas) return
    const patch = createAnalogPatch(canvas)
    return () => patch.destroy()
  })
</script>

<canvas
  bind:this={canvas}
  class="analog-feedback"
  aria-hidden="true"
></canvas>

<style>
  .analog-feedback {
    position: fixed;
    inset: 0;
    z-index: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
    background: #1a1210;
  }
</style>
