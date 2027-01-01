// Glowing ribbons with a constant width on screen, and the aeroplane.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R, KM, vec } from './plan.js'; import { Kit } from './kit3d.js';
export class Ribbon {
  constructor(points, color, { width = 5, arrows = false, bias = .00004, ghost = 0 } = {}) {
    const n = points.length, P = [], A = [], B = [], S = [], U = []; let L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + points[i].distanceTo(points[i - 1])); this.length = L[n - 1]; this.points = points; this.L = L;
    this.origin = points[n >> 1].clone(); const q = points.map((p) => p.clone().sub(this.origin));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { P.push(...q[i].toArray()); A.push(...q[Math.max(0, i - 1)].toArray()); B.push(...q[Math.min(n - 1, i + 1)].toArray()); S.push(s); U.push(L[i] / this.length); }
    const I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry(); const f = (k, v, c) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, c)); f('position', P, 3); f('pa', A, 3); f('pb', B, 3); f('side', S, 1); f('u', U, 1); g.setIndex(I);
    this.u = { res: { value: new THREE.Vector2(1080, 1920) }, w: { value: width }, col: { value: new THREE.Color(color) }, head: { value: 0 }, tail: { value: 0 }, op: { value: 1 }, ahead: { value: arrows ? 1 : 0 }, n: { value: 20 }, time: { value: 0 }, bias: { value: bias }, gain: { value: 1 } };
    const mk = (depth, op) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide, uniforms: { ...this.u, k: { value: op } },
      vertexShader: `attribute vec3 pa,pb; attribute float side,u; uniform vec2 res; uniform float w,bias; varying float vS,vU; void main(){ mat4 m=projectionMatrix*modelViewMatrix; vec4 p=m*vec4(position,1.),a=m*vec4(pa,1.),b=m*vec4(pb,1.); vec2 A=a.xy/max(a.w,1e-5)*res,B=b.xy/max(b.w,1e-5)*res; vec2 d=B-A; d=length(d)>1e-4?normalize(d):vec2(1.,0.); vec2 nn=vec2(-d.y,d.x); p.xy+=nn*side*w*3.2/res*p.w; p.z-=bias*p.w; gl_Position=p; vS=side; vU=u; }`,
      fragmentShader: `uniform vec3 col; uniform float head,tail,op,ahead,n,time,k,gain; varying float vS,vU; void main(){ float r=abs(vS)*3.2; float aa=fwidth(r); float core=1.-smoothstep(1.-aa,1.+aa,r); float glow=exp(-r*r*.55)*.5; float hot=exp(-r*r*3.)*.75; vec3 c; float a;
        if(vU<=head&&vU>=tail){ a=max(core,glow); float fresh=smoothstep(.22,0.,head-vU); c=mix(col,vec3(1.),hot*.55)*(1.+gain*(.35+.9*fresh)); }
        else if(ahead>0.&&vU>head){ float z=fract(vU*n-time*1.6+abs(vS)*.62); float ch=smoothstep(.0,.06,z)*(1.-smoothstep(.30,.38,z)); a=ch*(1.-smoothstep(1.9,2.1,r))*.62*ahead*smoothstep(0.,.03,vU-head)*smoothstep(1.,.97,vU); c=mix(col,vec3(1.),.55); }
        else discard; gl_FragColor=vec4(c,a*op*k); if(gl_FragColor.a<.003) discard; }` });
    this.group = new THREE.Group(); const m = new THREE.Mesh(g, mk(true, 1)); m.renderOrder = 6; m.frustumCulled = false; this.group.add(m); if (ghost) { const x = new THREE.Mesh(g, mk(false, ghost)); x.renderOrder = 5; x.frustumCulled = false; this.group.add(x); } this.group.position.copy(this.origin);
  }
  at(k) { const s = Math.min(1, Math.max(0, k)) * this.length; let a = 0, b = this.L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; this.L[m] <= s ? (a = m) : (b = m); } const f = (s - this.L[a]) / Math.max(1e-9, this.L[b] - this.L[a]); return this.points[a].clone().lerp(this.points[b], f); }
}
const V = (a) => new THREE.Vector3(...a);
export function flightPath(leg) {
  const a = V(vec(leg.a.lat, leg.a.lon)), b = V(vec(leg.b.lat, leg.b.lon)), w = a.angleTo(b), D = w * KM, top = Math.min(D * .15, 950) * (leg.back ? 1.22 : 1), side = a.clone().cross(b).normalize(), bow = Math.min(D * .045, 260) / KM * (leg.back ? -1 : 1), out = [], n = 220;
  for (let i = 0; i <= n; i++) { const k = i / n, s = Math.sin(w), p = a.clone().multiplyScalar(Math.sin((1 - k) * w) / s).add(b.clone().multiplyScalar(Math.sin(k * w) / s)); const l = Math.sin(Math.PI * k); p.addScaledVector(side, bow * l).normalize(); out.push(p.multiplyScalar(R * (1 + top * Math.pow(l, .85) / KM + .0004))); } return out;
}
export function aeroplane() {
  const col = (g, c) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const G = [], body = new THREE.LatheGeometry([[0, -1.05], [.03, -1.03], [.06, -.9], [.105, -.6], [.125, -.3], [.125, .55], [.115, .75], [.085, .9], [.045, .99], [0, 1.02]].map((p) => new THREE.Vector2(...p)), 28); body.rotateX(Math.PI / 2); G.push(col(body, '#ffffff'));   // nose at +z
  const wing = (pts, t, c) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1 }); return g; };
  for (const s of [-1, 1]) {
    let g = wing([[0, .26], [s * 1.02, -.28], [s * 1.04, -.40], [s * .34, -.20], [0, -.22]], .018); g.rotateX(Math.PI / 2); g.rotateZ(s * .085); g.translate(0, -.03, 0); G.push(col(g, '#eef2f6'));
    g = wing([[0, 0], [s * .38, -.2], [s * .38, -.28], [0, -.2]], .012); g.rotateX(Math.PI / 2); g.translate(0, .035, -.74); G.push(col(g, '#eef2f6'));
    g = new THREE.BoxGeometry(.014, .11, .13); g.rotateX(-.5); g.translate(s * 1.03, .1, -.36); G.push(col(g, '#ff7a45'));
    g = new THREE.CylinderGeometry(.052, .044, .25, 18); g.rotateX(Math.PI / 2); g.translate(s * .36, -.075, .1); G.push(col(g, '#ff7a45')); g = new THREE.CylinderGeometry(.045, .045, .01, 18); g.rotateX(Math.PI / 2); g.translate(s * .36, -.075, .228); G.push(col(g, '#20262e'));
  }
  let g = wing([[0, 0], [.3, 0], [.43, .36], [.31, .36]], .016); g.rotateY(Math.PI / 2); g.translate(-.008, .08, -.64); G.push(col(g, '#ff7a45'));
  g = new THREE.SphereGeometry(.084, 18, 8, 0, 6.3, 0, 1.0); g.scale(1, .55, 1.0); g.translate(0, .058, .8); G.push(col(g, '#26313d'));
  const m = new THREE.Mesh(mergeGeometries(G.map((x) => { x.computeVertexNormals(); return x; })), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .05, side: THREE.DoubleSide, envMapIntensity: .45, color: '#cfd4da' })); m.castShadow = false; return m;
}

// ground and water vehicles: nose at +z, about 2 long, standing on y = 0
const CORAL = '#ff7a45', WHITE = '#d9d8d2', GLASS = '#26313d';
const wheels = (k, z, x, r) => { for (const q of z) for (const s of [-1, 1]) { k.cyl(r, r, .12, s * x, r - .06, q, '#1c2027', { rz: Math.PI / 2, n: 16 }); k.cyl(r * .5, r * .5, .13, s * x, r - .065, q, '#d9dde2', { rz: Math.PI / 2, n: 12 }); } };
const V3 = {
  car(k) { k.box(.84, .3, 1.9, 0, .16, 0, CORAL, { top: .96 }); k.box(.74, .3, 1.0, 0, .46, -.1, GLASS, { top: .78 }); k.box(.6, .03, .76, 0, .755, -.1, WHITE); wheels(k, [-.58, .58], .4, .18); k.as('light', () => { for (const s of [-1, 1]) k.box(.16, .08, .03, s * .28, .3, .94, '#fff3c8'); }); },
  bus(k) { k.box(.86, .92, 2.3, 0, .2, 0, WHITE); k.box(.875, .3, 2.1, 0, .66, -.04, GLASS); k.box(.74, .42, .04, 0, .54, 1.14, GLASS); k.box(.88, .13, 2.32, 0, .34, 0, CORAL); k.box(.7, .08, 1.5, 0, 1.12, -.1, '#dfe3e6'); wheels(k, [-.72, .74], .4, .19); k.as('light', () => { for (const s of [-1, 1]) k.box(.14, .08, .03, s * .3, .32, 1.16, '#fff3c8'); }); },
  train(k) { for (const [z, l] of [[.62, 1.2], [-.72, 1.3], [-2.1, 1.3]]) { k.box(.72, .7, l, 0, .14, z, WHITE); k.box(.735, .2, l * .86, 0, .5, z, GLASS); k.box(.74, .1, l, 0, .26, z, CORAL); k.box(.5, .06, l * .9, 0, .84, z, '#cfd5da'); } k.box(.72, .7, .62, 0, .14, 1.5, WHITE, { rx: 0, top: .55, topz: .5 }); k.box(.44, .2, .3, 0, .56, 1.5, GLASS, { top: .8 }); k.as('light', () => { for (const s of [-1, 1]) k.box(.12, .07, .04, s * .24, .26, 1.8, '#fff3c8'); }); },
  boat(k) { const hull = [[-.46, -1.1], [.46, -1.1], [.48, .2], [.3, .85], [0, 1.3], [-.3, .85], [-.48, .2]].map(([x, z]) => [x, -z]); k.shape(hull, .34, 0, .02, 0, CORAL, { rx: -Math.PI / 2 }); k.shape(hull.map((p) => p.map((v) => v * .97)), .06, 0, .36, 0, WHITE, { rx: -Math.PI / 2 }); k.box(.62, .3, 1.15, 0, .42, -.2, WHITE); k.box(.635, .12, 1.0, 0, .54, -.2, GLASS); k.box(.5, .24, .6, 0, .72, -.1, WHITE); k.box(.51, .1, .5, 0, .82, -.08, GLASS); k.cyl(.1, .1, .28, 0, .92, -.38, CORAL, { n: 14 }); k.rod([0, .96, .12], [0, 1.3, .12], .015, '#ffffff'); },
};
export function vehicle(by) { if (by === 'fly') return aeroplane(); const k = new Kit(); V3[by](k); const g = k.done(); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); return g; }
