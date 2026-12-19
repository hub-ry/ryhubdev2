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
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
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

// Painterly analog colorizer: obsidian, moss, oxidized teal, ochre, rust, plum, slate.
vec3 palette(float t) {
  t = fract(t);
  vec3 c0 = vec3(0.05, 0.05, 0.06);
  vec3 c1 = vec3(0.11, 0.17, 0.15);
  vec3 c2 = vec3(0.15, 0.31, 0.28);
  vec3 c3 = vec3(0.45, 0.36, 0.20);
  vec3 c4 = vec3(0.48, 0.21, 0.15);
  vec3 c5 = vec3(0.27, 0.13, 0.25);
  vec3 c6 = vec3(0.11, 0.16, 0.30);
  vec3 c7 = vec3(0.05, 0.05, 0.06);
  float x = t * 7.0;
  float i = floor(x);
  float f = smoothstep(0.0, 1.0, fract(x));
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

vec3 samplePrev(vec2 uv) {
  vec2 px = 1.35 / uRes;
  vec3 c = texture(uPrev, clamp(uv, 0.002, 0.998)).rgb * 0.36;
  c += texture(uPrev, clamp(uv + vec2(px.x, 0.0), 0.002, 0.998)).rgb * 0.16;
  c += texture(uPrev, clamp(uv - vec2(px.x, 0.0), 0.002, 0.998)).rgb * 0.16;
  c += texture(uPrev, clamp(uv + vec2(0.0, px.y), 0.002, 0.998)).rgb * 0.16;
  c += texture(uPrev, clamp(uv - vec2(0.0, px.y), 0.002, 0.998)).rgb * 0.16;
  return c;
}

void main() {
  vec2 uv = vUv;
  vec2 aspect = vec2(uRes.x / uRes.y, 1.0);
  vec2 p = (uv - 0.5) * aspect * 2.4;

  float t = uTime * 0.042;

  // Nested domain warping: fluid, asymmetric, zero radial symmetry.
  vec2 q = vec2(
    fbm(p + vec2(0.0, 0.0) + t * vec2(0.45, -0.32)),
    fbm(p + vec2(5.2, 1.3) + t * vec2(-0.38, 0.41))
  );
  vec2 r = vec2(
    fbm(p + 2.6 * q + vec2(1.7, 9.2) + t * vec2(0.28, 0.22)),
    fbm(p + 2.6 * q + vec2(8.3, 2.8) - t * vec2(0.24, 0.35))
  );

  // Advect previous frame gently along the abstract flow field.
  vec2 flow = (r - 0.5) * 0.0040;
  vec2 fuv = (uv - 0.5) / uZoom + 0.5 - flow;

  vec3 prev = samplePrev(fuv);
  prev = hueDrift(prev, 0.0007 + 0.0005 * sin(uTime * 0.05));
  float prevY = clamp(luma(prev) * uDecay, 0.0, 0.92);

  // Live architectural camera key from /photos/IMG_1978.jpg (edges + luma structure).
  vec3 cam = texture(uCam, uv).rgb;
  float camY = luma(cam);
  float camEdge = abs(camY - luma(texture(uCam, uv + vec2(1.6 / uRes.x, 0.0)).rgb));
  camEdge += abs(camY - luma(texture(uCam, uv + vec2(0.0, 1.6 / uRes.y)).rgb));
  float camKey = smoothstep(0.18, 0.85, camY);
  float camSignal = clamp(camEdge * 3.8 + camY * 0.38, 0.0, 1.0);

  // Abstract domain-warped signal.
  float field = fbm(p + 2.8 * r);
  float ridge = 1.0 - abs(field * 2.0 - 1.0);
  float sig = smoothstep(0.18, 0.88, mix(field, ridge, 0.42));

  float y;
  if (uSeed > 0.5) {
    y = mix(sig, camSignal, 0.42);
  } else {
    y = mix(sig, prevY, uFeedback);
    y = mix(y, camSignal, uCamera * (0.45 + 0.55 * camKey));
    y += camEdge * 0.14;
  }
  y = clamp(y, 0.0, 1.0);

  float contour = floor(y * 9.0) / 9.0;
  float keyed = mix(y, contour, 0.12);
  float phase = 0.08 + uTime * uColorRate + 0.12 * q.x;
  vec3 col = palette(keyed * 0.78 + phase);
  vec3 camCol = palette(camSignal * 0.78 + phase + 0.10);

  if (uSeed < 0.5) {
    col = mix(col, prev, 0.34);
    col = mix(col, camCol, 0.07 + 0.06 * camKey);
  }

  col *= 0.86;
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
