// The Earth: one sphere plus sharper patches of satellite colour and real elevation, all shaded by one material.
import * as THREE from 'three';
import { R, KM, vec, clamp, smooth, mix } from './plan.js'; import { mercX, mercY, lonOf, latOf, patch } from './geo.js';
const load = (u) => new Promise((r, j) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => j(new Error('image ' + u)); i.src = u; }), BLANK = new THREE.Vector4(-9, -9, -8.9, -8.9);

const SHARED = /* glsl */`
uniform sampler2D c0,c1,c2,c3; uniform sampler2D h0,h1,h2,h3; uniform vec4 r0,r1,r2,r3; uniform vec4 w4; uniform vec2 t0_,t1_,t2_,t3_;
uniform float uExag; uniform float uFoot;
vec2 rel(vec2 m, vec4 r){ m.x+=floor((r.x+r.z)*.5-m.x+.5); return (m-r.xy)/(r.zw-r.xy); }
float inside(vec2 m, vec4 r){ if(r.x<-5.) return 0.; vec2 a=rel(m,r); vec2 e=min(a,1.-a); return smoothstep(0.,.09,min(e.x,e.y)); }
vec2 uvOf(vec2 m, vec4 r){ vec2 a=rel(m,r); return vec2(a.x,1.-a.y); }
`;
const VERT = /* glsl */`
float heightAt(vec2 m){ float h=textureLod(h0,uvOf(m,r0),0.).r; float k;
 k=inside(m,r1)*w4.y; if(k>0.) h=mix(h,textureLod(h1,uvOf(m,r1),0.).r,k); k=inside(m,r2)*w4.z; if(k>0.) h=mix(h,textureLod(h2,uvOf(m,r2),0.).r,k); k=inside(m,r3)*w4.w; if(k>0.) h=mix(h,textureLod(h3,uvOf(m,r3),0.).r,k);
 return max(h,0.); }`;
const FRAG = /* glsl */`
uniform float uLevel; uniform vec3 uCam; uniform float uHaze; uniform float uTime; uniform sampler2D clouds; uniform float uCloud; uniform vec3 uSunDir;
varying vec2 vM; varying vec3 vW; varying vec3 vUp;
vec3 hg(sampler2D s, vec2 uv, vec2 px, float foot, vec4 r){ // height and slope of one patch, per mercator unit
 vec2 e=max(px,vec2(foot)/(r.zw-r.xy)); float h=texture2D(s,uv).r; float a=texture2D(s,uv+vec2(e.x,0.)).r, b=texture2D(s,uv-vec2(e.x,0.)).r, c=texture2D(s,uv+vec2(0.,e.y)).r, d=texture2D(s,uv-vec2(0.,e.y)).r;
 vec2 span=2.*e*(r.zw-r.xy); return vec3(h,(max(a,0.)-max(b,0.))/span.x,(max(c,0.)-max(d,0.))/span.y); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
bool within(vec2 m, vec4 r){ if(r.x<-5.) return false; vec2 a=rel(m,r); return min(min(a.x,a.y),min(1.-a.x,1.-a.y))>.004; }
`;
export class Globe {
  constructor() { this.group = new THREE.Group(); this.world = null; this.patches = new Map(); this.jobs = new Map(); this.L1 = []; this.L2 = []; }
  async load(base, aniso = 8) { this.aniso = aniso;
    const [ci, hi, cl] = await Promise.all([load(base + 'world-c.webp'), load(base + 'world-h.png'), load(base + 'clouds.jpg')]), hw = hi.width, hh = hi.height, cv = new OffscreenCanvas(hw, hh), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(hi, 0, 0); const px = g.getImageData(0, 0, hw, hh).data, f = new Float32Array(hw * hh); for (let i = 0; i < f.length; i++) { const v = px[i * 4] * 256 + px[i * 4 + 1] - 11000; f[i] = v > 8850 ? 0 : v; }
    this.image = ci; this.world = this.make({ x0: 0, x1: 1, y0: 0, y1: 1, hw, hh, canvas: ci, f, lat: 0, size: 40075 }, 0); this.group.add(this.world.mesh);
    const ct = new THREE.Texture(cl); ct.wrapS = THREE.RepeatWrapping; ct.anisotropy = 4; ct.needsUpdate = true; this.u.clouds.value = ct; this.clouds = this.cloudShell(ct); this.group.add(this.clouds);
  }
  at(x, y) { return this.sample(this.world, x - Math.floor(x), y); }
  make(m, level) { const c = new THREE.Texture(m.canvas); c.colorSpace = THREE.SRGBColorSpace; c.anisotropy = this.aniso; c.generateMipmaps = true; c.minFilter = THREE.LinearMipmapLinearFilter; if (!level) c.wrapS = THREE.RepeatWrapping; c.needsUpdate = true; const { hw, hh } = m, q = new Uint16Array(hw * hh), f = new Float32Array(hw * hh); for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) { const v = m.f[y * hw + x], k = (hh - 1 - y) * hw + x; f[k] = v; q[k] = THREE.DataUtils.toHalfFloat(v); } const h = new THREE.DataTexture(q, hw, hh, THREE.RedFormat, THREE.HalfFloatType); h.minFilter = h.magFilter = THREE.LinearFilter; if (!level) h.wrapS = THREE.RepeatWrapping; h.needsUpdate = true;
    const o = { ...m, f, level, c, h, rect: new THREE.Vector4(m.x0, m.y0, m.x1, m.y1), px: new THREE.Vector2(1 / hw, 1 / hh) }; if (!this.u) this.uniforms(o); o.mesh = this.mesh(o); return o; }
  uniforms(W) { this.u = { uExag: { value: 1 }, uFoot: { value: 0 }, uCam: { value: new THREE.Vector3() }, uHaze: { value: 1 }, uTime: { value: 0 }, w4: { value: new THREE.Vector4(1, 0, 0, 0) }, clouds: { value: null }, uCloud: { value: 1 }, uSunDir: { value: new THREE.Vector3(1, 0, 0) } }; for (let i = 0; i < 4; i++) { this.u['c' + i] = { value: W.c }; this.u['h' + i] = { value: W.h }; this.u['r' + i] = { value: i ? BLANK.clone() : W.rect.clone() }; this.u[`t${i}_`] = { value: W.px.clone() }; } }
  // sharper maps around the given places: [{ lat, lon, d, head }]. Places that lie close together share one.
  async patchesFor(list, small, say, stop) { const want = []; for (const s of list) { const z = s.d * 1.15, a = s.head * Math.PI / 180, la = clamp(s.lat + Math.cos(a) * z * .16 / 111, -80, 80), lo = s.lon + Math.sin(a) * z * .16 / 111 / Math.cos(la * Math.PI / 180); for (const [lat, lon, size, level] of [[clamp(s.lat + 2, -78, 78), s.lon, Math.max(1200, z * 3.4), 1], [la, lo, z, 2]]) { const near = want.find((w) => w.level === level && w.size > size * .7 && w.size < size * 1.7 && Math.hypot((w.lat - lat) * 111, (((w.lon - lon + 540) % 360) - 180) * 111 * Math.cos(lat * Math.PI / 180)) < w.size * (level === 1 ? .22 : .13)); if (!near) want.push({ lat, lon, size, level }); } }
    for (const w of want) w.key = [w.level, w.lat.toFixed(3), w.lon.toFixed(3), Math.round(w.size)].join(); const world = { image: this.image, at: (x, y) => this.at(x, y) }; let done = 0, all = want.length; say?.(0, all);
    // every patch is asked for once, also when the page started on it earlier; four at a time
    const todo = [...want], next = async () => { for (let w; (w = todo.shift());) { if (stop?.()) return; if (!this.jobs.has(w.key)) this.jobs.set(w.key, patch(w, w.level === 1 ? (small ? 768 : 1100) : small ? 1024 : 1536, 512, world).then((q) => { const m = this.make(q, w.level); m.mesh.visible = false; this.patches.set(w.key, m); this.group.add(m.mesh); })); await this.jobs.get(w.key); say?.(++done, all); } }; await Promise.all([next(), next(), next(), next()]); if (stop) return;
    const keys = new Set(want.map((w) => w.key)); for (const [k, m] of this.patches) if (!keys.has(k)) { this.group.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh.material.dispose(); m.c.dispose(); m.h.dispose(); this.patches.delete(k); this.jobs.delete(k); } this.L1 = [...this.patches.values()].filter((m) => m.level === 1); this.L2 = [...this.patches.values()].filter((m) => m.level === 2); }
  mesh(m) {
    const world = m.level === 0, nx = world ? 640 : 300, ny = world ? 360 : nx, n = (nx + 1) * (ny + 1), P = new Float32Array(n * 3), U = new Float32Array(n * 3), M = new Float32Array(n * 2); const c = world ? [0, 0, 0] : vec(m.lat, lonOf((m.x0 + m.x1) / 2)).map((v) => v * R);
    for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) {
      let lat, x = m.x0 + (m.x1 - m.x0) * i / nx, y; if (world) { lat = 90 - 180 * j / ny; y = Math.abs(lat) > 85 ? (lat > 0 ? 0 : 1) : mercY(lat); } else { y = m.y0 + (m.y1 - m.y0) * j / ny; lat = latOf(y); }
      const v = vec(lat, lonOf(x)); for (let q = 0; q < 3; q++) { P[k * 3 + q] = v[q] * R - c[q]; U[k * 3 + q] = v[q]; } M[k * 2] = x; M[k * 2 + 1] = y; }
    const ik = world ? 'iw' : 'ip'; if (!this[ik]) { const I = new Uint32Array(nx * ny * 6); for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; } this[ik] = new THREE.BufferAttribute(I, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(U, 3)); g.setAttribute('merc', new THREE.BufferAttribute(M, 2)); g.setIndex(this[ik]);
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0, side: THREE.DoubleSide }); const lv = m.lv = { value: m.level }; mat.customProgramCacheKey = () => 'earth';
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, { uLevel: lv });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 merc; varying vec2 vM; varying vec3 vW; varying vec3 vUp;\n${SHARED}${VERT}`)
        .replace('#include <begin_vertex>', `vM=merc; vUp=normal; vec3 transformed=position+normal*heightAt(merc)*uExag*${(R / KM / 1000).toExponential()}; vW=(modelMatrix*vec4(transformed,1.)).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SHARED}${FRAG}`)
        .replace('#include <map_fragment>', /* glsl */`
          vec2 m=vM; if(uLevel<.5&&w4.y>.99&&within(m,r1)) discard; if(uLevel<1.5&&w4.z>.0&&within(m,r2)) discard; if(uLevel<2.5&&w4.w>.0&&within(m,r3)) discard;
          vec3 col=texture2D(c0,uvOf(m,r0)).rgb; vec3 H=hg(h0,uvOf(m,r0),t0_,uFoot,r0); float k; float deep=H.x;
          vec2 dx=dFdx(m),dy=dFdy(m);
          k=inside(m,r1)*w4.y; if(k>0.){ vec2 q=uvOf(m,r1); vec2 s=vec2(1.,-1.)/(r1.zw-r1.xy); col=mix(col,textureGrad(c1,q,dx*s,dy*s).rgb,k); H=mix(H,hg(h1,q,t1_,uFoot,r1),k); deep=H.x; }
          k=inside(m,r2)*w4.z; if(k>0.){ vec2 q=uvOf(m,r2); vec2 s=vec2(1.,-1.)/(r2.zw-r2.xy); col=mix(col,textureGrad(c2,q,dx*s,dy*s).rgb,k); H=mix(H,hg(h2,q,t2_,uFoot,r2),k); }
          k=inside(m,r3)*w4.w; if(k>0.){ vec2 q=uvOf(m,r3); vec2 s=vec2(1.,-1.)/(r3.zw-r3.xy); col=mix(col,textureGrad(c3,q,dx*s,dy*s).rgb,k); H=mix(H,hg(h3,q,t3_,uFoot,r3),k); }
          // grade the land: lift, warm, a little richer
          float lum=dot(col,vec3(.3,.59,.11)); vec3 land=mix(vec3(lum),col,1.28); land=pow(max(land,0.),vec3(.80,.83,.88))*vec3(1.14,1.07,.95); land*=1./(1.+max(0.,dot(land,vec3(.3,.59,.11))-.22)*.9);
          // lakes inside the land: blue, dark pixels turn to clear turquoise
          float slope=length(H.yz)/40075016.7; float bg=col.b/max(col.g,.002), br=col.b/max(col.r,.002); float lake=smoothstep(.07,.018,slope)*smoothstep(.44,.64,bg)*smoothstep(1.15,1.5,br)*smoothstep(.07,.035,lum)*step(1.,H.x); land=mix(land,vec3(.006,.13,.18)+land*.25,lake*.92);
          // sea by depth
          float sea=max(smoothstep(1.2,-.4,H.x),max(smoothstep(1.1,1.5,bg)*smoothstep(1.8,2.8,br)*smoothstep(.05,.03,lum)*smoothstep(30.,10.,H.x),smoothstep(.007,.004,lum)*smoothstep(40.,20.,H.x)))*step(abs(m.y-.5),.42); float dep=max(-deep,0.);
          vec3 water=mix(vec3(.014,.175,.235),vec3(.004,.062,.16),smoothstep(0.,110.,dep)); water=mix(water,vec3(.006,.045,.135),smoothstep(100.,4200.,dep)); water=mix(water,vec3(.004,.022,.075),smoothstep(3500.,7500.,dep));
          water*=.62; diffuseColor.rgb=mix(land,water,sea); float wet=max(sea,lake);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(1.,.55,wet);')
        .replace('#include <normal_fragment_begin>', /* glsl */`
          vec3 U=normalize(vUp); vec3 E=normalize(vec3(U.z,0.,-U.x)+vec3(1e-6)); vec3 Nn=cross(U,E); float cosl=max(.09,sqrt(max(0.,1.-U.y*U.y))); float per=1./(40075016.7*cosl);
          vec2 g=H.yz*per*uExag; g*=1.-sea; g=g/(1.+.22*length(g)); vec3 wn=normalize(U-E*g.x-Nn*g.y);
          if(wet>.01){ vec2 q=m*uCam.x; }
          vec3 normal=normalize((viewMatrix*vec4(wn,0.)).xyz); vec3 nonPerturbedNormal=normal; float faceDirection=1.;`)
        .replace('#include <normal_fragment_maps>', '')
        .replace('#include <opaque_fragment>', /* glsl */`
          vec3 Vd=normalize(cameraPosition-vW); float ndv=max(dot(U,Vd),0.); float day=smoothstep(-.12,.35,dot(U,uSunDir));
          float cl=0.; if(uCloud>.001){ vec2 cu=vec2(m.x+uTime*.0006,1.-acos(clamp(U.y,-1.,1.))/3.14159265); cl=texture2D(clouds,cu+vec2(.0025,.003)).b*uCloud; outgoingLight*=1.-.38*smoothstep(.2,.9,cl); }
          float dist=length(cameraPosition-vW); float air=(1.-exp(-dist*uHaze*pow(1.-ndv,4.2)))*.62; vec3 airCol=mix(vec3(.03,.07,.2),vec3(.33,.56,.95),day); outgoingLight=mix(outgoingLight,airCol,air);
          if(!(outgoingLight.r>=0.&&outgoingLight.g>=0.&&outgoingLight.b>=0.)) outgoingLight=diffuseColor.rgb*.35;
          #include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(g, mat); mesh.position.set(...c); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 0; return mesh;
  }
  cloudShell(ct) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { clouds: { value: ct }, uCloud: this.u.uCloud, uTime: this.u.uTime, uSunDir: this.u.uSunDir },
      vertexShader: 'varying vec3 vU; varying vec3 vW; void main(){ vU=normalize(position); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform sampler2D clouds; uniform float uCloud,uTime; uniform vec3 uSunDir; varying vec3 vU; varying vec3 vW; void main(){ vec3 U=normalize(vU); float lon=atan(-U.z,U.x)/6.2831853+.5; vec2 uv=vec2(lon+uTime*.0006,1.-acos(clamp(U.y,-1.,1.))/3.14159265); vec2 dx=dFdx(uv),dy=dFdy(uv); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); float c=textureGrad(clouds,uv,dx,dy).b; float a=smoothstep(.16,.85,c); float d=dot(U,uSunDir); float l=.05+.86*smoothstep(-.1,.7,d); float ndv=max(dot(U,normalize(cameraPosition-vW)),0.); gl_FragColor=vec4(vec3(l)*mix(vec3(.8,.88,1.),vec3(1.),a),a*.82*uCloud*smoothstep(0.,.25,ndv)); }` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(R * 1.0035, 192, 96), mat); m.renderOrder = 3; return m;
  }
  sample(m, x, y) { const u = clamp((x - m.x0) / (m.x1 - m.x0)) * m.hw - .5, v = (1 - clamp((y - m.y0) / (m.y1 - m.y0))) * m.hh - .5, i = clamp(Math.floor(u), 0, m.hw - 2), j = clamp(Math.floor(v), 0, m.hh - 2), a = clamp(u - i), b = clamp(v - j), k = j * m.hw + i, f = m.f; return mix(mix(f[k], f[k + 1], a), mix(f[k + m.hw], f[k + m.hw + 1], a), b); }
  has(m, x, y) { const d = ((x - (m.x0 + m.x1) / 2 + 1.5) % 1) - .5; return Math.abs(d) < (m.x1 - m.x0) / 2 && y > m.y0 && y < m.y1; }
  metres(lat, lon) { const x = mercX(lon), y = mercY(lat); let best = this.world; for (const m of this.patches.values()) if ((m.level > best.level || m.level === best.level && m.size < best.size) && this.has(m, x, y)) best = m; const c = (best.x0 + best.x1) / 2; return Math.max(0, this.sample(best, x + Math.floor(c - x + .5), y)); }
  update({ focus, d, camera, exag, time, sun }) {
    const u = this.u, lat = Math.asin(focus[1]) * 180 / Math.PI, lon = Math.atan2(-focus[2], focus[0]) * 180 / Math.PI, x = mercX(lon), y = mercY(lat);
    const near = (m) => { const s = m.x1 - m.x0, sy = m.y1 - m.y0, dx = Math.abs(((x - (m.x0 + m.x1) / 2 + 1.5) % 1) - .5), ox = Math.max(0, dx - s / 2), oy = Math.max(0, Math.abs(y - (m.y0 + m.y1) / 2) - sy / 2); return Math.hypot(ox, oy) / Math.min(s, sy); }, mid = (m) => Math.hypot(((x - (m.x0 + m.x1) / 2 + 1.5) % 1) - .5, y - (m.y0 + m.y1) / 2) / (m.x1 - m.x0);
    // the patch in use is the one that fits the camera's height best among those close by
    const fit = (m) => near(m) * 3 + Math.min(1, mid(m)) + .5 * Math.abs(Math.log(d * 1.15 / m.size)), pick = (l, k, f) => { const o = [...l].sort((a, b) => f(a) - f(b)).slice(0, k); return o; }, slots = [this.world, pick(this.L1, 1, (m) => near(m) + .2 * mid(m))[0], ...pick(this.L2, 2, fit)]; while (slots.length < 4) slots.push(undefined);
    this.world.mesh.visible = true; for (const m of this.patches.values()) m.mesh.visible = false; const w = [1, 0, 0, 0];
    slots.forEach((m, i) => { if (!m) { u['r' + i].value.copy(BLANK); u['c' + i].value = this.world.c; u['h' + i].value = this.world.h; return; } u['c' + i].value = m.c; u['h' + i].value = m.h; u['r' + i].value.copy(m.rect); u[`t${i}_`].value.copy(m.px); if (i) { w[i] = smooth(26, 14, d / m.size * (i === 1 ? 2.2 : .64)) * smooth(6, 3, near(m)); if (i === 1) w[i] = w[i] > .5 ? 1 : w[i] * 1.98; m.mesh.visible = i === 1 ? w[i] > .99 : w[i] > 0; } m.lv.value = i; });
    u.w4.value.set(...w); u.uExag.value = exag; u.uCam.value.copy(camera.position); u.uTime.value = time; u.uSunDir.value.copy(sun);
    u.uFoot.value = d / KM * .42 / 1080 / (2 * Math.PI) * .8; u.uCloud.value = smooth(1500, 6500, d); this.clouds.visible = u.uCloud.value > .001;
    u.uHaze.value = mix(.085, .012, smooth(Math.log(40), Math.log(3000), Math.log(d))) * (d > 9000 ? mix(1, .22, smooth(9000, 30000, d)) : 1);
  }
}
