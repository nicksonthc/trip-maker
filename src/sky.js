// Stars, the big month behind the horizon, and the air around the planet.
import * as THREE from 'three';
import { R, KM, smooth, mix } from './plan.js';
export class Sky {
  constructor() {
    this.group = new THREE.Group(); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, n = 5200, P = [], C = [];
    for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - z * z); P.push(q * Math.cos(a) * 3000, z * 3000, q * Math.sin(a) * 3000); const b = Math.pow(rnd(), 7) * 1.5 + .12, w = rnd(); C.push(b * (.85 + .3 * w), b, b * (1.2 - .3 * w)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { px: { value: 1 } }, vertexShader: 'varying vec3 vC; uniform float px; void main(){ vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=px*(1.7+2.2*color.g); }', fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*smoothstep(1.,.1,d),1.); }' })); this.stars.renderOrder = -30; this.stars.frustumCulled = false;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.air = new THREE.Mesh(tri, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { inv: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, H: { value: 1 }, dens: { value: 1 }, sun: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,.5,1.); }',
      fragmentShader: `varying vec2 v; uniform mat4 inv; uniform vec3 cam,sun; uniform float H,dens; const float R=${R.toFixed(1)};
        void main(){ vec4 q=inv*vec4(v,1.,1.); vec3 d=normalize(q.xyz/q.w-cam); float b=dot(cam,d), c=dot(cam,cam), T=R+H*7.; float D=b*b-c+T*T; if(D<0.){ gl_FragColor=vec4(0.); return; } float s=sqrt(D), a=max(-b-s,0.), e=-b+s; if(e<0.){ gl_FragColor=vec4(0.); return; } float G=b*b-c+R*R; if(G>0.&&-b-sqrt(G)>0.) e=min(e,-b-sqrt(G));
          float tau=0.,lit=0.; const int N=24; for(int i=0;i<N;i++){ vec3 p=cam+d*(a+(e-a)*(float(i)+.5)/float(N)); float r=length(p); float k=exp(-max(r-R,0.)/H)*(e-a)/float(N); tau+=k; lit+=k*smoothstep(-.18,.45,dot(p/r,sun)); } lit/=max(tau,1e-6); tau*=dens; float A=1.-exp(-tau);
          vec3 col=mix(vec3(.16,.42,1.),vec3(.52,.76,1.),smoothstep(.25,1.,A)); float g=pow(max(dot(d,sun),0.),6.); col=mix(col,vec3(1.,.9,.78),g*.12); gl_FragColor=vec4(col*A*lit*1.05,A*mix(.25,.9,lit)); }` })); this.air.renderOrder = -10; this.air.frustumCulled = false;
    // the month: a sheet of lettering that belongs to the camera and stands behind the planet
    this.cv = document.createElement('canvas'); this.cv.width = 2048; this.cv.height = 1024; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.word = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: this.tex }, a: { value: 0 }, box: { value: new THREE.Vector4() } }, vertexShader: 'varying vec2 vUv; uniform vec4 box; void main(){ vUv=uv; gl_Position=vec4(box.xy+position.xy*box.zw,.5,1.); }', fragmentShader: 'uniform sampler2D map; uniform float a; varying vec2 vUv; void main(){ vec4 c=texture2D(map,vUv); gl_FragColor=vec4(c.rgb*mix(.72,1.12,vUv.y),c.a*a); }' })); this.word.renderOrder = -20; this.word.frustumCulled = false;
    this.group.add(this.stars, this.word, this.air);
  }
  setWord(text) { if (text === this.text) return; this.text = text; const g = this.cv.getContext('2d'); g.clearRect(0, 0, 2048, 1024); let s = 1000; g.font = `900 ${s}px Big`; g.letterSpacing = '0px'; const w = g.measureText(text).width; s = Math.min(1180, s * 1960 / w); g.font = `900 ${s}px Big`; const tw = g.measureText(text).width; this.capH = s * .72; g.fillStyle = '#fff3dc'; g.textBaseline = 'alphabetic'; g.fillText(text, (2048 - tw) / 2, 940); this.top = (940 - this.capH) / 1024; this.base = 940 / 1024; this.tex.needsUpdate = true; }
  // rise 0..1: 0 = below the horizon, 1 = standing on it. horizon = its height on screen (-1..1)
  update({ camera, sun, d, alt, horizon, rise, alpha, width = .9, px, sink = .12 }) {
    this.stars.position.copy(camera.position); this.stars.material.uniforms.px.value = px; const u = this.air.material.uniforms; u.inv.value.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).invert(); u.cam.value.copy(camera.position); u.sun.value.copy(sun);
    const H = mix(9, 95, smooth(Math.log(60), Math.log(20000), Math.log(alt))) * R / KM; u.H.value = H; u.dens.value = .075 / Math.sqrt(H * 100) / Math.sqrt(H / .14) * mix(1.5, .95, smooth(100, 5000, alt));
    const aspect = camera.aspect, w = width * 2, h = w * aspect * .5; const capTop = this.top ?? .1, base = this.base ?? .9, cap = (base - capTop) * h; const y = horizon + (h / 2 - (1 - base) * h) - cap * (sink + (1 - rise) * (1.02 - sink)); const m = this.word.material.uniforms; m.box.value.set(0, y, w, h); m.a.value = alpha; this.word.visible = alpha > .003 && rise > .002;
  }
}
