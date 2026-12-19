#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uFrame;
uniform vec2 uRes;
uniform float uTime;
uniform float uChroma;
uniform float uScan;
uniform float uBloom;
uniform float uNoise;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 sampleFrame(vec2 uv) {
  return texture(uFrame, clamp(uv, 0.001, 0.999)).rgb;
}

void main() {
  vec2 uv = vUv;

  // Very mild CRT bow.
  vec2 vc = uv * 2.0 - 1.0;
  uv += vc * dot(vc, vc) * 0.010;

  // Gentle analog horizontal drift, no distracting screen-wide snaps.
  float wave = sin(uv.y * 22.0 + uTime * 0.36) * 0.0008;
  wave += sin(uv.y * 7.0 - uTime * 0.16) * 0.0005;
  uv.x += wave;

  float chroma = uChroma * (1.0 + 0.2 * sin(uTime * 0.25));
  vec3 col;
  col.r = sampleFrame(uv + vec2(chroma, 0.0003)).r;
  col.g = sampleFrame(uv).g;
  col.b = sampleFrame(uv - vec2(chroma * 1.1, 0.0002)).b;

  vec2 px = 1.6 / uRes;
  vec3 bloom = sampleFrame(uv + vec2(px.x, 0.0));
  bloom += sampleFrame(uv - vec2(px.x, 0.0));
  bloom += sampleFrame(uv + vec2(0.0, px.y));
  bloom += sampleFrame(uv - vec2(0.0, px.y));
  bloom *= 0.25;
  col += max(bloom - 0.36, 0.0) * uBloom;

  float scan = 1.0 - uScan * (0.5 + 0.5 * sin(uv.y * uRes.y * 3.14159265));
  col *= scan;

  float vig = 1.0 - 0.30 * dot(vc, vc);
  col *= vig;

  float n = hash21(uv * uRes * 1.3 + uTime * 15.0) - 0.5;
  col += n * uNoise;

  // Subtle warm phosphor grade.
  col = mix(col, col * vec3(1.03, 0.99, 0.95), 0.3);
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
