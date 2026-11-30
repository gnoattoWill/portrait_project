// Curvatura cilíndrica do mundo ("rolling log").
// O mundo lógico é plano; no vertex shader cada vértice é enrolado num cilindro
// cujo eixo é paralelo a X (curvatura frontal) e, opcionalmente, num segundo
// cilindro paralelo a Z (curvatura lateral). O centro da dobra segue o jogador.
import * as THREE from 'three';

export const curveUniforms = {
  uCurveCenter: { value: new THREE.Vector3() },
  uCurveKz: { value: 0.04 },
  uCurveKx: { value: 0.0 },
};

const GLSL = /* glsl */`
uniform vec3 uCurveCenter;
uniform float uCurveKz;
uniform float uCurveKx;
vec3 curveBend(vec3 wp) {
  vec3 d = wp - uCurveCenter;
  if (uCurveKz > 1e-5) {
    float R = 1.0 / uCurveKz; float a = d.z * uCurveKz; float r = R + d.y;
    d.y = r * cos(a) - R; d.z = r * sin(a);
  }
  if (uCurveKx > 1e-5) {
    float R = 1.0 / uCurveKx; float a = d.x * uCurveKx; float r = R + d.y;
    d.y = r * cos(a) - R; d.x = r * sin(a);
  }
  return d + uCurveCenter;
}
`;

const PROJECT = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 cwWorld = modelMatrix * mvPosition;
cwWorld.xyz = curveBend(cwWorld.xyz);
mvPosition = viewMatrix * cwWorld;
gl_Position = projectionMatrix * mvPosition;
`;

// Transparência por "porta de tela" (descarta pixels num padrão), sem problemas de ordenação:
// FADE_FRONT: o que está entre a câmera e o jogador, perto dele na tela e acima dos pés;
// FADE_CUT: tudo acima de uma altura (quando o jogador está embaixo de uma plataforma).
export const fadeUniforms = {
  uFadeOn: { value: 0 }, uFadeCutOn: { value: 0 },
  uFadeScreen: { value: new THREE.Vector2() }, uFadeDepth: { value: 0 },
  uFadeFeet: { value: 0 }, uFadeCut: { value: 1e9 }, uFadeKeep: { value: 0.35 },
  uFadeRadius: { value: 0.22 }, uFadeRes: { value: new THREE.Vector2(1, 1) },
};
const FADE_V = `varying vec3 vCwFlat;\nvarying float vCwDepth;\n`;
const FADE_F = /* glsl */`
uniform float uFadeOn; uniform float uFadeCutOn; uniform vec2 uFadeScreen; uniform float uFadeDepth;
uniform float uFadeFeet; uniform float uFadeCut; uniform float uFadeKeep; uniform float uFadeRadius; uniform vec2 uFadeRes;
varying vec3 vCwFlat; varying float vCwDepth;
float cwBayer(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float i = q.x + q.y * 4.0;
  // matriz de Bayer 4x4 (0..15)
  float b = 0.0;
  if (i < 0.5) b = 0.0; else if (i < 1.5) b = 8.0; else if (i < 2.5) b = 2.0; else if (i < 3.5) b = 10.0;
  else if (i < 4.5) b = 12.0; else if (i < 5.5) b = 4.0; else if (i < 6.5) b = 14.0; else if (i < 7.5) b = 6.0;
  else if (i < 8.5) b = 3.0; else if (i < 9.5) b = 11.0; else if (i < 10.5) b = 1.0; else if (i < 11.5) b = 9.0;
  else if (i < 12.5) b = 15.0; else if (i < 13.5) b = 7.0; else if (i < 14.5) b = 13.0; else b = 5.0;
  return (b + 0.5) / 16.0;
}
void cwFade() {
  bool fade = false;
#ifdef FADE_CUT
  if (uFadeCutOn > 0.5 && vCwFlat.y > uFadeCut) fade = true;
#endif
#ifdef FADE_FRONT
  if (uFadeOn > 0.5 && vCwDepth < uFadeDepth - 0.5 && vCwFlat.y > uFadeFeet + 0.3) {
    vec2 ndc = gl_FragCoord.xy / uFadeRes * 2.0 - 1.0;
    vec2 d = (ndc - uFadeScreen) * vec2(uFadeRes.x / uFadeRes.y, 1.0);
    if (length(d) < uFadeRadius * 2.0) fade = true;
  }
#endif
  if (fade && cwBayer(gl_FragCoord.xy) > uFadeKeep) discard;
}
`;

export function curved(material, opts = {}) {
  const front = !!opts.front, cut = !!opts.cut, fade = front || cut;
  if (fade) material.defines = { ...(material.defines || {}), ...(front ? { FADE_FRONT: '' } : {}), ...(cut ? { FADE_CUT: '' } : {}) };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, curveUniforms);
    if (fade) Object.assign(shader.uniforms, fadeUniforms);
    let proj = PROJECT;
    if (fade) proj = proj.replace('cwWorld.xyz = curveBend(cwWorld.xyz);', 'vCwFlat = cwWorld.xyz;\ncwWorld.xyz = curveBend(cwWorld.xyz);') + 'vCwDepth = -mvPosition.z;\n';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + GLSL + (fade ? FADE_V : ''))
      .replace('#include <project_vertex>', proj);
    if (fade) shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FADE_F)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\ncwFade();');
  };
  material.customProgramCacheKey = () => 'curved' + (front ? 'F' : '') + (cut ? 'C' : '');
  return material;
}

// Mesmo cálculo na CPU (para posicionar coisas como etiquetas HTML).
export function bendPoint(p, out = new THREE.Vector3()) {
  const c = curveUniforms.uCurveCenter.value;
  let dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
  const kz = curveUniforms.uCurveKz.value, kx = curveUniforms.uCurveKx.value;
  if (kz > 1e-5) { const R = 1 / kz, a = dz * kz, r = R + dy; dy = r * Math.cos(a) - R; dz = r * Math.sin(a); }
  if (kx > 1e-5) { const R = 1 / kx, a = dx * kx, r = R + dy; dy = r * Math.cos(a) - R; dx = r * Math.sin(a); }
  return out.set(dx + c.x, dy + c.y, dz + c.z);
}

// Inverso: ponto já curvado -> coordenadas planas (x, altura, z).
export function unbendPoint(p, out = new THREE.Vector3()) {
  const c = curveUniforms.uCurveCenter.value;
  let dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
  const kz = curveUniforms.uCurveKz.value, kx = curveUniforms.uCurveKx.value;
  if (kx > 1e-5) { const R = 1 / kx, r = Math.hypot(R + dy, dx), a = Math.atan2(dx, R + dy); dy = r - R; dx = a * R; }
  if (kz > 1e-5) { const R = 1 / kz, r = Math.hypot(R + dy, dz), a = Math.atan2(dz, R + dy); dy = r - R; dz = a * R; }
  return out.set(dx + c.x, dy + c.y, dz + c.z);
}

// Raycast contra o chão curvado: marcha ao longo do raio até cruzar a superfície.
// heightAt(x,z) devolve a altura do chão plano naquele ponto.
export function pickGround(ray, heightAt, maxDist = 200) {
  const p = new THREE.Vector3(), u = new THREE.Vector3();
  let prevT = 0, prevH = Infinity;
  const step = 0.25;
  for (let t = 0; t < maxDist; t += step) {
    p.copy(ray.direction).multiplyScalar(t).add(ray.origin);
    unbendPoint(p, u);
    const h = u.y - heightAt(u.x, u.z);
    if (h <= 0) {
      // refina por bisseção
      let a = prevT, b = t;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2;
        p.copy(ray.direction).multiplyScalar(m).add(ray.origin);
        unbendPoint(p, u);
        if (u.y - heightAt(u.x, u.z) <= 0) b = m; else a = m;
      }
      p.copy(ray.direction).multiplyScalar(b).add(ray.origin);
      return unbendPoint(p, u).clone();
    }
    prevT = t; prevH = h;
  }
  return null;
}
