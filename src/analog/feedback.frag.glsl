#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPrev;
uniform sampler2D uCam;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform float uZoom;
uniform float uRotate;
uniform float uDecay;
uniform float uFeedback;
uniform float uCamera;
uniform float uColorRate;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 rotate2(vec2 p, float a) {
  float s = sin(a);
  float c = cos(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

vec3 rgb2yiq(vec3 c) {
  return vec3(
    dot(c, vec3(0.299, 0.587, 0.114)),
    dot(c, vec3(0.596, -0.274, -0.322)),
    dot(c, vec3(0.211, -0.523, 0.312))
  );
}

vec3 yiq2rgb(vec3 c) {
  return vec3(
    c.x + 0.956 * c.y + 0.621 * c.z,
    c.x - 0.272 * c.y - 0.647 * c.z,
    c.x - 1.106 * c.y + 1.703 * c.z
  );
}

vec3 hueDrift(vec3 c, float turns) {
  vec3 yiq = rgb2yiq(c);
  float a = turns * 6.2831853;
  float s = sin(a);
  float co = cos(a);
  vec2 iq = vec2(yiq.y * co - yiq.z * s, yiq.y * s + yiq.z * co);
  return yiq2rgb(vec3(yiq.x, iq));
}

// Analog Colorama stations: wine, oxide, amber, dirty gold, olive, dusk, faded magenta.
vec3 palette(float t) {
  t = fract(t);
  vec3 c0 = vec3(0.07, 0.04, 0.08);
  vec3 c1 = vec3(0.55, 0.08, 0.12);
  vec3 c2 = vec3(0.86, 0.28, 0.10);
  vec3 c3 = vec3(0.90, 0.70, 0.28);
  vec3 c4 = vec3(0.22, 0.52, 0.24);
  vec3 c5 = vec3(0.10, 0.22, 0.58);
  vec3 c6 = vec3(0.62, 0.18, 0.42);
  vec3 c7 = vec3(0.92, 0.84, 0.70);
  float x = t * 7.0;
  float i = floor(x);
  float f = fract(x);
  vec3 a = c0;
  vec3 b = c1;
  if (i < 0.5) { a = c0; b = c1; }
  else if (i < 1.5) { a = c1; b = c2; }
  else if (i < 2.5) { a = c2; b = c3; }
  else if (i < 3.5) { a = c3; b = c4; }
  else if (i < 4.5) { a = c4; b = c5; }
  else if (i < 5.5) { a = c5; b = c6; }
  else { a = c6; b = c7; }
  return mix(a, b, f);
}

vec3 colorize(float y, float phase) {
  float bands = floor(clamp(y, 0.0, 0.999) * 8.0) / 8.0;
  float keyed = mix(y, bands, 0.28);
  vec3 mapped = palette(keyed * 0.94 + phase);
  return mix(mapped, vec3(y * 0.85 + 0.08), 0.10);
}

vec3 samplePrev(vec2 uv) {
  vec2 px = 1.15 / uRes;
  vec3 c = texture(uPrev, uv).rgb * 0.40;
  c += texture(uPrev, uv + vec2(px.x, 0.0)).rgb * 0.15;
  c += texture(uPrev, uv - vec2(px.x, 0.0)).rgb * 0.15;
  c += texture(uPrev, uv + vec2(0.0, px.y)).rgb * 0.15;
  c += texture(uPrev, uv - vec2(0.0, px.y)).rgb * 0.15;
  return c;
}

void main() {
  vec2 uv = vUv;
  vec2 aspect = vec2(uRes.x / uRes.y, 1.0);
  vec2 p = (uv - 0.5) * aspect;

  float lfoA = sin(uTime * 0.173);
  float lfoB = sin(uTime * 0.097 + 1.4);
  float lfoC = sin(uTime * 0.061 + 0.7);
  float lfoD = sin(uTime * 0.241 + 2.2);

  // Camera-pointed-at-monitor transform: zoom-in, slow roll, wandering origin.
  float zoom = uZoom + 0.006 * lfoA;
  float ang = uRotate + 0.007 * lfoB;
  vec2 drift = 0.014 * vec2(lfoC, lfoD * 0.65);
  vec2 fuv = rotate2((uv - 0.5 - drift) * aspect, ang) / zoom;
  fuv = fuv / aspect + 0.5;

  // Occasional sync slip inside the loop, so the tunnel itself tears.
  float slipGate = step(0.982, hash21(vec2(floor(uTime * 2.4), floor(uv.y * 36.0))));
  fuv.x += slipGate * (hash21(vec2(uv.y * 18.0, uTime)) - 0.5) * 0.035;
  fuv.y += 0.0016 * sin(uv.x * 42.0 + uTime * 1.7) * lfoA;

  vec3 prev = samplePrev(fuv);
  prev = hueDrift(prev, 0.003 + 0.002 * lfoB);
  float prevY = clamp(luma(prev) * uDecay, 0.0, 0.92);

  vec3 cam = texture(uCam, uv).rgb;
  float camY = luma(cam);
  float camEdge = abs(camY - luma(texture(uCam, uv + vec2(1.6 / uRes.x, 0.0)).rgb));
  camEdge += abs(camY - luma(texture(uCam, uv + vec2(0.0, 1.6 / uRes.y)).rgb));

  // Patch oscillators: hard-ish radial rings, a slower ring bank, weak raster.
  float r = length(p);
  float rings = 0.5 + 0.5 * sin(r * 52.0 - uTime * 1.2 + lfoC * 0.8);
  float ringsHard = smoothstep(0.42, 0.58, fract(r * 9.5 - uTime * 0.18));
  float rings2 = 0.5 + 0.5 * sin(r * 18.0 + uTime * 0.4);
  float raster = 0.5 + 0.5 * sin((uv.y + 0.03 * lfoB) * 110.0);
  float osc = mix(rings, ringsHard, 0.26);
  osc = mix(osc, rings2, 0.24);
  osc = mix(osc, raster, 0.07);

  // Photo is the live camera: edges and a faint key, not a wallpaper.
  float camKey = smoothstep(0.2, 0.85, camY);
  float camSignal = clamp(camEdge * 3.4, 0.0, 1.0);
  camSignal = mix(camSignal, camY, 0.28);

  float y;
  if (uSeed > 0.5) {
    y = mix(osc, camSignal, 0.32);
  } else {
    y = mix(osc, prevY, uFeedback);
    y = mix(y, camSignal, uCamera * (0.4 + 0.6 * camKey));
    y += camEdge * 0.10;
  }

  y = clamp(y, 0.0, 1.0);
  float phase = 0.18 + uTime * uColorRate + 0.06 * lfoA;
  vec3 col = colorize(y, phase);
  vec3 camCol = colorize(camSignal, phase + 0.09);

  // Colorizer changes hue, not gain. Matching luma keeps the loop from running hot.
  col *= y / max(luma(col), 0.04);
  camCol *= camSignal / max(luma(camCol), 0.04);

  // Re-inject previous chroma and a faint camera ghost so generations smear like phosphor.
  if (uSeed < 0.5) {
    col = mix(col, prev, 0.18);
    col = mix(col, camCol, 0.035 + 0.025 * camKey);
  }

  float outY = luma(col);
  col *= clamp(y / max(outY, 0.04), 0.72, 1.18);
  col = col / (1.0 + col * 0.10);

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
