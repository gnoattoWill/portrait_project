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

export function curved(material) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, curveUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <project_vertex>', PROJECT);
  };
  material.customProgramCacheKey = () => 'curved';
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
