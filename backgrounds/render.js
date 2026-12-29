import fragment from './proof.frag?raw'

import { variants } from './variants.js'

export function createBackground(canvas) {
  const gl = canvas.getContext('webgl2')
  if (!gl) return null
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
  void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
  }`)
  attach(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniform = name => gl.getUniformLocation(program,name)
  const time = uniform('t')

  const photos = ['1978.jpg','2458.jpeg','2604.jpg','3827.jpg']
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,gl.MIRRORED_REPEAT)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
  let elapsed=0, last=0, ready=false, running=false
  function draw(){
    if (!ready) return
    gl.uniform1f(time,elapsed)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  function resize(){
    const scale=Math.min(devicePixelRatio,1.5,2000/innerWidth)
    canvas.width=innerWidth*scale
    canvas.height=innerHeight*scale
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform2f(uniform('res'),canvas.width,canvas.height)
    draw()
  }

  let frame, current, loaded
  window.addEventListener('resize',resize)
  resize()
  async function show(n) {
    current=n
    const [,photo,base,ink]=variants[n]
    if (loaded !== photo) {
      const img = new Image()
      img.src='/photos/IMG_'+photos[photo]
      await img.decode()
      if (current !== n) return
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
      gl.uniform1f(uniform('aspect'),img.width/img.height)
      loaded=photo
    }
    gl.uniform1i(uniform('id'),n+1)
    for(const [key,hex] of Object.entries({base,ink}))
      gl.uniform3fv(uniform(key),hex.match(/../g).map(c=>parseInt(c,16)/255))
    ready=true
    draw()
  }
  function tick(now){
    if(!running)return
    if(now-last>=40){
      elapsed+=Math.min(60,now-last)/1000
      last=now
      draw()
    }
    frame=requestAnimationFrame(tick)
  }

  function play(value) {
    running=value
    cancelAnimationFrame(frame)
    if(running) frame=requestAnimationFrame(tick)
  }
  function destroy() {
    current=null
    play(false)
    window.removeEventListener('resize',resize)
    gl.deleteTexture(texture)
    gl.deleteProgram(program)
  }
  return {show, play, destroy}
}
