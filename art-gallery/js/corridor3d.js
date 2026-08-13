import * as THREE from './vendor/three.module.min.js';

/* FORMWORK — The Corridor, rendered live.
 * A poured-concrete hallway you walk down as you scroll: the camera dollies
 * forward, a single light (the "skylight") travels with you, and seven
 * installations sit mounted on alternating walls. Desktop + motion-allowed
 * only — everyone else gets the plain stacked list already in the DOM. */

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

if (prefersReducedMotion || !supportsWebGL() || !window.gsap || !window.ScrollTrigger) {
  // Leave data-mode="stacked" — the static list already in the DOM is the experience.
} else {
  gsap.registerPlugin(ScrollTrigger);

  const ART = [
    { title: 'Pour No. 4', meta: 'Odile Marchetti — 2023 — Pigment in poured resin', desc: "Cast in the same molds used for the building's own concrete, four pours deep, each layer left to cure before the next.", code: 'A—01', stops: ['#c9a24d', '#7a1f2b', '#3a0f16'] },
    { title: 'Joint Line', meta: 'Kenji Arata — 2022 — Etching on zinc', desc: 'Named for the expansion joint it hangs beside — a fault line rendered in etched blue, built to move with the wall.', code: 'A—02', stops: ['#3fa9a0', '#0e2a3a', '#08151c'] },
    { title: 'Skylight Study', meta: 'Sena Voight — 2024 — Graphite and chalk on paper', desc: "Drawn from a single fixed position over one year, tracking where the roof's light actually falls.", code: 'A—03', stops: ['#efe6d2', '#d8c9a3', '#8a6d3a'] },
    { title: 'Rebar Bloom', meta: 'Malik Osei — 2021 — Welded steel and pigment', desc: 'Salvaged reinforcement bar from a demolished wing of the building, welded into something that no longer bears weight.', code: 'A—04', stops: ['#c1440e', '#3a1e0c', '#120b05'] },
    { title: 'Night Pour', meta: 'Ines Calder — 2020 — Oil on raw canvas', desc: "Painted only after the building's lights went out, working by the glow the skylight still held from the day.", code: 'A—05', stops: ['#4b3f8c', '#141033', '#08070f'] },
    { title: 'Chalk Wash', meta: 'Théo Lindqvist — 2023 — Chalk wash on plaster', desc: 'Applied directly to a plaster panel the way a site foreman marks a wall — then left to be read as a painting instead.', code: 'A—06', stops: ['#fbeee8', '#e8c4bb', '#b97e77'] },
    { title: 'Load Bearing', meta: 'Aiko Reyes — 2019 — Cast concrete relief', desc: 'A structural column that was never installed, cast instead as a relief — weight without a job to do.', code: 'A—07', stops: ['#cfcfcf', '#3a3a3a', '#101010'] },
  ];

  const FRAME_SPACING = 13;
  const CORRIDOR_WIDTH = 7;
  const CORRIDOR_HEIGHT = 5.2;
  const CORRIDOR_START_Z = 6;
  const CORRIDOR_LENGTH = ART.length * FRAME_SPACING + 12;
  const frameZ = (i) => -(i * FRAME_SPACING) - 8;
  const CAMERA_START_Z = 3;
  const CAMERA_END_Z = frameZ(ART.length - 1) - 2;

  function makeConcreteTexture(tint, repeatX, repeatY) {
    const size = 512;
    const cnv = document.createElement('canvas');
    cnv.width = cnv.height = size;
    const ctx = cnv.getContext('2d');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, size, size);
    // fine aggregate noise
    const img = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 22;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
    // formwork board lines
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cnv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeArtTexture(stops) {
    const size = 512;
    const cnv = document.createElement('canvas');
    cnv.width = cnv.height = size;
    const ctx = cnv.getContext('2d');
    const g = ctx.createRadialGradient(size * 0.32, size * 0.28, size * 0.05, size * 0.55, size * 0.6, size * 0.85);
    g.addColorStop(0, stops[0]);
    g.addColorStop(0.55, stops[1]);
    g.addColorStop(1, stops[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(cnv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makePlaqueTexture(code, title) {
    const w = 256, h = 96;
    const cnv = document.createElement('canvas');
    cnv.width = w; cnv.height = h;
    const ctx = cnv.getContext('2d');
    ctx.fillStyle = '#e8b23a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1c1204';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(code, 16, 36);
    ctx.font = '600 20px "IBM Plex Sans", sans-serif';
    ctx.fillText(title, 16, 68);
    const tex = new THREE.CanvasTexture(cnv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function init() {
    const section = document.getElementById('corridor');
    const pin = document.getElementById('corridorPin');
    const canvas = document.getElementById('corridorCanvas');
    const hud = { idxCurrent: document.getElementById('idxCurrent'), title: document.getElementById('artTitle'), meta: document.getElementById('artMeta'), desc: document.getElementById('artDesc') };
    const railWrap = document.getElementById('corridorRail');
    section.dataset.mode = 'pinned3d';
    document.getElementById('idxTotal').textContent = String(ART.length).padStart(2, '0');
    railWrap.innerHTML = ART.map((_, i) => `<span class="tick${i === 0 ? ' current' : ''}"></span>`).join('');
    const ticks = Array.from(railWrap.children);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // filmic tone mapping so bright lights roll off toward white instead of
    // clipping and washing out each piece's actual color
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x17140f);
    scene.fog = new THREE.Fog(0x17140f, 8, 34);

    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 100);
    camera.position.set(0, 1.7, CAMERA_START_Z);

    // fill light — keeps the concrete legible even between skylight pools
    // (three.js r155+ uses physically-based light units, so these read as
    // "candela" — small legacy-style numbers render almost black)
    scene.add(new THREE.HemisphereLight(0x4a4436, 0x0a0908, 1.6));

    // the skylight: one warm spot that travels with the camera
    const skylight = new THREE.SpotLight(0xfff2d9, 70, 20, 0.55, 0.6, 1.6);
    skylight.position.set(0, CORRIDOR_HEIGHT - 0.3, CAMERA_START_Z);
    const skylightTarget = new THREE.Object3D();
    skylightTarget.position.set(0, 0, CAMERA_START_Z - 5);
    scene.add(skylightTarget);
    skylight.target = skylightTarget;
    scene.add(skylight);

    // corridor shell
    const wallTex = makeConcreteTexture('#221e17', 2, CORRIDOR_LENGTH / 8);
    const floorTex = makeConcreteTexture('#171310', 2, CORRIDOR_LENGTH / 8);
    const ceilTex = makeConcreteTexture('#1a1610', 2, CORRIDOR_LENGTH / 8);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95, metalness: 0.02 });
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.02 });
    const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.95, metalness: 0.02 });

    const midZ = CORRIDOR_START_Z - CORRIDOR_LENGTH / 2;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(CORRIDOR_WIDTH, 0.2, CORRIDOR_LENGTH), floorMat);
    floor.position.set(0, -0.1, midZ);
    scene.add(floor);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(CORRIDOR_WIDTH, 0.2, CORRIDOR_LENGTH), ceilMat);
    ceiling.position.set(0, CORRIDOR_HEIGHT + 0.1, midZ);
    scene.add(ceiling);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, CORRIDOR_HEIGHT, CORRIDOR_LENGTH), wallMat);
    leftWall.position.set(-CORRIDOR_WIDTH / 2 - 0.1, CORRIDOR_HEIGHT / 2, midZ);
    scene.add(leftWall);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, CORRIDOR_HEIGHT, CORRIDOR_LENGTH), wallMat);
    rightWall.position.set(CORRIDOR_WIDTH / 2 + 0.1, CORRIDOR_HEIGHT / 2, midZ);
    scene.add(rightWall);

    // frame material shared shapes
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x221e17, roughness: 0.8 });
    const frameGeo = new THREE.BoxGeometry(3.1, 3.9, 0.1);
    const artGeo = new THREE.PlaneGeometry(2.7, 3.5);
    const plaqueGeo = new THREE.PlaneGeometry(0.9, 0.34);

    ART.forEach((art, i) => {
      const onLeft = i % 2 === 0;
      const group = new THREE.Group();
      const z = frameZ(i);
      const x = onLeft ? -CORRIDOR_WIDTH / 2 + 0.06 : CORRIDOR_WIDTH / 2 - 0.06;
      group.position.set(x, CORRIDOR_HEIGHT / 2 + 0.2, z);
      group.rotation.y = onLeft ? Math.PI / 2 : -Math.PI / 2;

      const frame = new THREE.Mesh(frameGeo, frameMat);
      group.add(frame);

      // group's own rotation already aims local +Z at the corridor's
      // center on both walls — no extra per-mesh flip needed, and one
      // was wrong here before: it faced the right-wall pieces into the
      // wall instead of out at the viewer.
      // unlit on purpose: a flat 2D piece doesn't need directional shading,
      // and staying unlit means its true color reads correctly regardless
      // of where the traveling skylight happens to be
      const artTex = makeArtTexture(art.stops);
      const artMat = new THREE.MeshBasicMaterial({ map: artTex, toneMapped: false });
      const artPlane = new THREE.Mesh(artGeo, artMat);
      artPlane.position.z = 0.06;
      group.add(artPlane);

      const plaqueMat = new THREE.MeshBasicMaterial({ map: makePlaqueTexture(art.code, art.title), toneMapped: false });
      const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
      plaque.position.set(-0.9, -2.1, 0.07);
      group.add(plaque);

      // a picture light dedicated to this piece — near-white and modest,
      // so it adds a highlight without tinting the art's own color
      const pic = new THREE.PointLight(0xfff6ea, 9, 7, 1.8);
      pic.position.set(x + (onLeft ? 1.4 : -1.4), CORRIDOR_HEIGHT / 2 + 0.6, z);
      scene.add(pic);

      scene.add(group);
    });

    function resize() {
      const rect = pin.getBoundingClientRect();
      const w = Math.max(rect.width, window.innerWidth);
      const h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();

    // subtle interactive look-around, layered on top of the scroll dolly
    let mouseX = 0, mouseY = 0, lookX = 0, lookY = 0;
    window.addEventListener('mousemove', (e) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });

    let visible = true;
    const io = new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; }, { threshold: 0.01 });
    io.observe(section);

    let progress = 0;
    let activeIndex = -1;
    function setActive(i) {
      if (i === activeIndex) return;
      activeIndex = i;
      hud.idxCurrent.textContent = String(i + 1).padStart(2, '0');
      hud.title.textContent = ART[i].title;
      hud.meta.textContent = ART[i].meta;
      hud.desc.textContent = ART[i].desc;
      ticks.forEach((t, idx) => {
        t.classList.toggle('done', idx < i);
        t.classList.toggle('current', idx === i);
      });
    }

    let raf = null;
    function tick() {
      raf = requestAnimationFrame(tick);
      if (!visible) return;

      const camZ = THREE.MathUtils.lerp(CAMERA_START_Z, CAMERA_END_Z, progress);
      camera.position.z = camZ;
      camera.position.y = 1.7 + Math.sin(progress * ART.length * Math.PI) * 0.04;
      camera.position.x = Math.sin(progress * ART.length * Math.PI * 0.5) * 0.12;

      lookX += (mouseX - lookX) * 0.06;
      lookY += (mouseY - lookY) * 0.06;
      camera.rotation.order = 'YXZ';
      camera.rotation.y = lookX * -0.18;
      camera.rotation.x = lookY * 0.09;

      skylight.position.set(camera.position.x, CORRIDOR_HEIGHT - 0.3, camZ + 1);
      skylightTarget.position.set(camera.position.x, 0, camZ - 5);

      let nearest = 0, nearestDist = Infinity;
      ART.forEach((_, i) => {
        const d = Math.abs(camZ - frameZ(i));
        if (d < nearestDist) { nearestDist = d; nearest = i; }
      });
      setActive(nearest);

      renderer.render(scene, camera);
    }

    const st = ScrollTrigger.create({
      trigger: pin,
      start: 'top top',
      end: () => '+=' + window.innerHeight * (ART.length - 1) * 0.9,
      pin: pin,
      scrub: 1,
      onUpdate(self) { progress = self.progress; },
    });

    setActive(0);
    tick();

    window.addEventListener('resize', () => { resize(); ScrollTrigger.refresh(); }, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      st.kill();
      renderer.dispose();
      section.dataset.mode = 'stacked';
    };
  }

  let teardown = null;
  ScrollTrigger.matchMedia({
    '(min-width: 900px)': function () {
      teardown = init();
      return () => { if (teardown) teardown(); };
    },
  });
}
