/* What the player points at in the picture, and the small menu that opens there. */
(function () {
  const { max, min, round } = Math, TALL = 48;                                     // how many pixels below a click in the sky are looked at for a skyline
  /* Draws the one column of pixels under the pointer once more and reads how far off it is, so that a tree, a roof or a mountain each count where they are seen. */
  class Eye {
    constructor(renderer /*: Renderer */) {
      this.r = renderer; const t = this.t = new THREE.WebGLRenderTarget(1, TALL, { colorSpace: THREE.SRGBColorSpace }); t.isXRRenderTarget = true; t.texture.internalFormat = 'RGBA8';          // as in Nature.Glare: with the same settings as the page, no shader has to be made again
      t.depthTexture = new THREE.DepthTexture(1, TALL, THREE.UnsignedIntType); this.out = new THREE.WebGLRenderTarget(1, TALL, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.px = new Uint8Array(TALL * 4);
      const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { d: { value: t.depthTexture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform highp sampler2D d;void main(){float z=texture2D(d,u).r;vec4 c=fract(z*vec4(1.,255.,65025.,16581375.));gl_FragColor=c-c.yzww*vec4(1./255.,1./255.,1./255.,0.);}' });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); sheet.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(sheet); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    /* The point of the world at x, y of a page of w by h, or null for the sky. hide: takes away what does not count and gives a function that brings it back. sea: height of the water, which is seen through, or null */
    look(scene, camera, x, y, w, h, hide, sea /*: Number | Null */) {
      const r = this.r, c = camera.clone(), hook = scene.onBeforeRender, auto = r.shadowMap.autoUpdate, was = r.getRenderTarget(), back = hide(), px = this.px; c.setViewOffset(w, h, x, y, 1, TALL); c.updateMatrixWorld(true); scene.onBeforeRender = () => { }; r.shadowMap.autoUpdate = false;
      try { r.setRenderTarget(this.t); r.clear(); r.render(scene, c); r.setRenderTarget(this.out); r.render(this.sc, this.flat); r.readRenderTargetPixels(this.out, 0, 0, 1, TALL, px); } finally { r.setRenderTarget(was); scene.onBeforeRender = hook; r.shadowMap.autoUpdate = auto; back(); }
      const eye = c.position, at = new THREE.Vector3();
      for (let k = 0; k < TALL; k++) {
        const o = (TALL - 1 - k) * 4, z = px[o] / 255 + px[o + 1] / 65025 + px[o + 2] / 16581375 + px[o + 3] / 4228250625, seen = z < 0.9999995 && z > 0; at.set(0, 1 - (k + 0.5) / TALL * 2, seen ? z * 2 - 1 : 0.5).unproject(c); const dy = at.y - eye.y;
        if (sea !== null && dy < 0 && eye.y > sea && (!seen || at.y < sea)) { const t = (sea - eye.y) / dy; at.sub(eye).multiplyScalar(t).add(eye); if (at.distanceTo(eye) < 9000) return at; continue; }
        if (seen) return at;
      }
      return null;
    }
  }
  /* The menu at the pointer. items: what each button says and does. It keeps inside the page, and closes with a choice, a click elsewhere or Escape */
  /** type Item = { text: String, main?: Boolean, off?: Boolean, act: () => Undefined } */
  class Sheet {
    constructor(el, view) { this.el = el; this.view = view; }
    get open() { return !this.el.hidden; }
    show(x, y, title, note, items /*: Item[] */) {
      const el = this.el, h = document.createElement('h2'), p = document.createElement('p'); h.textContent = title; p.textContent = note; el.setAttribute('aria-label', title);
      el.replaceChildren(h, p, ...items.map(q => { const b = document.createElement('button'); b.className = q.main ? 'start' : 'quiet'; b.textContent = q.text; b.disabled = !!q.off; b.setAttribute('role', 'menuitem'); b.onclick = () => { this.close(); q.act(); }; return b; }));
      el.hidden = false; const w = el.offsetWidth, t = el.offsetHeight, gap = 14; el.style.left = `${round(max(8, x + gap + w > innerWidth - 8 ? x - gap - w : x + gap))}px`; el.style.top = `${round(max(8, min(y - 20, innerHeight - t - 8)))}px`;
    }
    close() { if (this.el.hidden) return; this.el.hidden = true; this.view.focus({ preventScroll: true }); }
  }
  /* A click or tap: down and up again in the same place, soon */
  const clicks = (el, f) => { let at /*: { x: Number, y: Number, t: Number, id: Number } | Null */ = null; el.addEventListener('pointerdown', e => { at = e.isPrimary || e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId } : null; }); el.addEventListener('pointerup', e => { const a = at; at = null; if (a && a.id === e.pointerId && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 9 && e.timeStamp - a.t < 600) f(e.clientX, e.clientY); }); };
  const Pointer = { Eye, Sheet, clicks };
  window.Pointer = Pointer;
})();
