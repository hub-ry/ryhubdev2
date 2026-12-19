import vertSrc from './vert.glsl?raw'
import feedbackSrc from './feedback.frag.glsl?raw'
import displaySrc from './display.frag.glsl?raw'

/**
 * Analog video-synth patch knobs.
 * Internal raster is 640×480 on purpose: cheaper, and closer to a CRT camera loop.
 */
export const PATCH = {
  width: 640,
  height: 480,
  zoom: 1.0008,
  rotate: 0.0015,
  decay: 0.972,
  feedback: 0.91,
  camera: 0.16,
  colorRate: 0.020,
  chroma: 0.0016,
  scan: 0.08,
  bloom: 0.16,
  noise: 0.016,
  warmup: 120,
  cameraSrc: '/photos/IMG_1978.jpg',
}

function compile(gl, type, src) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(log || 'shader compile failed')
  }
  return shader
}

function program(gl, fragSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vertSrc)
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc)
  const prog = gl.createProgram()
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog)
    gl.deleteProgram(prog)
    throw new Error(log || 'program link failed')
  }
  return prog
}

function makeTarget(gl, w, h) {
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  return { tex, fbo }
}

function coverDraw(img, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const scale = Math.max(w / img.width, h / img.height)
  const dw = img.width * scale
  const dh = img.height * scale
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
  return canvas
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`could not load ${src}`))
    img.src = src
  })
}

function uniforms(gl, prog, names) {
  const out = {}
  for (const name of names) out[name] = gl.getUniformLocation(prog, name)
  return out
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {Partial<typeof PATCH>} [overrides]
 */
export function createAnalogPatch(canvas, overrides = {}) {
  const cfg = { ...PATCH, ...overrides }
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  })
  if (!gl) return { destroy() {}, ready: Promise.resolve(false) }

  canvas.width = cfg.width
  canvas.height = cfg.height

  const feedbackProg = program(gl, feedbackSrc)
  const displayProg = program(gl, displaySrc)
  const feedbackU = uniforms(gl, feedbackProg, [
    'uPrev', 'uCam', 'uRes', 'uTime', 'uSeed',
    'uZoom', 'uRotate', 'uDecay', 'uFeedback', 'uCamera', 'uColorRate',
  ])
  const displayU = uniforms(gl, displayProg, [
    'uFrame', 'uRes', 'uTime', 'uChroma', 'uScan', 'uBloom', 'uNoise',
  ])

  const targets = [makeTarget(gl, cfg.width, cfg.height), makeTarget(gl, cfg.width, cfg.height)]
  let ping = 0

  const camTex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, camTex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1)
  gl.texImage2D(
    gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([28, 18, 16, 255]),
  )

  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let raf = 0
  let running = false
  let destroyed = false
  let start = performance.now()
  let last = start

  function drawFeedback(time, seed) {
    const src = targets[ping]
    const dst = targets[1 - ping]
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo)
    gl.viewport(0, 0, cfg.width, cfg.height)
    gl.useProgram(feedbackProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, src.tex)
    gl.uniform1i(feedbackU.uPrev, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, camTex)
    gl.uniform1i(feedbackU.uCam, 1)
    gl.uniform2f(feedbackU.uRes, cfg.width, cfg.height)
    gl.uniform1f(feedbackU.uTime, time)
    gl.uniform1f(feedbackU.uSeed, seed ? 1 : 0)
    gl.uniform1f(feedbackU.uZoom, cfg.zoom)
    gl.uniform1f(feedbackU.uRotate, cfg.rotate)
    gl.uniform1f(feedbackU.uDecay, cfg.decay)
    gl.uniform1f(feedbackU.uFeedback, cfg.feedback)
    gl.uniform1f(feedbackU.uCamera, cfg.camera)
    gl.uniform1f(feedbackU.uColorRate, cfg.colorRate)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    ping = 1 - ping
  }

  function drawDisplay(time) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, cfg.width, cfg.height)
    gl.useProgram(displayProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, targets[ping].tex)
    gl.uniform1i(displayU.uFrame, 0)
    gl.uniform2f(displayU.uRes, cfg.width, cfg.height)
    gl.uniform1f(displayU.uTime, time)
    gl.uniform1f(displayU.uChroma, cfg.chroma)
    gl.uniform1f(displayU.uScan, cfg.scan)
    gl.uniform1f(displayU.uBloom, cfg.bloom)
    gl.uniform1f(displayU.uNoise, cfg.noise)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  function frame(now) {
    if (destroyed) return
    const time = (now - start) / 1000
    const dt = now - last
    // Keep the analog cadence closer to a camera loop than a 144 Hz shader toy.
    if (dt >= 1000 / 36 || reduced.matches) {
      last = now
      drawFeedback(time, false)
      drawDisplay(time)
    } else {
      drawDisplay(time)
    }
    if (!reduced.matches && !document.hidden) raf = requestAnimationFrame(frame)
    else running = false
  }

  function startLoop() {
    if (destroyed || running || reduced.matches || document.hidden) return
    running = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  function warmup() {
    drawFeedback(0, true)
    for (let i = 0; i < cfg.warmup; i++) drawFeedback(i / 30, false)
    drawDisplay(0)
  }

  const ready = loadImage(cfg.cameraSrc)
    .then((img) => {
      if (destroyed) return false
      const plate = coverDraw(img, cfg.width, cfg.height)
      gl.bindTexture(gl.TEXTURE_2D, camTex)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate)
      warmup()
      startLoop()
      return true
    })
    .catch(() => {
      if (destroyed) return false
      warmup()
      startLoop()
      return true
    })

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf)
      running = false
    } else {
      startLoop()
    }
  }

  function onMotion() {
    if (reduced.matches) {
      cancelAnimationFrame(raf)
      running = false
      drawDisplay((performance.now() - start) / 1000)
    } else {
      startLoop()
    }
  }

  document.addEventListener('visibilitychange', onVisibility)
  reduced.addEventListener('change', onMotion)

  return {
    ready,
    destroy() {
      destroyed = true
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisibility)
      reduced.removeEventListener('change', onMotion)
      gl.deleteTexture(camTex)
      for (const t of targets) {
        gl.deleteTexture(t.tex)
        gl.deleteFramebuffer(t.fbo)
      }
      gl.deleteProgram(feedbackProg)
      gl.deleteProgram(displayProg)
      gl.deleteVertexArray(vao)
    },
  }
}
