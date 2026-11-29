// Glyphwake: the source-style ASCII renderer for the forge and gear previews.
// Black ground; letters sit in bands that follow the form (rings round a coif, stripes down a greave);
// the lit side is dense (8 S 3), the turning side thins (c ( ) o), the dark side is empty; a thin
// outline of / \ | _ - traces the silhouette.
(function () {
  'use strict';
  const GW = window.GW;
  const SV = GW.SrcView = {};
  const RAMP = " .,:c()o3S8";   // by brightness
  const EDGE = "-|/\\_";       // outline: horizontal, vertical, two diagonals, floor
  const CHARS = RAMP + EDGE, NC = CHARS.length;
  let atlas = null, rt = null, rt2 = null, mat = null, colMat = null, post = null, quad = null, pcam = null, pscene = null;

  function makeAtlas() {
    const cw = 32, ch = 48, c = document.createElement('canvas'); c.width = cw * NC; c.height = ch;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff'; g.font = 'bold 38px "JetBrains Mono", "DejaVu Sans Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < NC; i++) g.fillText(CHARS[i], i * cw + cw / 2, ch / 2 + 2);
    const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
  }
  function init() {
    atlas = makeAtlas();
    rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
    // pass 1: brightness, band phase, band index, coverage
    mat = new THREE.ShaderMaterial({
      uniforms: { uInv: { value: new THREE.Matrix4() }, uFreq: { value: 15 }, uLight: { value: new THREE.Vector3(-0.5, 0.7, 0.6).normalize() } },
      vertexShader: `
        #include <common>
        #include <skinning_pars_vertex>
        uniform mat4 uInv; varying vec3 vN; varying vec3 vO; varying vec3 vV;
        void main() {
          vec3 objectNormal = normal; vec3 transformed = position;
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <skinning_vertex>
          vec4 p = vec4(transformed, 1.0); vec3 n = objectNormal;
          #ifdef USE_INSTANCING
            p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
          #endif
          vec4 w = modelMatrix * p;
          vN = normalize(mat3(modelMatrix) * n); vO = (uInv * w).xyz; vV = normalize(cameraPosition - w.xyz);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uFreq; uniform vec3 uLight; varying vec3 vN; varying vec3 vO; varying vec3 vV;
        void main() {
          vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
          float lam = max(dot(n, uLight), 0.0), rim = pow(1.0 - max(dot(n, vV), 0.0), 3.0) * 0.35;
          float lum = clamp(lam * 0.95 + rim, 0.0, 1.0);
          float b = vO.y * uFreq + 0.35 * sin(atan(vO.z, vO.x) * 2.0);   // rings round the form, gently wavering
          gl_FragColor = vec4(lum, fract(b), fract(floor(b) * 0.137), 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    // pass 1b: each part's own colour (its material's colour, plus any glow), so glyphs take the material's hue
    rt2 = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    colMat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } },
      vertexShader: `
        #include <common>
        #include <skinning_pars_vertex>
        void main() { vec3 transformed = position;
          #include <skinbase_vertex>
          #include <skinning_vertex>
          vec4 p = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            p = instanceMatrix * p;
          #endif
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * p; }`,
      fragmentShader: `uniform vec3 uCol; uniform vec3 uGlow; void main() { gl_FragColor = vec4(uCol, clamp(max(max(uGlow.r, uGlow.g), uGlow.b), 0.0, 1.0)); }`, side: THREE.DoubleSide });
    // pass 2: glyphs per cell
    post = new THREE.ShaderMaterial({
      uniforms: { tCol: { value: null }, tSrc: { value: null }, tAtlas: { value: atlas }, uRes: { value: new THREE.Vector2() }, uCell: { value: new THREE.Vector2(9, 15) }, uTint: { value: new THREE.Color(1, 1, 1) }, uNC: { value: NC } },
      vertexShader: `varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tCol; uniform sampler2D tSrc; uniform sampler2D tAtlas; uniform vec2 uRes; uniform vec2 uCell; uniform vec3 uTint; uniform float uNC; varying vec2 vU;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        vec4 at(vec2 c) { return texture2D(tSrc, (c + 0.5) * uCell / uRes); }
        void main() {
          vec2 fc = vU * uRes, cell = floor(fc / uCell), cuv = fract(fc / uCell);
          vec4 s = at(cell);
          float l = at(cell + vec2(-1.0, 0.0)).a, r = at(cell + vec2(1.0, 0.0)).a, d = at(cell + vec2(0.0, -1.0)).a, u = at(cell + vec2(0.0, 1.0)).a;
          float ul = at(cell + vec2(-1.0, 1.0)).a, ur = at(cell + vec2(1.0, 1.0)).a, dl = at(cell + vec2(-1.0, -1.0)).a, dr = at(cell + vec2(1.0, -1.0)).a;
          float gi = -1.0, bright = 0.0;
          bool edge = false;   // a single outline, just outside the form
          bool outside = s.a < 0.5 && (l + r + u + d) > 0.5;
          if (edge || outside) {   // the outline: pick the stroke from the coverage gradient
            float gx = (r + ur + dr) - (l + ul + dl), gy = (u + ul + ur) - (d + dl + dr);
            float a = atan(gy, gx); float aa = mod(a + 3.14159, 3.14159);
            float k = aa < 0.39 || aa > 2.75 ? 1.0 : aa < 1.18 ? 3.0 : aa < 1.96 ? 0.0 : 2.0;   // | (left/right side), \\, - (top/bottom), /
            if (outside && gy > 0.5 && abs(gx) < 0.6) k = 4.0;   // under the form: a floor line
            gi = 11.0 + k; bright = edge ? 0.75 : 0.5;
          } else if (s.a > 0.5) {
            float lum = s.r;
            float band = s.g;
            if (lum > 0.07 && band < 0.62) {   // glyphs ride the bands; the gaps between them stay dark
              float idx = clamp(floor(lum * 10.5 + (h(cell + s.b * 31.0) - 0.5) * 2.2), 1.0, 10.0);
              gi = idx; bright = 0.35 + 0.75 * lum;
            }
          }
          // under the letters, the form itself in soft shade (per pixel): the piece reads as a solid in 3D
          vec4 px = texture2D(tSrc, vU), mc = texture2D(tCol, vU), cc = texture2D(tCol, (cell + 0.5) * uCell / uRes);
          vec3 hue = cc.rgb / max(max(max(cc.rgb.r, cc.rgb.g), cc.rgb.b), 0.05), hueP = mc.rgb / max(max(max(mc.rgb.r, mc.rgb.g), mc.rgb.b), 0.05);
          vec3 body = hueP * uTint * (0.012 + 0.07 * pow(px.r, 1.6)) * px.a;   // the solid form, dimly, in its own colour
          if (gi < 0.0) { gl_FragColor = vec4(body, 1.0); return; }
          float g = texture2D(tAtlas, vec2((gi + cuv.x) / uNC, cuv.y)).r;
          vec3 gc = gi > 10.5 ? vec3(0.72, 0.74, 0.8) : mix(hue, vec3(1.0), 0.18 + 0.3 * s.r) * (1.0 + cc.a * 0.8);   // letters in the material's hue; glowing parts brighter
          gl_FragColor = vec4(body + uTint * gc * g * bright, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false;
    pscene = new THREE.Scene(); pscene.add(quad); pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // render `scene` through `cam` in the source style. root: the object whose local space the bands follow.
  SV.render = function (renderer, scene, cam, root, o) {
    if (!rt) init(); o = o || {};
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2()), dpr = renderer.getPixelRatio();
    if (rt.width !== sz.x || rt.height !== sz.y) rt.setSize(sz.x, sz.y);
    root.updateMatrixWorld(true); mat.uniforms.uInv.value.copy(root.matrixWorld).invert();
    mat.uniforms.uFreq.value = o.freq || 15;
    const camDir = new THREE.Vector3(); cam.getWorldDirection(camDir);
    mat.uniforms.uLight.value.set(-0.55, 0.75, 0).add(camDir.clone().multiplyScalar(-0.7)).normalize();
    const prevO = scene.overrideMaterial, prevB = scene.background, prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
    // only the piece itself: no floor, no orbiting rune flecks
    const hidden = []; scene.children.forEach(ch => { if (ch !== root && ch.visible && !ch.isLight) { ch.visible = false; hidden.push(ch); } });
    const col = new THREE.Color();
    root.traverse(o => { if (!o.isMesh) return; const m0 = o.material, u = m0 && m0.uniforms;
      const c0 = o.userData.col || (u && u.uColor ? u.uColor.value : m0 && m0.color) || col.setRGB(0.8, 0.8, 0.8), e0 = u && u.uEmissive ? u.uEmissive.value : null;
      o.onBeforeRender = (r, s2, c2, g2, mt) => { if (mt === colMat) { colMat.uniforms.uCol.value.copy(c0); colMat.uniforms.uGlow.value.copy(e0 || col.setRGB(0, 0, 0)); colMat.uniformsNeedUpdate = true; } }; });
    if (rt2.width !== sz.x || rt2.height !== sz.y) rt2.setSize(sz.x, sz.y);
    scene.overrideMaterial = colMat; scene.background = null;
    renderer.setRenderTarget(rt2); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
    scene.overrideMaterial = mat;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
    scene.overrideMaterial = prevO; scene.background = prevB; hidden.forEach(ch => { ch.visible = true; });
    post.uniforms.tSrc.value = rt.texture; post.uniforms.tCol.value = rt2.texture; post.uniforms.uRes.value.set(sz.x, sz.y);
    const k = (o.cell || 1) * dpr; post.uniforms.uCell.value.set(Math.round(9 * k), Math.round(15 * k));
    if (o.tint) post.uniforms.uTint.value.copy(o.tint); else post.uniforms.uTint.value.setRGB(0.95, 0.94, 0.9);
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(pscene, pcam);
    renderer.setClearColor(prevC, prevA);
  };
})();
