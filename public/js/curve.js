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
// Todos os materiais curvados também escurecem o que fica fora da casa onde o jogador está
// (uIn*), e as estruturas (STRUCT) somem na parede sul e no teto dessa casa.
export const fadeUniforms = {
  uFadeOn: { value: 0 }, uFadeCutOn: { value: 0 },
  uFadeScreen: { value: new THREE.Vector2() }, uFadeDepth: { value: 0 },
  uFadeFeet: { value: 0 }, uFadeCut: { value: 1e9 }, uFadeKeep: { value: 0.35 },
  uFadeRadius: { value: 0.22 }, uFadeRes: { value: new THREE.Vector2(1, 1) },
  uFadeShape: { value: new THREE.Vector2(1, 1) }, uFadeOffset: { value: 0 }, uFadeSoft: { value: 0.3 },
  uFadeMargin: { value: 0.5 }, uFadeMinH: { value: 0.3 }, uFadeObj: { value: 1 }, uFadeWalls: { value: 1 },
  uInOn: { value: 0 }, uInBox: { value: new THREE.Vector4(0, 0, 0, 0) }, uInColor: { value: new THREE.Color(0, 0, 0) },
  uInRoof: { value: 1e9 }, uInSouth: { value: 1e9 }, uInHide: { value: 0 },
};
const FADE_V = `varying vec3 vCwFlat;\nvarying float vCwDepth;\n`;
const FADE_F = /* glsl */`
uniform float uFadeOn; uniform float uFadeCutOn; uniform vec2 uFadeScreen; uniform float uFadeDepth;
uniform float uFadeFeet; uniform float uFadeCut; uniform float uFadeKeep; uniform float uFadeRadius; uniform vec2 uFadeRes;
uniform vec2 uFadeShape; uniform float uFadeOffset; uniform float uFadeSoft; uniform float uFadeMargin; uniform float uFadeMinH; uniform float uFadeObj; uniform float uFadeWalls;
uniform float uInOn; uniform vec4 uInBox; uniform vec3 uInColor; uniform float uInRoof; uniform float uInSouth; uniform float uInHide;
varying vec3 vCwFlat; varying float vCwDepth;
float cwBayer(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float i = q.x + q.y * 4.0;
  float b = 0.0;
  if (i < 0.5) b = 0.0; else if (i < 1.5) b = 8.0; else if (i < 2.5) b = 2.0; else if (i < 3.5) b = 10.0;
  else if (i < 4.5) b = 12.0; else if (i < 5.5) b = 4.0; else if (i < 6.5) b = 14.0; else if (i < 7.5) b = 6.0;
  else if (i < 8.5) b = 3.0; else if (i < 9.5) b = 11.0; else if (i < 10.5) b = 1.0; else if (i < 11.5) b = 9.0;
  else if (i < 12.5) b = 15.0; else if (i < 13.5) b = 7.0; else if (i < 14.5) b = 13.0; else b = 5.0;
  return (b + 0.5) / 16.0;
}
bool cwOutside() {
  return vCwFlat.x < uInBox.x || vCwFlat.z < uInBox.y || vCwFlat.x > uInBox.z || vCwFlat.z > uInBox.w;
}
void cwFade() {
  float keep = 1.0;
#ifdef STRUCT
  // dentro de casa: parede sul e teto somem
  if (uInHide > 0.5 && !cwOutside()) {
    if (vCwFlat.y > uInRoof) discard;
    if (vCwFlat.z > uInSouth && vCwFlat.y > 0.02) discard;
  }
#endif
#ifdef FADE_CUT
  if (uFadeCutOn > 0.5 && vCwFlat.y > uFadeCut) keep = uFadeKeep;
#endif
#ifdef FADE_FRONT
  float objOk = uFadeWalls;
#ifdef FADE_OBJ
  objOk = uFadeObj;
#endif
  if (uFadeOn > 0.5 && objOk > 0.5 && vCwDepth < uFadeDepth - uFadeMargin && vCwFlat.y > uFadeFeet + uFadeMinH) {
    vec2 ndc = gl_FragCoord.xy / uFadeRes * 2.0 - 1.0;
    vec2 d = (ndc - uFadeScreen - vec2(0.0, uFadeOffset)) * vec2(uFadeRes.x / uFadeRes.y, 1.0) / max(uFadeShape, vec2(0.05));
    float r = length(d) / max(uFadeRadius * 2.0, 0.001);
    // borda suave: de uFadeKeep no meio até opaco na borda
    float soft = max(uFadeSoft, 0.001);
    float k = mix(uFadeKeep, 1.0, smoothstep(1.0 - soft, 1.0, r));
    keep = min(keep, k);
  }
#endif
  if (keep < 0.999 && cwBayer(gl_FragCoord.xy) > keep) discard;
}
`;
const DARK_F = `
  if (uInOn > 0.001 && cwOutside()) gl_FragColor.rgb = mix(gl_FragColor.rgb, uInColor, uInOn);
`;

export function curved(material, opts = {}) {
  const front = !!opts.front, cut = !!opts.cut, obj = !!opts.obj, struct = !!opts.struct, glass = !!opts.glass;
  material.defines = { ...(material.defines || {}), ...(front ? { FADE_FRONT: '' } : {}), ...(cut ? { FADE_CUT: '' } : {}), ...(struct ? { STRUCT: '' } : {}), ...(obj ? { FADE_OBJ: '' } : {}), ...(glass ? { GLASS: '' } : {}) };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, curveUniforms, fadeUniforms);
    const proj = PROJECT.replace('cwWorld.xyz = curveBend(cwWorld.xyz);', 'vCwFlat = cwWorld.xyz;\ncwWorld.xyz = curveBend(cwWorld.xyz);') + 'vCwDepth = -mvPosition.z;\n';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + GLSL + FADE_V)
      .replace('#include <project_vertex>', proj);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FADE_F)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\ncwFade();')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + DARK_F);
    // vidro: usa o mesmo atlas das paredes, mas só aparece nos buracos (alfa 0) com a cor e opacidade do material
    if (glass) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'vec4 cwGlass = texture2D( map, vMapUv );\nif ( cwGlass.a > 0.5 ) discard;');
  };
  material.customProgramCacheKey = () => 'curved' + (front ? 'F' : '') + (cut ? 'C' : '') + (obj ? 'O' : '') + (struct ? 'S' : '') + (glass ? 'G' : '');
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
