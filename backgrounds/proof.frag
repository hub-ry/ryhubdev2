#version 300 es
precision highp float;
uniform vec2 res;
uniform float t, aspect;
uniform int id;
uniform vec3 base,ink;
uniform sampler2D photo;
out vec4 color;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float light(vec2 p){
  return dot(texture(photo,p/vec2(aspect,1.)*min(1.,aspect*res.y/res.x)+.5).rgb,vec3(.3,.6,.1));
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*res)/res.y;
  float a=t*.12;
  p+=.025*vec2(cos(a),sin(a*.8));
  float r=length(p),x=p.x,y=p.y;
  float g=hash(gl_FragCoord.xy+floor(t*6.));
  float h=hash(gl_FragCoord.xy);
  float n=noise(p*4.+a*.3)*.56+noise(p*10.-a*.4)*.26+noise(p*25.)*.12+noise(p*90.)*.06;
  float l=light(vec2(x,y+.28*x)),v=0.;
  if(id==1) v=.13+1.3*l*l+.45*pow(abs(x),3.);
  if(id==2) v=.82-smoothstep(.05,.73,light(p.yx))*.72;
  if(id==3) v=.12+.6*step(.42,l+.24*(h-.5));
  if(id==4) v=.11+.35*l+.8*exp(-8.*abs(x+.48*y-.16*sin(a)-.52));
  if(id==5) v=.08+.68*light(vec2(x+y*.35,.5*y)+.22*n)*n*2.;
  if(id==6){
    vec2 q=p+vec2(n-.5,noise(p*4.+3.1)-.5)*.085;
    vec2 u1=mat2(.85,-.52,.52,.85)*(q-vec2(-.55,.18));
    float d1=length(u1*vec2(1.,2.2))-.24;
    float d2=abs(length(q-vec2(-.48,-.24))-.18)-.028;
    float sx=.54+.10*sin(q.y*4.2+a*.35)+(n-.5)*.08;
    float sw=.085+.065*sin(q.y*6.5-a*.25);
    float ty=abs(q.y)*1.9;
    float d3=abs(q.x-sx)-sw+ty*ty*ty*.14;
    float d=min(d1,min(d2,d3));
    float rim=exp(-abs(d)*19.);
    float halo=exp(-max(d,0.)*5.5)*(.42+.58*n);
    float inside=1.-smoothstep(-.015,.015,d);
    float etch=abs(light(p+vec2(.014,.01))-light(p-vec2(.014,.01)))*4.2;
    float body=inside*(.24+.56*light(p+vec2(d,-d)*1.5)+etch*.35);
    float fog=l*.20*smoothstep(.22,.76,abs(x));
    v=clamp(rim*.92+halo*.48+body+fog+(g-.5)*.17,0.,1.);
  }
  // Cyanotype Margin | 0 | #ebe6da | #163a63
  if(id==7){
    float w = noise(p*3.1 + vec2(a*0.04, -a*0.03))*0.55 + noise(p*7.4 - n*1.3)*0.45;
    vec2 q = vec2(abs(x) - 0.46 + 0.05*sin(a*0.35 + y*2.0), y*0.92 + x*0.24) + 0.05*(w - 0.5);
    v = clamp(smoothstep(0.24, 0.74, abs(x) - 0.08*x + 0.42*w - 0.18) * smoothstep(0.18, 0.82, 1.0 - mix(light(q), light(q*1.25 - vec2(0.05, 0.03)), 0.35)*0.85 + 0.16*w) + (g - 0.5)*0.07, 0.0, 1.0);
  }

  // Salt Print Fog | 1 | #eee8da | #524337
  if(id==8){
    float f = noise(p*2.4 + vec2(a*0.035, -0.02*sin(a*0.25)))*0.65 + n*0.35;
    vec2 q = vec2(x*0.85 + 0.14*f - 0.07, y*0.88 + 0.08*noise(p*3.8 + vec2(0.0, a*0.02)));
    v = clamp(smoothstep(0.22, 0.88, abs(x) + 0.36*f - 0.14) * (1.0 - (0.55*light(q) + 0.45*light(q + vec2(0.04, -0.025))))*0.68 * smoothstep(0.25, 0.85, f + 0.2) + (g - 0.5)*0.06, 0.0, 1.0);
  }

  // Wet Collodion Spill | 2 | #181716 | #dad2c2
  if(id==9){
    float w = noise(p*2.3 + vec2(-a*0.025, a*0.03) + 0.65*vec2(n, noise(p*4.8)));
    float pour = smoothstep(0.36, 0.58, abs(x) + 0.11*x - 0.35*x*y + 0.42*w - 0.18);
    v = clamp(pour * (0.12 + 0.78*smoothstep(0.18, 0.85, light(vec2(x - (x > 0.0 ? 0.38 : -0.44), y*0.9 + 0.04*sin(a*0.3)) + 0.04*(w - 0.5))*0.9 + 0.22*w)) + pour*(1.0 - pour)*(0.56 + 0.7*n) + (g - 0.5)*0.08, 0.0, 1.0);
  }

  // Raking Plaster | 3 | #eee9df | #282420
  if(id==10){
    vec2 q = vec2(x*0.92 + 0.05*n, y*0.92 - 0.04*n), d = vec2(0.018, -0.013) + 0.004*vec2(cos(a*0.3), sin(a*0.3));
    float w = noise(p*6.8 + n*1.5)*0.5 + noise(p*2.6 - vec2(a*0.03, a*0.02))*0.5;
    v = clamp(smoothstep(0.24, 0.76, abs(x) + 0.22*x*y + 0.45*w - 0.16) * smoothstep(0.12, 0.88, (light(q - d) - light(q + d))*2.4 + (1.0 - light(q))*0.55 + 0.32*w) + (g - 0.5)*0.07, 0.0, 1.0);
  }

  // Bromoil Ink | 2 | #e9e0d1 | #1f1714
  if(id==11){
    float k = noise(p*8.5 + vec2(n*1.4, -a*0.03))*0.55 + noise(p*2.7 + vec2(a*0.025, 0.04*sin(a*0.3)))*0.45;
    float m = smoothstep(0.22, 0.72, abs(x) - 0.06*x + 0.34*k - 0.16);
    v = clamp(m * (smoothstep(0.28, 0.74, (1.0 - light(vec2(x + (x < 0.0 ? 0.40 : -0.36), y*0.86 - 0.03) + 0.05*(k - 0.5)))*0.78 + 0.42*k - 0.12) + (g - 0.45)*0.18), 0.0, 1.0);
  }

  // Verdigris Overcast | 0 | #e7eae2 | #2c4b43
  if(id==12){
    vec2 dr = vec2(0.022*sin(a*0.38 + y*2.4), a*0.02);
    float w = noise(p*2.6 - dr)*0.6 + n*0.4;
    v = clamp(smoothstep(0.28, 0.84, abs(x) + 0.16*y + 0.34*w - 0.12) * smoothstep(0.24, 0.86, (1.0 - light(vec2(x*0.82, y*0.86) + dr + 0.05*(w - 0.5)))*0.72 + 0.22*w)*0.68 + (g - 0.5)*0.05, 0.0, 1.0);
  }

  // Carbon Ghost | 3 | #16181c | #cbd2da
  if(id==13){
    float cl = noise(p*2.1 + vec2(a*0.032, -a*0.018))*0.6 + n*0.4;
    vec2 q = p*0.95 + 0.03*vec2(cl - 0.5, n - 0.5);
    v = clamp(smoothstep(0.26, 0.78, abs(x) + 0.10*x + 0.42*cl - 0.18) * smoothstep(0.14, 0.82, abs(light(q) - light(q + vec2(0.015, 0.013)))*3.4 + light(q - vec2(0.08, -0.04))*0.35 + 0.15*cl) + (g - 0.5)*0.07, 0.0, 1.0);
  }

  // Ochre Caustic | 1 | #f0e6d0 | #7e4418
  if(id==14){
    float c = 0.6*(1.0 - abs(2.0*noise(p*3.6 + vec2(n*1.2, a*0.055)) - 1.0)) + 0.4*(1.0 - abs(2.0*noise(p*5.4 - vec2(a*0.04, n*1.1)) - 1.0));
    float m = smoothstep(0.22, 0.76, abs(x) - 0.25*x*y + 0.36*n - 0.12);
    v = clamp(m * (pow(clamp(c, 0.001, 1.0), 2.1)*0.76 + (1.0 - light(p*0.92 + 0.06*vec2(c - 0.5, n - 0.5)))*0.46) + (g - 0.5)*0.07, 0.0, 1.0);
  }

  // Silver Halation | 2 | #1d171a | #e6cfd4
  if(id==15){
    float w = noise(p*2.8 + vec2(-a*0.028, a*0.022))*0.55 + n*0.45;
    vec2 q = vec2(x + (x < 0.0 ? 0.38 : -0.42), y*0.88 + 0.03*sin(a*0.3)) + 0.04*(w - 0.5);
    v = clamp(smoothstep(0.25, 0.78, abs(x) + 0.09*x + 0.38*w - 0.16) * pow(clamp(light(q)*0.65 + light(q + vec2(0.032, -0.024))*0.35 + 0.14*w, 0.001, 1.0), 1.35) + (g - 0.5)*0.08, 0.0, 1.0);
  }

  // Lichen Etching | 0 | #eae8dc | #3a4124
  if(id==16){
    float w = noise(p*5.6 + 0.85*vec2(noise(p*2.2 + vec2(a*0.024, -a*0.018)), n));
    float col = smoothstep(0.46, 0.68, abs(x)*0.82 - 0.07*x + 0.54*w);
    v = clamp(col * (smoothstep(0.15, 0.84, (1.0 - light(p*0.92 + 0.06*(w - 0.5)))*0.72 + 0.38*w) + (g - 0.48)*0.12), 0.0, 1.0);
  }

  // Ash Aperture | 3 | #ebe9e4 | #3a3c42
  if(id==17){
    float w = noise(p*2.1 + vec2(a*0.025, 0.015*sin(a*0.28)))*0.6 + n*0.4;
    float m = smoothstep(0.18, 0.82, abs(x) + 0.28*w - 0.08) * smoothstep(0.24, 0.78, abs(0.68*x - 0.44*y) + 0.34*w - 0.14);
    v = clamp(m * (0.18 + 0.52*(1.0 - light(p*0.94 + vec2(0.04*w, -0.02)))) + (g - 0.5)*0.05, 0.0, 1.0);
  }

  // Indigo Double | 1 | #e5e6eb | #1a2456
  if(id==18){
    vec2 d = vec2(0.075 + 0.016*sin(a*0.36), -0.032 + 0.012*cos(a*0.29));
    float s = 1.0 - mix(light(p*0.88 + d), light(p*0.88 + d)*light(p*1.12 - d), 0.72);
    v = clamp(smoothstep(0.24, 0.74, abs(x) + 0.08*x + 0.36*(noise(p*3.4 - vec2(a*0.03, -a*0.02))*0.55 + n*0.45) - 0.14) * smoothstep(0.18, 0.86, s + 0.12*n) + (g - 0.5)*0.07, 0.0, 1.0);
  }

  // Rust Contact | 3 | #1a1513 | #cc6a38
  if(id==19){
    float w = noise(p*3.2 + vec2(a*0.026, a*0.034))*0.55 + n*0.45;
    vec2 q = p*0.9 + 0.045*vec2(w - 0.5, n - 0.5);
    v = clamp(smoothstep(0.26, 0.76, abs(x) + 0.28*x*y + 0.38*w - 0.15) * smoothstep(0.16, 0.84, (1.0 - abs(2.0*light(q) - 1.0))*0.72 + abs(light(q) - light(q + vec2(-0.016, 0.011)))*1.8 + 0.12*w) + (g - 0.5)*0.08, 0.0, 1.0);
  }

  // Bone Whisper | 1 | #f1ede3 | #6e675d
  if(id==20){
    float w = noise(p*3.0 - vec2(a*0.035, -a*0.018))*0.6 + noise(p*6.4 + n)*0.4;
    float s = 1.0 - light(p*0.78 + vec2(a*0.018, 0.02*sin(a*0.28)) + 0.04*(w - 0.5));
    v = clamp(smoothstep(0.32, 0.86, abs(x) - 0.07*x + 0.32*w - 0.12) * smoothstep(0.34, 0.88, s*0.65 + 0.34*w)*0.56 + (g - 0.5)*0.05, 0.0, 1.0);
  }
  v=clamp(v*(1.-.38*r*r),0.,1.);
  float spray=step(h,v);
  color=vec4(mix(base,ink,mix(v,spray,id>=4?.33:.14))+.042*(g-.5),1.);
}
