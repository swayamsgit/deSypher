// globe.js - interactive 3D Earth built from real NASA imagery (Blue Marble day side, Black Marble night side).
import * as THREE from '../vendor/three.module.js';

const D2R = Math.PI / 180;
export const latLonToVec = (lat, lon, r = 1) => {
  const phi = (90 - lat) * D2R, th = (lon + 180) * D2R;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
};

const earthVert = `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const earthFrag = `uniform sampler2D dayT; uniform sampler2D nightT; uniform vec3 sun; uniform float boost;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 n=normalize(vN); float d=dot(n,normalize(sun));
  float k=smoothstep(-0.18,0.22,d);
  vec3 day=texture2D(dayT,vUv).rgb; vec3 night=texture2D(nightT,vUv).rgb;
  vec3 col=mix(night*1.5+day*0.05, day*(0.78+0.5*max(d,0.)), k);
  vec3 v=normalize(cameraPosition-vW); float f=pow(1.-max(dot(n,v),0.),3.);
  col+=vec3(0.18,0.62,0.85)*f*0.55*boost;
  float tw=smoothstep(0.,0.35,d)*(1.-smoothstep(0.35,0.9,d)); col+=vec3(1.,0.55,0.25)*tw*0.07;
  gl_FragColor=vec4(col,1.);
}`;
const atmoFrag = `varying vec3 vN; varying vec3 vW; uniform vec3 sun;
void main(){ vec3 v=normalize(cameraPosition-vW); float i=pow(0.72-dot(normalize(vN),v),3.2);
  float lit=0.35+0.65*smoothstep(-0.4,0.5,dot(normalize(vN),normalize(sun)));
  gl_FragColor=vec4(0.25,0.75,1.0,1.)*i*0.75*lit; }`;

export function createGlobe(container, opts = {}) {
  const { pins = [], onPin, onPick, onHover, interactive = true, autoRotate = true, startLat = 20, startLon = 80, dist = 3.4, tiles: useTiles = false } = opts;
  const minZ = useTiles ? 1.1 : 1.5, minWheel = useTiles ? 1.1 : 1.7;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, useTiles ? 0.01 : 0.1, 100);
  const loader = new THREE.TextureLoader();
  const tex = (u) => { const t = loader.load(u, () => opts.onReady && !tex.fired && (tex.fired = (tex.loaded = (tex.loaded || 0) + 1) >= 2 && (opts.onReady(), true))); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; };
  const sun = new THREE.Vector3(1, 0.25, 0.6);
  const mat = new THREE.ShaderMaterial({ vertexShader: earthVert, fragmentShader: earthFrag, uniforms: { dayT: { value: tex('assets/day.jpg') }, nightT: { value: tex('assets/night.jpg') }, sun: { value: sun }, boost: { value: 1 } } });
  const earth = new THREE.Group(); scene.add(earth);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), mat); earth.add(sphere);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.14, 64, 64), new THREE.ShaderMaterial({ vertexShader: earthVert, fragmentShader: atmoFrag, uniforms: { sun: { value: sun } }, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  scene.add(atmo);
  // stars
  const N = 1800, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 20); pos.set([v.x, v.y, v.z], i * 3); const c = 0.55 + Math.random() * 0.45, tint = Math.random(); col.set([c * (0.8 + 0.2 * tint), c * 0.95, c], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, sizeAttenuation: true, transparent: true, opacity: 0.9 })); scene.add(stars);
  // pins
  const pinGroup = new THREE.Group(); earth.add(pinGroup);
  const pinMeshes = [], rings = [];
  const dotGeo = new THREE.SphereGeometry(0.014, 12, 12), ringGeo = new THREE.RingGeometry(0.02, 0.026, 40);
  const keep = [];
  function setPins(list) {
    pinGroup.clear(); pinMeshes.length = 0; rings.length = 0;
    keep.forEach((o) => pinGroup.add(o));
    list.forEach((p, i) => {
      const v = latLonToVec(p.lat, p.lon, 1.006);
      const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: p.color || 0x58efd5 })); dot.position.copy(v); dot.userData = p; pinGroup.add(dot); pinMeshes.push(dot);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.copy(v); hit.userData = p; pinGroup.add(hit); pinMeshes.push(hit);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: p.color || 0x58efd5, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      ring.position.copy(v); ring.lookAt(v.clone().multiplyScalar(2)); ring.userData.phase = i * 0.7; pinGroup.add(ring); rings.push(ring);
    });
  }
  setPins(pins);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.04, 32), new THREE.MeshBasicMaterial({ color: 0xffb454, side: THREE.DoubleSide, transparent: true })); marker.visible = false; pinGroup.add(marker); keep.push(marker);


  // ---- zoom-detail layer: NASA GIBS Blue Marble tiles (public WMTS, no key) draped over the base globe as you zoom in ----
  const TILE_URL = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/';
  const ZMIN = 4, ZMAX = 8, tileGroup = new THREE.Group(); earth.add(tileGroup);
  const tiles = new Map(); let lastTileCheck = 0, tileOn = false;
  const tileFrag = `uniform sampler2D map; uniform vec3 sun; uniform float fade; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){ vec3 n=normalize(vN); float d=dot(n,normalize(sun)); float k=smoothstep(-0.18,0.22,d);
    vec3 day=texture2D(map,vUv).rgb; vec3 col=day*mix(0.72,0.78+0.5*max(d,0.),k);
   
    gl_FragColor=vec4(col,fade); }`;
  const mercLat = (ty, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * ty / Math.pow(2, z)))) / D2R;
  function tileGeometry(z, x, y) {
    const n = 6, pos = [], uv = [], idx = [], N = Math.pow(2, z);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const lat = mercLat(y + i / n, z), lon = (x + j / n) / N * 360 - 180;
      const v = latLonToVec(lat, lon, 1); pos.push(v.x, v.y, v.z); uv.push(j / n, 1 - i / n);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  function addTile(z, x, y, key) {
    const t = { z, x, y, key, mesh: null, seen: performance.now(), ready: false, failed: false };
    tiles.set(key, t);
    const texture = loader.load(TILE_URL + z + '/' + y + '/' + x + '.jpeg', () => { t.ready = true; t.at = performance.now(); }, undefined, () => { t.failed = true; });
    texture.colorSpace = THREE.NoColorSpace; texture.anisotropy = 4; texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    const m = new THREE.ShaderMaterial({ vertexShader: earthVert, fragmentShader: tileFrag, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { map: { value: texture }, sun: { value: sun }, fade: { value: 0 } } });
    const mesh = new THREE.Mesh(tileGeometry(z, x, y), m); mesh.scale.setScalar(1 + 0.00015 * z); mesh.renderOrder = z - 20; mesh.visible = false; tileGroup.add(mesh); t.mesh = mesh;
  }
  function dropTile(t) { tileGroup.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.uniforms.map.value.dispose(); t.mesh.material.dispose(); tiles.delete(t.key); }
  function updateTiles(now) {
    const d = zoom, h = d - 1, H = renderer.domElement.height;
    const want = new Set();
    if (h < 1.3) {
      const c = earth.worldToLocal(new THREE.Vector3(0, 0, 1)).normalize(); const lat0 = Math.asin(c.y) / D2R, lon0 = Math.atan2(c.z, -c.x) / D2R - 180;
      const asp = renderer.domElement.width / Math.max(1, H), half = Math.atan(Math.tan(19 * D2R) * Math.sqrt(1 + asp * asp));
      const rho = Math.min(Math.acos(1 / d), Math.max(0.02, Math.asin(Math.min(1, d * Math.sin(half))) - half)) + 0.02;
      let z = Math.round(Math.log2((2 * Math.PI * H) / (2 * 0.3443 * Math.max(h, 0.02) * 256)));
      z = Math.max(ZMIN, Math.min(ZMAX, z));
      const range = (zz) => {
        const N = Math.pow(2, zz), la0 = Math.max(-85, lat0 - rho / D2R), la1 = Math.min(85, lat0 + rho / D2R);
        const cosL = Math.max(0.05, Math.cos(Math.min(85, Math.abs(lat0) + rho / D2R) * D2R)), dl = Math.min(180, rho / D2R / cosL);
        const ty = (la) => Math.floor((1 - Math.asinh(Math.tan(la * D2R)) / Math.PI) / 2 * N);
        const y0 = Math.max(0, ty(la1)), y1 = Math.min(N - 1, ty(la0)), x0 = Math.floor((lon0 - dl + 180) / 360 * N), x1 = Math.floor((lon0 + dl + 180) / 360 * N);
        return { N, y0, y1, x0, x1, n: (y1 - y0 + 1) * Math.min(N, x1 - x0 + 1) };
      };
      while (z > ZMIN && range(z).n > 56) z--;
      for (let zz = ZMIN; zz <= z; zz++) {
        const { N, y0, y1, x0, x1 } = range(zz);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= Math.min(x1, x0 + N - 1); x++) { const xm = ((x % N) + N) % N, key = zz + '/' + xm + '/' + y; want.add(key); if (!tiles.has(key)) addTile(zz, xm, y, key); }
      }
    }
    tiles.forEach((t) => { if (want.has(t.key)) t.seen = now; else if (now - t.seen > 4000 || tiles.size > 110) dropTile(t); });
    tileOn = want.size > 0;
    const att = document.getElementById('att'); if (att) att.style.opacity = tileOn ? '1' : '0';
  }
  function fadeTiles(now) { tiles.forEach((t) => { if (t.ready && !t.failed) { const u = t.mesh.material.uniforms.fade; u.value = Math.min(1, (now - t.at) / 350); t.mesh.visible = u.value > 0; } }); }

  // camera orbit state
  let rotY = -(startLon + 90) * D2R, rotX = startLat * D2R, vY = 0, vX = 0, zoom = dist, targetZoom = dist, dragging = false, moved = 0, last = null, hovered = null, auto = autoRotate, flyTo = null;
  function resize() { const w = container.clientWidth || 1, h = container.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; if (opts.offsetX) camera.setViewOffset(w, h, -w * opts.offsetX, 0, w, h); camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(container); resize();
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const el = renderer.domElement;
  function setMouse(e) { const r = el.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera); }
  function pickSphere() { const h = ray.intersectObject(sphere)[0]; if (!h) return null; const p = earth.worldToLocal(h.point.clone()).normalize(); return { lat: Math.asin(p.y) / D2R, lon: Math.atan2(p.z, -p.x) / D2R - 180 }; }
  function normLon(l) { return ((l + 540) % 360) - 180; }
  if (interactive) {
    const ptrs = new Map(); let pinch0 = 0, zoom0 = 0;
    const pdist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    el.addEventListener('pointerdown', (e) => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2) { pinch0 = pdist(); zoom0 = targetZoom; moved = 99; } dragging = true; moved = 0; last = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; auto = false; flyTo = null; });
    el.addEventListener('pointermove', (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) { if (pinch0) targetZoom = Math.max(minZ, Math.min(5, zoom0 * pinch0 / Math.max(pdist(), 1))); moved = 99; return; }
      if (dragging) { const dx = e.clientX - last[0], dy = e.clientY - last[1]; moved += Math.abs(dx) + Math.abs(dy); last = [e.clientX, e.clientY]; const k = useTiles ? 0.0055 * Math.max(zoom - 1, 0.04) / 2.4 : 0.0055 * zoom / 3; vY = dx * k; vX = dy * k; rotY += vY; rotX = Math.max(-1.3, Math.min(1.3, rotX + vX)); }
      else { setMouse(e); const h = ray.intersectObjects(pinMeshes)[0]; const p = h ? h.object.userData : null; if (p !== hovered) { hovered = p; el.style.cursor = p ? 'pointer' : 'grab'; onHover?.(p, e); } else if (p) onHover?.(p, e); }
    });
    el.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); dragging = false; });
    el.addEventListener('pointerup', (e) => {
      const wasPinch = ptrs.size >= 2; ptrs.delete(e.pointerId); if (wasPinch) { dragging = false; return; }
      dragging = false; el.style.cursor = hovered ? 'pointer' : 'grab';
      if (moved < 6) { setMouse(e); const h = ray.intersectObjects(pinMeshes)[0]; if (h) onPin?.(h.object.userData); else { const g = pickSphere(); if (g) { marker.position.copy(latLonToVec(g.lat, g.lon, 1.008)); marker.lookAt(marker.position.clone().multiplyScalar(2)); marker.visible = true; onPick?.(g); } } }
    });
    el.addEventListener('wheel', (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); targetZoom = Math.max(minWheel, Math.min(5, targetZoom * (1 + e.deltaY * 0.001))); auto = false; }, { passive: false });
  }
  let t0 = performance.now(), raf, running = true, visible = true;
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(container);
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!running || !visible) return;
    const dt = Math.min((now - t0) / 1000, 0.05); t0 = now; const t = now / 1000;
    if (flyTo) { rotY += (flyTo.y - rotY) * Math.min(1, dt * 3.5); rotX += (flyTo.x - rotX) * Math.min(1, dt * 3.5); targetZoom = flyTo.z; if (Math.abs(flyTo.y - rotY) + Math.abs(flyTo.x - rotX) < 0.002) flyTo = null; }
    else if (!dragging) { if (auto) rotY += dt * 0.07; rotY += vY; vY *= 0.94; rotX = Math.max(-1.3, Math.min(1.3, rotX + vX)); vX *= 0.94; }
    zoom += (targetZoom - zoom) * Math.min(1, dt * 5);
    earth.rotation.set(rotX, rotY, 0);
    camera.position.set(0, 0, zoom); camera.lookAt(0, 0, 0);
    if (useTiles) { if (now - lastTileCheck > 250) { lastTileCheck = now; updateTiles(now); } fadeTiles(now); }
    stars.rotation.y = t * 0.002;
    sun.set(0.9 + 0.5 * Math.cos(t * 0.05), 0.35, 1.0 + 0.4 * Math.sin(t * 0.05));
    const ps = useTiles ? Math.max(0.1, Math.min(1, (zoom - 1) / 1.4)) : 1;
    rings.forEach((r) => { const k = ((t * 0.55 + r.userData.phase) % 1); r.scale.setScalar((1 + k * 1.6) * ps); r.material.opacity = (1 - k) * 0.7; });
    pinMeshes.forEach((m) => { if (m.material.visible !== false) m.scale.setScalar(ps); });
    marker.scale.setScalar((1 + 0.15 * Math.sin(t * 5)) * ps);
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  // square area outline (lat/lon box) and a movable selection marker
  const areaLine = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffc46b })); areaLine.visible = false; pinGroup.add(areaLine); keep.push(areaLine);
  const areaFill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); areaFill.visible = false; pinGroup.add(areaFill); keep.push(areaFill);
  function setArea(lat, lon, half) {
    if (half == null) { areaLine.visible = false; areaFill.visible = false; return; }
    const pts = [], n = 14, la0 = Math.max(-89.5, lat - half), la1 = Math.min(89.5, lat + half), lo0 = lon - half, lo1 = lon + half;
    for (let i = 0; i < n; i++) pts.push(latLonToVec(la0, lo0 + (lo1 - lo0) * i / n, 1.007));
    for (let i = 0; i < n; i++) pts.push(latLonToVec(la0 + (la1 - la0) * i / n, lo1, 1.007));
    for (let i = 0; i < n; i++) pts.push(latLonToVec(la1, lo1 - (lo1 - lo0) * i / n, 1.007));
    for (let i = 0; i < n; i++) pts.push(latLonToVec(la1 - (la1 - la0) * i / n, lo0, 1.007));
    areaLine.geometry.dispose(); areaLine.geometry = new THREE.BufferGeometry().setFromPoints(pts); areaLine.visible = true;
    // translucent fill so the box reads at any zoom
    const m = 8, vs = [];
    const P = (i, j) => latLonToVec(la0 + (la1 - la0) * i / m, lo0 + (lo1 - lo0) * j / m, 1.006);
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); vs.push(a, b, c, a, c, d); }
    areaFill.geometry.dispose(); areaFill.geometry = new THREE.BufferGeometry().setFromPoints(vs); areaFill.visible = true;
  }
  function setMarker(lat, lon) { marker.position.copy(latLonToVec(lat, lon, 1.008)); marker.lookAt(marker.position.clone().multiplyScalar(2)); marker.visible = true; }
  return {
    zoom: (d) => { targetZoom = Math.max(minZ, Math.min(5, targetZoom + d)); auto = false; },
    tileInfo: () => { const by = {}; tiles.forEach((t) => { const k = t.z + (t.ready ? 'r' : t.failed ? 'f' : 'p'); by[k] = (by[k] || 0) + 1; }); const vis = tileGroup.children.filter((m) => m.visible).length; const f8 = [...tiles.values()].filter((t) => t.z === 8).map((t) => +t.mesh.material.uniforms.fade.value.toFixed(2)).slice(0, 4); return { zoom, by, vis, f8, camNear: camera.near }; },
    setArea, setMarker, setPins, setAuto: (v) => { auto = v; },
    focus(lat, lon, z = 2.2) { flyTo = { y: -(lon + 90) * D2R, x: lat * D2R, z }; auto = false; // choose nearest equivalent rotation
      flyTo.y += Math.round((rotY - flyTo.y) / (2 * Math.PI)) * 2 * Math.PI; },
    pause: (v) => { running = !v; },
    destroy() { cancelAnimationFrame(raf); tiles.forEach(dropTile); renderer.dispose(); el.remove(); },
  };
}
