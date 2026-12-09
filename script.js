/* =========================================================
   CUTTING CHAI  —  script.js
   Builds the 3-D store with three.js (r128).

   How it is organised (search for the "// ----------" markers):
     · palette  const C            → scene colours (match style.css tokens)
     · helpers  box / cyl / plane  → simple shapes
     · textures canvasTex          → signs, menu and posters drawn in 2-D
     · store parts                 → sign, awning, counter, chai station,
                                     menu board, poster wall, standing bar…
     · camera views                → street, window, counter, standing,
                                     merch, top
   To change wording on a sign: search for fillText('
   To change a colour: edit const C below.
   ========================================================= */

(function () {
  // ---------- palette: Cutting Chai brand colours ----------
  const C = {
    pink:   '#D6246E', // Rani Pink   · primary
    yellow: '#F6C330', // Haldi Yellow · primary
    brown:  '#3B1D10', // Chai Brown  · type + lines
    chai:   '#5A2E1A', // lighter chai brown · surfaces
    cream:  '#F3E3C3', // Doodh Cream · paper
    white:  '#FFF6E4', // warm white
    steel:  '#C9CFD2'  // steel pots + glasses
  };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
  catch (e) { document.getElementById('err').style.display = 'flex'; return; }
  const stage = document.getElementById('stage');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene(); window.__scene = scene;
  // sunburst sky, like the posters
  (function () {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
    g.fillStyle = C.yellow; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 36; i++) { g.beginPath(); g.moveTo(512, 620); g.arc(512, 620, 1100, i / 36 * Math.PI * 2, (i + 0.5) / 36 * Math.PI * 2); g.closePath(); g.fillStyle = '#F9D46A'; g.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; scene.background = t;
  })();
  scene.fog = new THREE.Fog('#F7D56E', 30, 70);
  // real brand artwork (posters, menu) from img/
  const loader = new THREE.TextureLoader();
  const art = url => { const t = loader.load(url); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200); window.__cam = camera;
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 3; controls.maxDistance = 34;

  // ---------- helpers ----------
  const mat = (color, opts) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, metalness: 0 }, opts || {}));
  function box(w, h, d, m, x, y, z, parent) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    (parent || scene).add(mesh); return mesh;
  }
  function cyl(rt, rb, h, m, x, y, z, seg) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 24), m);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function plane(w, h, tex, x, y, z, ry) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    mesh.position.set(x, y, z); mesh.rotation.y = ry || 0; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  }
  function stripes(g, w, h, size, vertical) {
    const cols = [C.pink, C.yellow, C.chai, C.cream];
    for (let i = 0; i * size < (vertical ? h : w); i++) {
      g.fillStyle = cols[i % 4];
      if (vertical) g.fillRect(0, i * size, w, size); else g.fillRect(i * size, 0, size, h);
    }
  }
  function sunburst(g, cx, cy, r, a, b, n) {
    for (let i = 0; i < n; i++) {
      g.beginPath(); g.moveTo(cx, cy);
      g.arc(cx, cy, r, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
      g.closePath(); g.fillStyle = i % 2 ? a : b; g.fill();
    }
  }
  function frame(g, w, h, outer, inner, s) {
    g.lineWidth = s; g.strokeStyle = outer; g.strokeRect(s / 2, s / 2, w - s, h - s);
    g.lineWidth = s * 0.6; g.strokeStyle = inner; g.strokeRect(s * 1.8, s * 1.8, w - s * 3.6, h - s * 3.6);
  }

  // ---------- reflections for the steel: a warm room baked into an environment map ----------
  let envMap = null;
  (function () {
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x8a6a4a, side: THREE.BackSide })));
    [[0, 2.9, 0, 6, 0.1, 3, 0xffffff], [4.9, 1, 0, 0.1, 2, 4, 0xfff1d0], [-4.9, 1.5, 0, 0.1, 1.5, 3, 0xffd890], [0, -2.9, 0, 10, 0.1, 10, 0x3a2a20]].forEach(([x, y, z, w, h, d, c]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); room.add(m);
    });
    envMap = pm.fromScene(room, 0.03).texture; pm.dispose();
  })();
  const steelM = (rough, opts) => new THREE.MeshStandardMaterial(Object.assign({ color: '#D3D8DB', metalness: 1, roughness: rough, envMap, envMapIntensity: 1.1 }, opts || {}));

  function build() {
    // ---------- lights ----------
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x8a6a50, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 0.75);
    sun.position.set(-8, 14, 12); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
    scene.add(sun);

    // Store box: 8 wide (x -4..4), 7 deep (z -7..0), 3.6 tall. Front open at z = 0.
    const W = 8, D = 7, H = 3.6;

    // ---------- street + sidewalk ----------
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat('#C9A27A'));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
    const walkTex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#CFC8BC'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#B4AC9F'; g.lineWidth = 3;
      for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });
    walkTex.wrapS = walkTex.wrapT = THREE.RepeatWrapping; walkTex.repeat.set(4, 1);
    const walk = new THREE.Mesh(new THREE.BoxGeometry(24, 0.15, 4.5), new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.95 }));
    walk.position.set(0, 0.075, 2.25); walk.receiveShadow = true; scene.add(walk);

    // ---------- shell ----------
    const wallTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#F0D48A'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(90,46,26,0.10)';
      for (let i = 0; i < 900; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    });
    const wallM = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
    const floorTex = canvasTex(512, 512, (g, w, h) => {
      const s = 64;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        g.fillStyle = ((x + y) / s) % 2 ? '#2E7F84' : '#F3E3C3'; g.fillRect(x, y, s, s);
      }
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1.75);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.6 }));
    floor.position.set(0, 0.16, -D / 2); floor.receiveShadow = true; scene.add(floor);
    box(W, H, 0.2, wallM, 0, H / 2, -D);            // back wall
    box(0.2, H, D, wallM, -W / 2, H / 2, -D / 2);    // left wall
    box(0.2, H, D, wallM, W / 2, H / 2, -D / 2);     // right wall
    // facade pillars + header above the opening
    const facadeM = mat(C.cream);
    box(1.0, H, 0.3, facadeM, -W / 2 + 0.4, H / 2, 0);
    box(1.0, H, 0.3, facadeM, W / 2 - 0.4, H / 2, 0);
    box(W + 0.4, 0.25, 0.4, mat(C.brown), 0, H + 0.12, 0); // cornice; roof left open like a diorama
    // ---------- shop sign ----------
    const signTex = canvasTex(1024, 256, (g, w, h) => {
      g.fillStyle = C.yellow; g.fillRect(0, 0, w, h);
      sunburst(g, 120, 128, 300, C.cream, C.yellow, 28);
      g.fillStyle = C.chai; g.beginPath(); g.arc(120, 128, 92, 0, Math.PI * 2); g.fill();
      g.lineWidth = 8; g.strokeStyle = C.brown; g.stroke();
      // half glass
      g.fillStyle = C.cream; g.beginPath(); g.moveTo(92, 82); g.lineTo(148, 82); g.lineTo(140, 176); g.lineTo(100, 176); g.closePath(); g.fill();
      g.fillStyle = '#B8732E'; g.beginPath(); g.moveTo(96, 130); g.lineTo(144, 130); g.lineTo(140, 176); g.lineTo(100, 176); g.closePath(); g.fill();
      g.fillStyle = C.pink; g.fillRect(250, 0, w - 250, h);
      g.font = '100px "Rozha One", Georgia, serif'; g.textBaseline = 'middle';
      g.fillStyle = C.brown; g.fillText('CUTTING CHAI', 290, 112);
      g.fillStyle = C.yellow; g.fillText('CUTTING CHAI', 283, 105);
      g.font = '60px "Rozha One", serif'; g.fillStyle = '#FFFFFF'; g.fillText('कटिंग चाय', 300, 210);
      frame(g, w, h, C.brown, C.yellow, 14);
    });
    const sign = box(W - 0.4, 1.0, 0.12, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.7 }), 0, H - 0.35, 0.18);
    sign.castShadow = false;

    // ---------- striped awning ----------
    const awnTex = canvasTex(512, 64, (g, w, h) => stripes(g, w, h, 32, false));
    const awning = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, 1.4), new THREE.MeshStandardMaterial({ map: awnTex, side: THREE.DoubleSide, roughness: 0.8 }));
    awning.position.set(0, H - 1.15, 0.85); awning.rotation.x = -Math.PI / 2 + 0.55; awning.castShadow = true; scene.add(awning);
    // scalloped edge
    for (let i = 0; i < 14; i++) {
      const scal = new THREE.Mesh(new THREE.CircleGeometry(0.26, 16, 0, Math.PI), new THREE.MeshStandardMaterial({ color: [C.pink, C.yellow, C.chai, C.cream][i % 4], side: THREE.DoubleSide }));
      scal.position.set(-W / 2 + 0.6 + i * ((W - 1.2) / 13), H - 1.82, 1.42); scal.rotation.z = Math.PI; scene.add(scal);
    }
    // rolled-up shutter
    const shut = cyl(0.22, 0.22, W - 1.6, mat('#9EA5AA', { metalness: 0.5, roughness: 0.4 }), 0, H - 0.98, 0.05);
    shut.rotation.z = Math.PI / 2;

    // ---------- front: pickup window counter ----------
    const frontCounter = box(W - 1.8, 1.05, 0.7, mat(C.chai), 0, 0.68, -0.4);
    ['M-ajrakh','N-bandhani','Q-phulkari','O-madhubani','K-blue-pottery'].forEach((k, i) => sleeveCup(-1.75 + i * 0.14, 1.28, -0.3, 'img/band-' + k + '.jpg'));
    const fcTex = canvasTex(1024, 160, (g, w, h) => {
      g.fillStyle = C.chai; g.fillRect(0, 0, w, h);
      stripes(g, w, 22, 22, false);
      g.fillStyle = C.yellow; g.font = '64px "Rozha One", Georgia, serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillText('EK CUTTING · $2', w / 2, 92);
    });
    plane(W - 1.8, 0.75, fcTex, 0, 0.62, -0.04);
    box(W - 1.6, 0.08, 0.95, mat(C.chai), 0, 1.24, -0.4); // counter top
    // two glasses on the window ledge
    glass(-0.6, 1.28, -0.25); glass(-0.35, 1.28, -0.3);

    // ---------- chai station (left, behind window): real steel utensils ----------
    box(2.6, 0.95, 0.9, mat(C.brown), -2.4, 0.63, -2.2);
    box(2.7, 0.06, 1.0, steelM(0.35), -2.4, 1.13, -2.2);           // steel counter top, 0.94 m above the floor
    const TOP = 1.16;
    // two-burner gas stove
    box(0.78, 0.09, 0.42, mat('#1E1E1E', { roughness: 0.5 }), -2.75, TOP + 0.045, -2.25);
    box(0.78, 0.01, 0.42, steelM(0.3), -2.75, TOP + 0.095, -2.25);
    [-0.03, 0.12].forEach((kx, i) => { const k = cyl(0.022, 0.022, 0.03, mat('#111'), -2.95 + i * 0.4, TOP + 0.05, -2.03); k.rotation.x = Math.PI / 2; });
    const burners = [-2.94, -2.56];
    burners.forEach(x => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 24), mat('#2A2A2A', { metalness: 0.6, roughness: 0.4 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, TOP + 0.11, -2.25); scene.add(ring);
      for (let i = 0; i < 14; i++) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 6), new THREE.MeshBasicMaterial({ color: 0x4c8dff, transparent: true, opacity: 0.85 }));
        const t = i / 14 * Math.PI * 2; fl.position.set(x + Math.cos(t) * 0.07, TOP + 0.135, -2.25 + Math.sin(t) * 0.07); scene.add(fl);
      }
      for (let i = 0; i < 4; i++) { const arm = box(0.2, 0.012, 0.016, mat('#1A1A1A'), x, TOP + 0.13, -2.25); arm.rotation.y = i * Math.PI / 4; }
    });
    // patila: steel pan with a rolled rim, chai with milky froth
    function patila(x, z, r, h) {
      const g = new THREE.Group(); g.position.set(x, TOP + 0.135, z); scene.add(g);
      const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.92, 0), new THREE.Vector2(r * 0.98, 0.012), new THREE.Vector2(r, h * 0.6), new THREE.Vector2(r * 1.03, h)];
      const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), steelM(0.18, { side: THREE.DoubleSide })); body.castShadow = true; g.add(body);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.03, 0.007, 8, 48), steelM(0.15)); rim.rotation.x = Math.PI / 2; rim.position.y = h; g.add(rim);
      const chai = new THREE.Mesh(new THREE.CircleGeometry(r * 0.99, 40), mat('#B07A45', { roughness: 0.4 })); chai.rotation.x = -Math.PI / 2; chai.position.y = h * 0.72; g.add(chai);
      const froth = new THREE.Mesh(new THREE.RingGeometry(r * 0.55, r * 0.97, 40), mat('#D9B68A', { roughness: 0.9 })); froth.rotation.x = -Math.PI / 2; froth.position.y = h * 0.721; g.add(froth);
      return g;
    }
    const pots = [patila(-2.94, -2.25, 0.16, 0.2), patila(-2.56, -2.25, 0.13, 0.16)];
    // sandasi (pot tongs) resting on the big pan, and a chhanni strainer on the small one
    const tong = box(0.34, 0.012, 0.03, steelM(0.25), -2.82, TOP + 0.36, -2.18); tong.rotation.z = 0.15;
    const sg = new THREE.Group(); sg.position.set(-2.56, TOP + 0.305, -2.25); scene.add(sg);
    const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.005, 6, 32), steelM(0.2)); sRing.rotation.x = Math.PI / 2; sg.add(sRing);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9AA0A3', metalness: 0.6, roughness: 0.5, wireframe: true })); sg.add(mesh);
    const sh = box(0.18, 0.008, 0.012, steelM(0.25), 0.15, 0.02, 0, sg); sh.rotation.z = 0.2;
    // steel ketli (kettle) and chai-patti / sugar dabbas
    const kg = new THREE.Group(); kg.position.set(-2.05, TOP, -2.4); scene.add(kg);
    const kb = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.09, 0), new THREE.Vector2(0.11, 0.06), new THREE.Vector2(0.1, 0.13), new THREE.Vector2(0.05, 0.17), new THREE.Vector2(0.05, 0.19)], 32), steelM(0.15)); kb.castShadow = true; kg.add(kb);
    const kl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), steelM(0.15)); kl.position.y = 0.19; kg.add(kl);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.16, 10), steelM(0.15)); sp.position.set(0.14, 0.12, 0); sp.rotation.z = -0.9; kg.add(sp);
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.009, 8, 20, Math.PI), mat('#222')); hd.position.y = 0.2; kg.add(hd);
    [['#C9CFD2', -1.78], ['#C9CFD2', -1.62]].forEach(([c, x], i) => {
      const d = cyl(0.06, 0.06, 0.14 - i * 0.02, steelM(0.2), x, TOP + 0.07 - i * 0.01, -2.55);
      const lid = cyl(0.062, 0.062, 0.015, steelM(0.15), x, TOP + 0.145 - i * 0.02, -2.55);
    });
    // steel tumblers waiting in rows
    for (let i = 0; i < 6; i++) glass(-1.75 + (i % 3) * 0.17, TOP, -2.0 - Math.floor(i / 3) * 0.17);
    // kulhads: clay cups, nested in a stack
    const kp = [new THREE.Vector2(0, 0), new THREE.Vector2(0.032, 0), new THREE.Vector2(0.036, 0.006), new THREE.Vector2(0.05, 0.08), new THREE.Vector2(0.054, 0.09), new THREE.Vector2(0.05, 0.092)];
    const clay = mat('#A9502A', { roughness: 0.95, side: THREE.DoubleSide });
    for (let s2 = 0; s2 < 2; s2++) for (let i = 0; i < 5; i++) {
      const k = new THREE.Mesh(new THREE.LatheGeometry(kp, 20), clay); k.castShadow = true;
      k.position.set(-1.2 + s2 * 0.13, TOP + i * 0.028, -2.5); k.rotation.z = (i % 2 ? 0.02 : -0.02); scene.add(k);
    }

    // ---------- menu board on the back wall ----------
    const menuTex = canvasTex(600, 840, (g, w, h) => {
      g.fillStyle = C.chai; g.fillRect(0, 0, w, h); frame(g, w, h, C.brown, C.yellow, 16);
      g.textAlign = 'center'; g.fillStyle = C.yellow; g.font = '56px "Rozha One", Georgia, serif'; g.fillText('CUTTING CHAI', w / 2, 120);
      g.font = '52px "Rozha One", serif'; g.fillText('आज का मेनू', w / 2, 200);
      const rows = [['Cutting Chai', '$2'], ['Adrak', '$2'], ['Elaichi', '$2'], ['Masala', '$2'], ['Kadak', '$2'], ['Gavti Chaha', '$2.50'], ['Sulaimani', '$2.50'], ['Kashmiri Kahwa', '$3.50'], ['Noon Chai', '$3.50']];
      g.font = '700 30px "Playfair Display", serif'; g.fillStyle = '#FFFFFF';
      rows.forEach((r, i) => { const y = 270 + i * 50; g.textAlign = 'left'; g.fillText(r[0], 60, y); g.textAlign = 'right'; g.fillText(r[1], w - 60, y); });
      g.fillStyle = C.pink; g.fillRect(40, h - 130, w - 80, 80);
      g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.font = '40px "Rozha One", Georgia, serif'; g.fillText('DO CUTTING · $4', w / 2, h - 76);
    });
    plane(1.5, 1.94, art('img/menu.jpg'), -2.2, 2.35, -D + 0.12);

    // ---------- poster wall (back, right of menu) ----------
    const posterA = canvasTex(400, 600, (g, w, h) => {
      g.fillStyle = C.yellow; g.fillRect(0, 0, w, h); frame(g, w, h, C.brown, C.yellow, 12);
      g.textAlign = 'center'; g.fillStyle = C.pink; g.font = '78px "Rozha One", serif';
      g.fillText('Missed', w / 2, 250); g.fillText('Connection', w / 2, 330);
      g.fillStyle = C.brown; g.font = '34px "Rozha One", serif'; g.fillText('आधी चाय, पूरा प्यार', w / 2, 390);
      g.font = '700 18px "Playfair Display", serif'; g.fillText('CUTTING CHAI PRESENTS', w / 2, 90);
    });
    const posterB = canvasTex(400, 600, (g, w, h) => {
      g.fillStyle = C.pink; g.fillRect(0, 0, w, h); frame(g, w, h, C.yellow, C.pink, 12);
      g.textAlign = 'center'; g.fillStyle = C.yellow; g.font = '64px "Rozha One", serif';
      g.fillText('Who gets', w / 2, 230); g.fillText('your other', w / 2, 300); g.fillText('half?', w / 2, 370);
      g.fillStyle = '#F3E3C3'; g.font = '700 20px "Playfair Display", serif'; g.fillText('Write it down. Then bring them.', w / 2, 450);
    });
    const posterC = canvasTex(400, 600, (g, w, h) => {
      g.fillStyle = C.brown; g.fillRect(0, 0, w, h); frame(g, w, h, C.yellow, C.brown, 12);
      g.textAlign = 'center'; g.fillStyle = '#F3E3C3'; g.font = '86px "Rozha One", serif'; g.fillText('LAPTOP', w / 2, 230);
      g.fillStyle = C.pink; g.font = 'italic 900 80px "Playfair Display", serif'; g.fillText('off', w / 2, 320);
      g.strokeStyle = C.yellow; g.lineWidth = 2.5; g.font = '84px "Rozha One", serif'; g.strokeText('PLEASE', w / 2, 410);
    });
    plane(0.96, 1.2, art('img/poster-1-matchbox.jpg'), -0.45, 2.35, -D + 0.12);
    plane(0.96, 1.2, art('img/poster-2-patila.jpg'), 0.65, 2.35, -D + 0.12);
    plane(0.96, 1.2, art('img/poster-3-strainer.jpg'), 1.75, 2.35, -D + 0.12);
    // street-facing posters on the facade pillars
    plane(0.8, 1.0, art('img/poster-2b-kadak-chai.jpg'), -W / 2 + 0.4, 1.45, 0.16);
    plane(0.8, 1.0, art('img/poster-4-ketli-pour.jpg'), W / 2 - 0.4, 1.45, 0.16);

    // ---------- standing bar along the left wall ----------
    box(0.5, 0.08, 3.4, mat(C.chai), -W / 2 + 0.38, 1.15, -4.9);
    box(0.06, 1.1, 0.06, mat(C.brown), -W / 2 + 0.55, 0.62, -3.3);
    box(0.06, 1.1, 0.06, mat(C.brown), -W / 2 + 0.55, 0.62, -6.5);
    plane(1.4, 1.75, art('img/poster-1b-ek-teeli-sau-baatein.jpg'), -W / 2 + 0.12, 2.35, -4.9, Math.PI / 2);
    plane(1.0, 1.25, art('img/poster-3b-baatein-bina-chhalni-ki.jpg'), -W / 2 + 0.12, 2.45, -2.9, Math.PI / 2);
    glass(-W / 2 + 0.35, 1.19, -4.2); glass(-W / 2 + 0.4, 1.19, -4.45); glass(-W / 2 + 0.38, 1.19, -5.6);
    // "no laptops" sign
    const noLap = canvasTex(400, 160, (g, w, h) => {
      g.fillStyle = C.yellow; g.fillRect(0, 0, w, h); frame(g, w, h, C.brown, C.cream, 8);
      g.fillStyle = C.brown; g.textAlign = 'center'; g.font = '34px "Rozha One", Georgia, serif'; g.fillText('STAND · SIP · TALK', w / 2, 70);
      g.font = '700 24px "Playfair Display", serif'; g.fillText('No laptops at the counter, please', w / 2, 118);
    });
    plane(1.2, 0.48, noLap, -W / 2 + 0.12, 1.55, -6.2, Math.PI / 2);

    const wood = mat('#8A5A3A', { roughness: 0.8 });
    const flat = (w, h, url, x, y, z, opts) => {
      opts = opts || {};
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: art(url), transparent: !!opts.cut, alphaTest: opts.cut ? 0.4 : 0, roughness: 0.8, side: THREE.DoubleSide }));
      m.position.set(x, y, z); if (opts.rx) m.rotation.x = opts.rx; if (opts.rz) m.rotation.z = opts.rz; if (opts.ry) m.rotation.y = opts.ry;
      (opts.parent || scene).add(m); return m;
    };
    // ---------- merch wall (right): replaces the old retail shelves ----------
    const RX = W / 2 - 0.33, wallItem = (w, h, url, x, y, z, opts) => { opts = Object.assign({ parent: scene, ry: -Math.PI / 2 }, opts || {}); return flat(w, h, url, x, y, z, opts); };
    for (let s = 0; s < 3; s++) box(0.45, 0.05, 3.6, wood, RX, 0.9 + s * 0.75, -3.9);
    [-5.65, -3.9, -2.15].forEach(z => box(0.4, 2.2, 0.04, wood, RX + 0.02, 1.55, z));
    const wallSign = canvasTex(1024, 160, (g, w, h) => { g.fillStyle = C.brown; g.fillRect(0, 0, w, h); g.strokeStyle = C.pink; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.textAlign = 'center'; g.fillStyle = C.yellow; g.font = '76px "Rozha One", Georgia, serif'; g.fillText('CUTTING CHAI MERCH', w / 2, 100); g.fillStyle = C.pink; g.font = '34px "Rozha One", Georgia, serif'; g.fillText('totes · stickers · postcards', w / 2, 144); });
    plane(2.6, 0.406, wallSign, W / 2 - 0.12, 3.25, -3.9, -Math.PI / 2);
    // top shelf: totes standing up, slightly turned
    ['front-logo', 'back-gossip', 'back-kadak', 'back-stories', 'front-logo', 'back-gossip'].forEach((n, i) => {
      const m = wallItem(0.36, 0.57, 'img/tote-' + n + '.png', RX + 0.06, 2.425 + 0.285, -5.4 + i * 0.6, { cut: true });
      m.rotation.y = -Math.PI / 2 + (i % 2 ? 0.12 : -0.12);
    });
    // middle shelf: postcards on little easels
    for (let i = 0; i < 6; i++) {
      const z = -5.45 + i * 0.6, y = 1.675 + 0.12;
      const m = wallItem(0.3, 0.205, 'img/pc-' + (i + 1) + '.jpg', RX + 0.02, y, z); m.rotation.set(0, -Math.PI / 2, 0); m.rotateX(-0.18);
      box(0.02, 0.22, 0.02, wood, RX + 0.08, y, z);
      for (let k = 1; k < 3; k++) { const st = wallItem(0.3, 0.205, 'img/pc-' + ((i + k) % 6 + 1) + '.jpg', RX + 0.05 + k * 0.025, y + k * 0.01, z); st.rotation.set(0, -Math.PI / 2, 0); st.rotateX(-0.18); }
    }
    // bottom shelf: folded tote stacks + sticker packs
    for (let j = 0; j < 3; j++) {
      const z = -5.2 + j * 1.3;
      for (let i = 0; i < 5; i++) box(0.3, 0.035, 0.36, mat('#EDE3CF', { roughness: 0.95 }), RX, 0.945 + i * 0.036, z);
      flat(0.22, 0.22, 'img/st-logo-badge.png', RX, 1.13, z, { parent: scene, cut: true, rx: -Math.PI / 2 });
    }
    ['gapshap-bubble', 'kadak-burst', 'samosa', 'vada-pav', 'aur-ek-kettle', 'local-ticket', 'matchstick', 'bun-maska'].forEach((n, i) => {
      const z = -5.55 + i * 0.44 + (i > 3 ? 0.12 : 0) - (i % 2 ? 0 : 0);
      if (Math.abs(((z + 5.2) % 1.3)) < 0.25) return;
      box(0.02, 0.2, 0.17, mat(C.cream), RX + 0.12, 1.03, z);
      wallItem(0.15, 0.15, 'img/st-' + n + '.png', RX + 0.105, 1.04, z, { cut: true });
    });
    // shelf-edge price strips
    const strip = (txt) => canvasTex(512, 64, (g, w, h) => { g.fillStyle = C.yellow; g.fillRect(0, 0, w, h); g.fillStyle = C.brown; g.textAlign = 'center'; g.font = '700 38px "Playfair Display", Georgia, serif'; g.fillText(txt, w / 2, 46); });
    [['Tote bags · $18', 2.4], ['Postcards · $2', 1.65], ['Stickers · $3  ·  Totes · $18', 0.9]].forEach(([t, y]) => plane(0.9, 0.11, strip(t), RX - 0.235, y - 0.01, -3.9, -Math.PI / 2));
    // sticker strings hanging near the window, paan-shop style
    for (let i = 0; i < 4; i++) {
      const x = W / 2 - 1.1 - i * 0.32;
      box(0.005, 1.5, 0.005, mat('#555'), x, H - 1.1, -0.85);
      ['kadak-burst', 'samosa', 'gapshap-bubble', 'vada-pav', 'aur-ek-kettle', 'bun-maska'].slice(i, i + 3).forEach((n, k) => flat(0.2, 0.2, 'img/st-' + n + '.png', x, H - 0.55 - k * 0.45, -0.85, { parent: scene, cut: true }));
    }


    // ---------- outside: stools + chalk sign ----------
    for (let i = 0; i < 4; i++) {
      if (i === 0 || i === 3) continue; // these two stools are in the regulars' photos
      const x = -2.4 + i * 1.6;
      cyl(0.26, 0.26, 0.06, mat([C.cream, C.yellow, C.chai, C.pink][i]), x, 0.72, 2.0);
      cyl(0.04, 0.05, 0.56, mat(C.brown), x, 0.44, 2.0, 8);
    }
    const aTex = canvasTex(300, 420, (g, w, h) => {
      g.fillStyle = '#2A2A2A'; g.fillRect(0, 0, w, h); frame(g, w, h, C.chai, C.yellow, 12);
      g.fillStyle = C.yellow; g.textAlign = 'center'; g.font = '40px "Rozha One", Georgia, serif'; g.fillText('TODAY', w / 2, 80);
      g.fillStyle = '#FFFFFF'; g.font = '700 28px "Playfair Display", serif';
      ['2 people =', '1 free', 'cutting'].forEach((l, i) => g.fillText(l, w / 2, 170 + i * 50));
      g.fillStyle = C.pink; g.font = '42px "Rozha One", serif'; g.fillText('एक और?', w / 2, 360);
    });
    // ---------- A-frame sandwich board: poster on the front, chalk "today" board on the back ----------
    const board = new THREE.Group(); board.position.set(3.1, 0.08, 3.2); board.rotation.y = -0.3; scene.add(board);
    const woodM = mat(C.chai), lean = 0.2, bh = 1.25;
    [1, -1].forEach(side => {
      const leaf = new THREE.Group(); leaf.position.set(0, bh, 0); leaf.rotation.x = -side * lean; board.add(leaf);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, bh, 0.04), woodM); back.position.set(0, -bh / 2, side * 0.025); back.castShadow = true; leaf.add(back);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.98), new THREE.MeshStandardMaterial({ map: side > 0 ? art('img/poster-5b-chai-ke-saath-nashta.jpg') : aTex, roughness: 0.85 }));
      face.position.set(0, -bh / 2 + 0.04, side * 0.048); if (side < 0) face.rotation.y = Math.PI; leaf.add(face);
    });
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.94, 10), mat(C.brown)); hinge.rotation.z = Math.PI / 2; hinge.position.y = bh; board.add(hinge);
    [-1, 1].forEach(sx => { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.5), mat(C.brown)); bar.position.set(sx * 0.42, 0.35, 0); board.add(bar); });

    // ---------- Jackson Heights street: road, neighbours, the elevated train, bunting ----------
    const road = new THREE.Mesh(new THREE.PlaneGeometry(400, 9), mat('#4B4744', { roughness: 0.95 }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, -0.01, 9); road.receiveShadow = true; scene.add(road);
    for (let x = -30; x < 30; x += 3) { const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.12), mat(C.yellow)); dash.rotation.x = -Math.PI / 2; dash.position.set(x, 0.0, 9); scene.add(dash); }
    const kerb = box(400, 0.15, 0.25, mat('#B9B2A6'), 0, 0.075, 4.6);
    const shopSign = (txt, hi, bg, fg) => canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center';
      g.font = '700 44px "Playfair Display", serif'; g.fillText(txt, w / 2, 60); g.font = '40px "Rozha One", serif'; g.fillText(hi, w / 2, 110);
    });
    [[-9.4, 5.2, '#7A3E8E', 'SAREES · SILKS', 'साड़ी', C.yellow], [-14.6, 6.2, '#2E7D6B', 'MITHAI · SWEETS', 'मिठाई', C.cream],
     [9.6, 4.8, '#E8A33D', 'SPICES · GROCERY', 'मसाले', C.brown], [14.8, 6.6, '#B5413A', 'GOLD · JEWELLERS', 'गहने', C.yellow]].forEach(([x, h, col, en, hi, fg]) => {
      box(5, h, 7, mat(col), x, h / 2, -3.5);
      for (let fx = -1.6; fx <= 1.6; fx += 1.6) for (let fy = 2.6; fy < h - 0.6; fy += 1.4) box(0.8, 0.9, 0.05, mat('#F7E7C6', { emissive: 0x4a3a20 }), x + fx, fy, 0.03);
      box(4.2, 1.6, 0.05, mat('#2A2A2A'), x, 0.95, 0.03);
      plane(4.4, 1.1, shopSign(en, hi, '#FFFFFF', col === '#E8A33D' ? C.brown : col), x, 2.0, 0.07);
      const aw = box(4.6, 0.08, 1.0, mat(fg === C.cream ? C.pink : C.cream), x, 2.75, 0.5); aw.rotation.x = 0.25;
    });
    // the elevated subway line behind the block
    const steel = mat('#4F5B57', { roughness: 0.6, metalness: 0.3 });
    box(120, 0.7, 2.6, steel, 0, 7.2, -13);
    box(120, 0.35, 0.15, steel, 0, 7.75, -11.75); box(120, 0.35, 0.15, steel, 0, 7.75, -14.25);
    for (let x = -50; x <= 50; x += 5) { box(0.35, 6.9, 0.35, steel, x, 3.45, -12.2); box(0.35, 6.9, 0.35, steel, x, 3.45, -13.8); box(0.3, 0.3, 2.2, steel, x, 6.7, -13); }
    const train = new THREE.Group(); scene.add(train);
    for (let i = 0; i < 6; i++) {
      const car = box(4.4, 1.5, 1.9, mat('#C9CFD2', { metalness: 0.5, roughness: 0.35 }), i * 4.6, 8.35, -13, train);
      box(4.42, 0.14, 1.92, mat('#7B3FA0'), i * 4.6, 8.0, -13, train);
      for (let w = -1.6; w <= 1.6; w += 0.8) box(0.55, 0.45, 1.94, mat('#2B3238'), i * 4.6 + w, 8.55, -13, train);
    }
    train.position.x = -60;
    // bunting across the front, like a mela
    const flagCols = [C.pink, C.yellow, C.cream, '#E23A2A', '#1E9AA0'];
    [[-6, 4.2], [6, 4.2]].forEach(([px]) => { cyl(0.06, 0.08, 4.2, mat(C.brown), px, 2.1, 4.2, 10); });
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, x = -6 + 12 * t, y = 4.0 - Math.sin(t * Math.PI) * 0.7;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 3), mat(flagCols[i % 5], { side: THREE.DoubleSide }));
      f.rotation.x = Math.PI; f.position.set(x, y - 0.2, 4.2 - Math.sin(t * Math.PI) * 1.6); scene.add(f);
    }
    // street lamp
    cyl(0.07, 0.1, 4.6, mat('#2F3A35'), -5.4, 2.3, 4.1, 10);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe3a0 })); lamp.position.set(-5.4, 4.7, 4.1); scene.add(lamp);

    // ---------- people: photo cut-outs of customers (they always turn to face the camera) ----------
    const PEOPLE = {
      'woman-kurta': [1.62, 252 / 621],
      'man-glass': [1.72, 251 / 677],
      'man-hoodie': [1.76, 233 / 716],
      'auntie': [1.55, 198 / 574],
      'student': [1.68, 259 / 726],
      'sikh-man': [1.85, 221 / 696],
      'walker': [1.62, 199 / 570],
      'chaiwala-apron': [2.0, 277 / 724],
      'sitting-man': [1.32, 364 / 701],
      'sitting-woman': [1.28, 420 / 642],
      'uncle-kurta': [1.7, 233 / 651],
      'backpack-walker': [1.74, 347 / 636]
    };
    const texCache = {};
    const shadowTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(40,20,10,0.55)'); gr.addColorStop(1, 'rgba(40,20,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    function person(name, x, z, o) {
      o = o || {};
      const [h, ratio] = PEOPLE[name];
      const t = texCache[name] || (texCache[name] = art('img/person-' + name + '.png'));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, alphaTest: 0.4, transparent: true }));
      sp.center.set(0.5, 0);
      const hh = h * (o.scale || 1);
      sp.scale.set(hh * ratio * (o.flip ? -1 : 1), hh, 1);
      const y = o.y != null ? o.y : 0.15;
      sp.position.set(x, y, z); scene.add(sp);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(hh * 0.5, hh * 0.28), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.set(x, y + 0.01, z); scene.add(sh);
      sp.userData = { walk: !!o.speed, speed: o.speed || 0, phase: Math.random() * 6, y, shadow: sh, w: hh * ratio };
      return sp;
    }
    const movers = [];
    // behind the counter: the chai-wala pours from height
    person('chaiwala-apron', -2.3, -1.45, { y: 0.22, flip: true }); // stands on the shop floor (0.22), head about 1.7 m up
    // a short queue at the window
    person('man-hoodie', 0.05, 0.7);
    person('woman-kurta', -0.25, 1.35, { flip: true });
    // regulars on two of the stools
    person('sitting-man', -2.4, 2.0, { flip: true });
    person('sitting-woman', 2.4, 2.0);
    // a chat by the A-frame sign
    person('sikh-man', 3.95, 2.3);
    person('student', 4.6, 2.85, { flip: true });
    // aunties and uncles near the lamp
    person('auntie', -4.35, 2.6);
    person('uncle-kurta', -5.05, 2.95, { flip: true });
    person('man-glass', -3.55, 3.05);
    // passers-by on the sidewalk
    // passers-by caught mid-step (photos can't really walk, so they stay put)
    person('walker', -7.2, 3.8);
    person('backpack-walker', 6.6, 4.15, { flip: true });
    movers.push(train);
    train.userData = { train: true };


    // ---------- hanging bulbs ----------
    [-2.4, 0, 2.4].forEach(x => {
      cyl(0.008, 0.008, 0.7, mat('#222'), x, H - 0.55, -3.0, 6);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
      bulb.position.set(x, H - 0.95, -3.0); scene.add(bulb);
      const pl = new THREE.PointLight(0xffc977, 0.55, 7, 2); pl.position.copy(bulb.position); scene.add(pl);
    });

    // ---------- steam ----------
    const steamTex = canvasTex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const puffs = [];
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false }));
      s.userData = { base: i % 2 ? pots[0].position : pots[1].position, t: Math.random() };
      scene.add(s); puffs.push(s);
    }
    return { puffs, movers };
  }

  function sleeveCup(x, y, z, url) {
    // 12 oz paper cup (about 11 cm tall) with the patterned sleeve and a lid-less chai top
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.11, 28, 1, true), mat('#FAFAF7', { side: THREE.DoubleSide, roughness: 0.6 }));
    cup.position.set(x, y + 0.055, z); cup.castShadow = true; scene.add(cup);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0025, 6, 28), mat('#FFFFFF')); rim.rotation.x = Math.PI / 2; rim.position.set(x, y + 0.11, z); scene.add(rim);
    const t = art(url); t.wrapS = THREE.RepeatWrapping;
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.0435, 0.037, 0.055, 28, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
    sl.position.set(x, y + 0.055, z); scene.add(sl);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.043, 24), mat('#A8703F', { roughness: 0.4 })); tea.rotation.x = -Math.PI / 2; tea.position.set(x, y + 0.1, z); scene.add(tea);
  }
  function glass(x, y, z) {
    // steel tumbler: flared lathe body with a rolled lip, chai inside
    const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(0.03, 0), new THREE.Vector2(0.032, 0.004), new THREE.Vector2(0.04, 0.1), new THREE.Vector2(0.042, 0.105)];
    const g = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), steelM(0.2, { side: THREE.DoubleSide }));
    g.position.set(x, y, z); g.castShadow = true; scene.add(g);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.003, 6, 28), steelM(0.15)); lip.rotation.x = Math.PI / 2; lip.position.set(x, y + 0.105, z); scene.add(lip);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.038, 24), mat('#A8703F', { roughness: 0.4 })); tea.rotation.x = -Math.PI / 2; tea.position.set(x, y + 0.08, z); scene.add(tea);
  }

  // ---------- views ----------
  const views = {
    street:   { pos: [9, 6, 13], target: [0, 1.4, -2.5], title: 'The street', text: 'Evening on 74th Street, Jackson Heights. A queue at the window, regulars on the stools, aunties and uncles under the lamp, the 7 train rattling overhead and the sari and mithai shops lit up next door.' },
    window:   { pos: [2.6, 2.7, 4.4], target: [-0.6, 1.2, -0.8], title: 'Order window', text: 'The queue at the window. Order "ek cutting" or "do cutting"; the sleeved cups sit ready on the ledge, because the default order is for two.' },
    counter:  { pos: [-0.8, 2.3, -0.6], target: [-2.6, 1.3, -2.3], title: 'Chai counter', text: 'Two steel pots on the boil. The chai-wala pours from height into steel glasses or stamped kulhads, so the pour is the show.' },
    standing: { pos: [1.2, 2.0, -3.2], target: [-3.8, 1.3, -5.0], title: 'Standing bar', text: 'A long counter instead of laptop tables. Stand, sip, talk for five minutes. Return the glass for a stamp on your card.' },
    merch:    { pos: [-1.2, 2.05, -4.7], target: [4.0, 2.2, -3.45], title: 'Cutting Chai merch', text: 'The merch wall: totes on top, the six pattern postcards on easels, folded totes and sticker packs below.' },
    top:      { pos: [0.01, 22, -2.6], target: [0, 0, -2.8], title: 'Floor plan', text: 'About 400 sq ft. Window and stools at the front, chai station back-left, standing bar on the left wall, merch corner at the back right.' }
  };
  const noteTitle = document.getElementById('noteTitle'), noteText = document.getElementById('noteText');
  let tween = null;
  function go(name, instant) {
    const v = views[name]; if (!v) return;
    noteTitle.textContent = v.title; noteText.textContent = v.text;
    document.querySelectorAll('.views button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
    const to = { pos: new THREE.Vector3(...v.pos), target: new THREE.Vector3(...v.target) };
    if (instant || reduce) { camera.position.copy(to.pos); controls.target.copy(to.target); controls.update(); tween = null; return; }
    tween = { from: { pos: camera.position.clone(), target: controls.target.clone() }, to, t: 0 };
  }
  document.querySelectorAll('.views button').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < 640 ? 55 : 42; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  function start() {
    const { puffs, movers } = build();
    resize(); go('street', true);
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (tween) {
        tween.t = Math.min(1, tween.t + dt / 1.1);
        const e = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - Math.pow(-2 * tween.t + 2, 3) / 2;
        camera.position.lerpVectors(tween.from.pos, tween.to.pos, e);
        controls.target.lerpVectors(tween.from.target, tween.to.target, e);
        if (tween.t >= 1) tween = null;
      }
      if (!reduce) movers.forEach(m => {
        const u = m.userData;
        if (u.train) { m.position.x += dt * 6; if (m.position.x > 60) m.position.x = -85; return; }
      });
      puffs.forEach(p => {
        const u = p.userData; if (!reduce) u.t = (u.t + dt * 0.35) % 1;
        p.position.set(u.base.x + Math.sin(u.t * 6 + u.base.x) * 0.12, u.base.y + 0.35 + u.t * 1.3, u.base.z + Math.cos(u.t * 5) * 0.08);
        const s = 0.25 + u.t * 0.55; p.scale.set(s, s, s); p.material.opacity = 0.7 * (1 - u.t);
      });
      controls.update(); renderer.render(scene, camera);
    });
  }

  // Draw the canvas signs only after the brand fonts arrive, so the textures use them.
  const fontsReady = document.fonts ? Promise.all([
    document.fonts.load('120px "Rozha One"'), document.fonts.load('60px "Rozha One"', 'कटिंग'), document.fonts.load('700 30px "Playfair Display"'), document.fonts.load('40px "Rozha One"', 'सामान')
  ]).catch(() => {}) : Promise.resolve();
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 2500))]).then(start);
})();
