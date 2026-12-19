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

  // Mild CRT bow, not a fisheye toy.
  vec2 vc = uv * 2.0 - 1.0;
  uv += vc * dot(vc, vc) * 0.018;

  // Horizontal hold: slow wave plus rare line tears.
  float wave = sin(uv.y * 38.0 + uTime * 1.35) * 0.0018;
  wave += sin(uv.y * 9.0 - uTime * 0.55) * 0.0011;
  float tearLine = step(0.991, hash21(vec2(floor(uTime * 1.8), floor(uv.y * 52.0))));
  float tear = tearLine * (hash21(vec2(uv.y * 11.0, floor(uTime * 8.0))) - 0.5) * 0.024;
  uv.x += wave + tear;
  uv.y += 0.0012 * sin(uTime * 0.33);

  float chroma = uChroma * (1.0 + 0.25 * sin(uTime * 0.27));
  vec3 col;
  col.r = sampleFrame(uv + vec2(chroma, 0.0004)).r;
  col.g = sampleFrame(uv).g;
  col.b = sampleFrame(uv - vec2(chroma * 1.15, 0.0003)).b;

  vec2 px = 1.6 / uRes;
  vec3 bloom = sampleFrame(uv + vec2(px.x, 0.0));
  bloom += sampleFrame(uv - vec2(px.x, 0.0));
  bloom += sampleFrame(uv + vec2(0.0, px.y));
  bloom += sampleFrame(uv - vec2(0.0, px.y));
  bloom *= 0.25;
  col += max(bloom - 0.42, 0.0) * uBloom;

  float scan = 1.0 - uScan * (0.5 + 0.5 * sin(uv.y * uRes.y * 3.14159265));
  col *= scan;

  float vig = 1.0 - 0.26 * dot(vc, vc);
  col *= vig;

  float n = hash21(uv * uRes * 1.3 + uTime * 19.0) - 0.5;
  col += n * uNoise;

  // Warm phosphor lift so the field never goes digital-black.
  col = mix(col, col * vec3(1.04, 0.98, 0.92), 0.35);
  col = pow(max(col, 0.0), vec3(0.96));

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
