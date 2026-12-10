import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const host = document.querySelector('[data-crystal-stage]');
const hero = document.querySelector('.crystal-hero');
if (host && hero && host.dataset.crystalRender !== 'reference') {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const staticOnly = reduced.matches || Boolean(navigator.connection?.saveData);
  if (staticOnly) host.classList.add('crystal-static');
  const canvas = document.createElement('canvas');
  canvas.className = 'crystal-webgl';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    if (!staticOnly) renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    host.classList.add('crystal-static');
  }
  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.7, 8.6);
    camera.lookAt(0, -0.1, 0);
    scene.add(new THREE.HemisphereLight(0xf5f6ff, 0xcbb298, 2.3));
    const light = (color, intensity, x, y, z) => {
      const l = new THREE.DirectionalLight(color, intensity);
      l.position.set(x, y, z);
      scene.add(l);
    };
    light(0xffffff, 5.3, -3, 5, 5);
    light(0xd1a4ff, 3.8, 4, 1, 1);
    light(0x5ce3e4, 2.2, -5, 0, -1);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pmrem.dispose();

    const subject = new THREE.Group();
    scene.add(subject);
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x859fc8, metalness: 0.21, roughness: 0.06,
      transmission: 0.55, thickness: 0.8, ior: 1.49,
      clearcoat: 1, clearcoatRoughness: 0.03,
      envMapIntensity: 2.2, side: THREE.DoubleSide
    });
    subject.add(new THREE.Mesh(new THREE.SphereGeometry(1.56, 56, 40), glass));
    // A physically lit glass layer gains a chromatic Fresnel sheen, without
    // flattening the scene into an opaque illustration.
    const rimMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.FrontSide,
      uniforms: {},
      vertexShader: `varying vec3 nrm; varying vec3 viewDir;
        void main(){ vec4 viewPos = modelViewMatrix * vec4(position,1.0);
          nrm = normalize(normalMatrix * normal); viewDir = normalize(-viewPos.xyz);
          gl_Position = projectionMatrix * viewPos; }`,
      fragmentShader: `varying vec3 nrm; varying vec3 viewDir;
        void main(){ float edge = pow(1.0-max(0.0,dot(normalize(nrm),normalize(viewDir))), 1.7);
          float glow = edge * 0.82;
          vec3 violet = vec3(0.39,0.23,0.69);
          vec3 teal = vec3(0.22,0.67,0.77);
          vec3 col = mix(violet,teal,clamp(nrm.y*0.5+0.5,0.0,1.0));
          gl_FragColor = vec4(col,0.09+glow); }`,
    });
    subject.add(new THREE.Mesh(new THREE.SphereGeometry(1.577, 56, 40), rimMaterial));
    const coreTint = new THREE.Mesh(new THREE.SphereGeometry(1.48, 48, 32),
      new THREE.MeshPhysicalMaterial({ color: 0x947ec0, metalness: 0.33,
        roughness: 0.18, transparent: true, opacity: 0.18,
        side: THREE.BackSide, envMapIntensity: 2.5 }));
    subject.add(coreTint);
    const metallic = new THREE.MeshPhysicalMaterial({
      color: 0xcda56d, metalness: 0.86, roughness: 0.15, envMapIntensity: 2.2, clearcoat: 0.5
    });
    const seamMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x6f559a, metalness: 0.52, roughness: 0.2,
      transparent: true, opacity: 0.94, envMapIntensity: 2.3
    });
    // Truncate an icosahedron: 12 pentagons and 20 hexagons on a spherical surface.
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const positions = ico.getAttribute('position');
    const vertices = [];
    const lookup = new Map();
    const faces = [];
    for (let i = 0; i < positions.count; i += 3) {
      const face = [];
      for (let j = 0; j < 3; j++) {
        const p = new THREE.Vector3().fromBufferAttribute(positions, i + j);
        const key = [p.x.toFixed(4), p.y.toFixed(4), p.z.toFixed(4)].join(',');
        if (!lookup.has(key)) { lookup.set(key, vertices.length); vertices.push(p); }
        face.push(lookup.get(key));
      }
      faces.push(face);
    }
    ico.dispose();
    const neighbors = vertices.map(() => new Set());
    for (const [a, b, c] of faces) {
      neighbors[a].add(b); neighbors[a].add(c);
      neighbors[b].add(a); neighbors[b].add(c);
      neighbors[c].add(a); neighbors[c].add(b);
    }
    const cut = (a, b) => vertices[a].clone().lerp(vertices[b], 1 / 3).normalize().multiplyScalar(1.585);
    const arcs = new Map();
    class GlobeArc extends THREE.Curve {
      constructor(a, b) { super(); this.a = a; this.b = b; }
      getPoint(t, target = new THREE.Vector3()) {
        return target.copy(this.a).lerp(this.b, t).normalize().multiplyScalar(1.603);
      }
    }
    const drawPolygon = (points) => {
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        const keyA = a.toArray().map(n => n.toFixed(4)).join(',');
        const keyB = b.toArray().map(n => n.toFixed(4)).join(',');
        const key = [keyA, keyB].sort().join(':');
        if (!arcs.has(key)) arcs.set(key,
          new THREE.TubeGeometry(new GlobeArc(a, b), 10, 0.011, 5, false));
      }
    };
    for (const [a, b, c] of faces) {
      drawPolygon([cut(a, b), cut(b, a), cut(b, c), cut(c, b), cut(c, a), cut(a, c)]);
    }
    for (let i = 0; i < vertices.length; i++) {
      const n = vertices[i].clone().normalize();
      const u = new THREE.Vector3(0, 1, 0).cross(n).normalize();
      if (u.lengthSq() < 0.01) u.set(1, 0, 0);
      const v = new THREE.Vector3().crossVectors(n, u).normalize();
      const ring = [...neighbors[i]].map(j => cut(i, j));
      ring.sort((a, b) => Math.atan2(a.dot(v), a.dot(u)) - Math.atan2(b.dot(v), b.dot(u)));
      drawPolygon(ring);
    }
    const seams = [...arcs.values()];
    subject.add(new THREE.Mesh(mergeGeometries(seams, false), seamMaterial));
    for (const geometry of seams) geometry.dispose();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.047, 12, 148), metallic);
    ring.rotation.set(0.94, -0.32, -0.24);
    subject.add(ring);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.18, 0.013, 8, 160),
      new THREE.MeshBasicMaterial({ color: 0xa0c7e7, transparent: true, opacity: 0.62 })
    );
    halo.rotation.set(-0.55, 0.45, 0.3);
    subject.add(halo);
    const plinth = new THREE.Group();
    plinth.position.y = -2.19;
    scene.add(plinth);
    const marble = new THREE.MeshPhysicalMaterial({
      color: 0xe9ddca, roughness: 0.6, metalness: 0.03, envMapIntensity: 1.3
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.25, 0.36, 96), marble);
    plinth.add(base);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 0.057, 96), metallic);
    lip.position.y = 0.20;
    plinth.add(lip);
    const platform = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.025, 8, 128), metallic);
    platform.rotation.x = Math.PI / 2;
    platform.position.y = -0.20;
    plinth.add(platform);
    subject.position.y = -0.22;

    host.prepend(canvas);
    host.classList.add('crystal-rendered');
    let visible = true;
    let scheduled = 0;
    let lastFrame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let scrollShift = 0;
    const fit = () => {
      const bounds = host.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const ratio = bounds.width / bounds.height;
      camera.aspect = ratio;
      camera.position.z = ratio < 1 ? 9.8 : 8.3;
      camera.updateProjectionMatrix();
      renderer.setSize(Math.round(bounds.width), Math.round(bounds.height), false);
      invalidate();
    };
    const render = (time = 0) => {
      scheduled = 0;
      if (!visible && !reduced.matches) return;
      if (!reduced.matches && time - lastFrame < 34) {
        scheduled = requestAnimationFrame(render);
        return;
      }
      lastFrame = time;
      const t = time / 1000;
      subject.rotation.y = (reduced.matches ? 0.3 : t * 0.095) + pointerX * 0.12;
      subject.rotation.x = -0.08 + pointerY * 0.085;
      subject.position.y = -0.22 + (reduced.matches ? 0 : Math.sin(t * 0.85) * 0.08) - scrollShift * 0.19;
      ring.rotation.z = -0.24 + (reduced.matches ? 0 : Math.sin(t * 0.48) * 0.09);
      camera.position.y = 0.7 + scrollShift * 0.19;
      camera.lookAt(0, -0.13, 0);
      renderer.render(scene, camera);
      if (!reduced.matches && visible) scheduled = requestAnimationFrame(render);
    };
    function invalidate() { if (!scheduled) scheduled = requestAnimationFrame(render); }
    const resize = new ResizeObserver(fit);
    resize.observe(host);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) invalidate();
    }, { threshold: 0.02 });
    observer.observe(host);
    document.addEventListener('visibilitychange', () => {
      visible = !document.hidden;
      if (visible) invalidate();
    });
    const move = (e) => {
      const box = host.getBoundingClientRect();
      pointerX = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width - 0.5) * 2));
      pointerY = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height - 0.5) * 2));
      invalidate();
    };
    host.addEventListener('pointermove', move, { passive: true });
    host.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; }, { passive: true });
    const onScroll = () => {
      scrollShift = Math.max(0, Math.min(1, -hero.getBoundingClientRect().top / Math.max(1, hero.offsetHeight)));
      invalidate();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    reduced.addEventListener('change', invalidate);
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      visible = false;
      host.classList.remove('crystal-rendered');
      host.classList.add('crystal-static');
    });
    fit();
    onScroll();
  }
}
