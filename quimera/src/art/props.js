// Objetos do cenário em SVG. Cada um tem viewBox (w,h), ponto de apoio no chão (ax, ay),
// altura no mundo (worldH) e o conteúdo. Podem ser editados no jogo (barra de dev → Sprites):
// a versão editada fica em CFG.sprites.overrides[nome] e entra na próxima build.
import { OUT } from './character.js';

const S = (w = 3) => ` stroke="${OUT}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

export const PROPS = {
  tree: {
    w: 120, h: 160, ax: 60, ay: 154, worldH: 2.6,
    svg: `<path d="M52 154L54 100L66 100L68 154Z" fill="#a06a42"${S()}/><path d="M60 128L46 112M62 118L74 106" stroke="${OUT}" stroke-width="3" stroke-linecap="round"/>` +
      `<ellipse cx="60" cy="72" rx="52" ry="50" fill="#5bb04e"${S()}/><ellipse cx="44" cy="58" rx="22" ry="18" fill="#7cc95e"/><ellipse cx="78" cy="88" rx="14" ry="10" fill="#4a9a40"/>` +
      `<circle cx="40" cy="92" r="5" fill="#e8504a"${S(2)}/><circle cx="82" cy="60" r="5" fill="#e8504a"${S(2)}/><circle cx="62" cy="40" r="5" fill="#e8504a"${S(2)}/>`,
  },
  pine: {
    w: 100, h: 170, ax: 50, ay: 164, worldH: 2.9,
    svg: `<rect x="43" y="132" width="14" height="32" fill="#8a5a3a"${S()}/><path d="M50 8L84 64L68 64L92 104L72 104L96 140L4 140L28 104L8 104L32 64L16 64Z" fill="#3f8f5a"${S()}/>` +
      `<path d="M50 20L66 54M40 76L56 100M30 114L46 134" stroke="#5aac70" stroke-width="5" stroke-linecap="round"/>`,
  },
  bush: {
    w: 90, h: 60, ax: 45, ay: 56, worldH: 0.8,
    svg: `<path d="M8 54Q2 30 22 26Q26 6 46 12Q64 2 72 22Q90 24 84 54Z" fill="#4fa64a"${S()}/><circle cx="30" cy="34" r="4" fill="#f2c64a"/><circle cx="58" cy="28" r="4" fill="#f28ab8"/><circle cx="66" cy="44" r="4" fill="#f4f4f4"/>`,
  },
  rock: {
    w: 90, h: 70, ax: 45, ay: 64, worldH: 0.9,
    svg: `<path d="M6 64L14 30L36 12L62 16L82 38L86 64Z" fill="#a4a8b0"${S()}/><path d="M36 12L42 34L62 16M42 34L82 38M42 34L28 64" fill="none" stroke="#7a7e88" stroke-width="2.5"/>`,
  },
  stump: {
    w: 70, h: 50, ax: 35, ay: 46, worldH: 0.55,
    svg: `<path d="M8 20L10 44L60 44L62 20Z" fill="#a06a42"${S()}/><ellipse cx="35" cy="20" rx="27" ry="10" fill="#e8c890"${S()}/><ellipse cx="35" cy="20" rx="14" ry="5" fill="none" stroke="#c09860" stroke-width="2"/>`,
  },
  mushroom: {
    w: 50, h: 50, ax: 25, ay: 46, worldH: 0.5,
    svg: `<rect x="19" y="24" width="12" height="22" rx="5" fill="#f4efe0"${S()}/><path d="M4 28Q4 4 25 4Q46 4 46 28Z" fill="#e05a4a"${S()}/><circle cx="16" cy="16" r="4" fill="#fff"/><circle cx="32" cy="12" r="3" fill="#fff"/>`,
  },
  crate: {
    w: 80, h: 80, ax: 40, ay: 76, worldH: 0.9,
    svg: `<rect x="6" y="14" width="68" height="62" rx="4" fill="#c8904a"${S()}/><path d="M6 14L20 4L86 4L74 14Z" fill="#dca866"${S()}/><path d="M74 14L86 4L86 64L74 76Z" fill="#a8743a"${S()}/>` +
      `<path d="M10 18L70 72M70 18L10 72" stroke="#8a5a2a" stroke-width="5"/><rect x="6" y="14" width="68" height="62" rx="4" fill="none"${S()}/>`,
  },
  crystal: {
    w: 60, h: 80, ax: 30, ay: 74, worldH: 0.85,
    svg: `<ellipse cx="30" cy="74" rx="18" ry="5" fill="#000" opacity=".15"/><path d="M30 4L48 30L40 72L20 72L12 30Z" fill="#7fd8f2"${S()}/><path d="M30 4L30 72M12 30L48 30" stroke="#4aa8d0" stroke-width="2.5"/><path d="M22 18L18 40" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`,
  },
  house: {
    w: 220, h: 220, ax: 110, ay: 212, worldH: 3.6,
    svg: `<rect x="30" y="96" width="160" height="116" fill="#f4e6c8"${S()}/><path d="M10 104L110 20L210 104Z" fill="#d8584a"${S()}/><path d="M40 80L110 22L180 80" fill="none" stroke="#b8443a" stroke-width="4"/>` +
      `<rect x="92" y="140" width="38" height="72" rx="6" fill="#8a5a3a"${S()}/><circle cx="122" cy="178" r="3.5" fill="#f2c64a"/>` +
      `<rect x="44" y="124" width="34" height="30" rx="3" fill="#9ad8f2"${S()}/><path d="M61 124L61 154M44 139L78 139" stroke="${OUT}" stroke-width="2.5"/>` +
      `<rect x="144" y="124" width="34" height="30" rx="3" fill="#9ad8f2"${S()}/><path d="M161 124L161 154M144 139L178 139" stroke="${OUT}" stroke-width="2.5"/>` +
      `<rect x="146" y="40" width="20" height="40" fill="#a4a8b0"${S()}/>`,
  },
  fence: {
    w: 100, h: 60, ax: 50, ay: 56, worldH: 0.7,
    svg: `<rect x="4" y="22" width="92" height="9" fill="#e8c890"${S()}/><rect x="4" y="38" width="92" height="9" fill="#e8c890"${S()}/>` +
      `<path d="M12 56L12 14L20 6L28 14L28 56Z" fill="#f4e0b0"${S()}/><path d="M72 56L72 14L80 6L88 14L88 56Z" fill="#f4e0b0"${S()}/>`,
  },
  lamp: {
    w: 50, h: 160, ax: 25, ay: 156, worldH: 2.2,
    svg: `<rect x="21" y="40" width="8" height="114" fill="#4a5060"${S()}/><rect x="13" y="148" width="24" height="8" rx="3" fill="#4a5060"${S()}/><path d="M10 40L40 40L34 14L16 14Z" fill="#f8e8a0"${S()}/><rect x="12" y="6" width="26" height="9" rx="3" fill="#4a5060"${S()}/>`,
  },
  sign: {
    w: 90, h: 90, ax: 45, ay: 86, worldH: 1.1,
    svg: `<rect x="40" y="36" width="10" height="50" fill="#8a5a3a"${S()}/><rect x="6" y="6" width="78" height="40" rx="6" fill="#dca866"${S()}/><path d="M18 20L72 20M18 32L56 32" stroke="#8a5a2a" stroke-width="4" stroke-linecap="round"/>`,
  },
  board: {
    w: 130, h: 120, ax: 65, ay: 116, worldH: 1.6,
    svg: `<rect x="16" y="40" width="10" height="76" fill="#8a5a3a"${S()}/><rect x="104" y="40" width="10" height="76" fill="#8a5a3a"${S()}/><rect x="6" y="8" width="118" height="66" rx="6" fill="#c8904a"${S()}/>` +
      `<rect x="16" y="18" width="30" height="36" fill="#fff8e0"${S(2)}/><rect x="52" y="16" width="30" height="40" fill="#fff8e0"${S(2)}/><rect x="88" y="20" width="26" height="30" fill="#fff8e0"${S(2)}/>` +
      `<circle cx="31" cy="20" r="3" fill="#e05a4a"/><circle cx="67" cy="18" r="3" fill="#4f8fd8"/><circle cx="101" cy="22" r="3" fill="#5ab870"/>`,
  },
  portal: {
    w: 140, h: 150, ax: 70, ay: 146, worldH: 2.4,
    svg: `<ellipse cx="70" cy="140" rx="56" ry="10" fill="#7fd8f2" opacity=".5"/><path d="M16 146L16 60Q16 8 70 8Q124 8 124 60L124 146L104 146L104 62Q104 28 70 28Q36 28 36 62L36 146Z" fill="#a4a8b0"${S()}/>` +
      `<path d="M36 146L36 62Q36 28 70 28Q104 28 104 62L104 146Z" fill="#9ae6ff" opacity=".55"/><circle cx="70" cy="18" r="7" fill="#7fd8f2"${S(2)}/>`,
  },
  flowers: {
    w: 60, h: 40, ax: 30, ay: 36, worldH: 0.35,
    svg: `<path d="M14 36L16 20M30 36L30 14M46 36L44 22" stroke="#3a8a3a" stroke-width="3"/><circle cx="16" cy="18" r="6" fill="#f28ab8"${S(2)}/><circle cx="30" cy="12" r="6" fill="#f2c64a"${S(2)}/><circle cx="44" cy="20" r="6" fill="#f4f4f4"${S(2)}/>`,
  },
};
export const PROP_NAMES = Object.keys(PROPS);
export const propSvg = name => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PROPS[name].w} ${PROPS[name].h}">${PROPS[name].svg}</svg>`;
