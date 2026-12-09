window.addEventListener('load', function () {
  if (typeof THREE === 'undefined') return;

  const container = document.getElementById('canvasContainer');
  let width = window.innerWidth;
  let height = window.innerHeight;

  // =========================================================================
  // 1. RENDERER & LOW-RES PS1 FRAMEBUFFER (Nearest-Neighbor Upscale)
  // =========================================================================
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const ps1Height = 320;
  let ps1Width = Math.max(180, Math.round(ps1Height * (width / Math.max(height, 1))));
  let ps1RT = new THREE.WebGLRenderTarget(ps1Width, ps1Height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);

  const screenScene = new THREE.Scene();
  const screenCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const screenMat = new THREE.MeshBasicMaterial({
    map: ps1RT.texture,
    transparent: true
  });
  screenScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), screenMat));

  // =========================================================================
  // 2. PS1 SHADER MATERIAL (Vertex Snapping + Gouraud + 15-Bit Quantization)
  // =========================================================================
  const lightDir = new THREE.Vector3(0.45, 0.72, 0.82).normalize();

  function makePs1Mat(opts) {
    return new THREE.ShaderMaterial({
      transparent: !!opts.transparent,
      uniforms: {
        uMap: { value: opts.map || null },
        uHasMap: { value: opts.map ? 1.0 : 0.0 },
        uColor: { value: new THREE.Color(opts.color !== undefined ? opts.color : 0xffffff) },
        uLightDir: { value: lightDir },
        uRimColor: { value: new THREE.Color(opts.rimColor !== undefined ? opts.rimColor : 0x164e63) },
        uAmbient: { value: opts.ambient !== undefined ? opts.ambient : 0.44 },
        uEmissive: { value: new THREE.Color(opts.emissive !== undefined ? opts.emissive : 0x000000) },
        uSnapRes: { value: new THREE.Vector2(140.0, 190.0) }
      },
      vertexShader: [
        'uniform vec3 uLightDir;',
        'uniform float uAmbient;',
        'uniform vec2 uSnapRes;',
        'varying vec2 vUv;',
        'varying float vShade;',
        'varying float vRim;',
        'void main() {',
        '  vUv = uv;',
        '  vec3 n = normalize(normalMatrix * normal);',
        '  float diff = max(dot(n, uLightDir), 0.0);',
        '  vShade = uAmbient + diff * (1.08 - uAmbient);',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  vec3 viewDir = normalize(-mv.xyz);',
        '  vRim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.5);',
        '  vec4 clip = projectionMatrix * mv;',
        '  vec3 ndc = clip.xyz / clip.w;',
        '  ndc.xy = floor(ndc.xy * uSnapRes) / uSnapRes;',
        '  gl_Position = vec4(ndc * clip.w, clip.w);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision mediump float;',
        'uniform sampler2D uMap;',
        'uniform float uHasMap;',
        'uniform vec3 uColor;',
        'uniform vec3 uRimColor;',
        'uniform vec3 uEmissive;',
        'varying vec2 vUv;',
        'varying float vShade;',
        'varying float vRim;',
        'void main() {',
        '  vec4 texel = (uHasMap > 0.5) ? texture2D(uMap, vUv) : vec4(uColor, 1.0);',
        '  if (texel.a < 0.1) discard;',
        '  vec3 lit = texel.rgb * vShade + uRimColor * vRim * 0.55 + uEmissive;',
        '  lit = floor(clamp(lit, 0.0, 1.0) * 30.0) / 30.0;',
        '  gl_FragColor = vec4(lit, texel.a);',
        '}'
      ].join('\n')
    });
  }

  // =========================================================================
  // 3. PIXEL-ART PS1 TEXTURES (Rosto, Moletom, Calca Cargo, All-Star, Celular)
  // =========================================================================
  function createPs1FaceTex() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;

    function drawFace(isBlinking, lookOffsetX, lookOffsetY, expression) {
      ctx.fillStyle = '#cfa383';
      ctx.fillRect(0, 0, 64, 64);

      const sideGradL = ctx.createLinearGradient(0, 0, 18, 0);
      sideGradL.addColorStop(0, '#8d644c');
      sideGradL.addColorStop(1, '#cfa383');
      ctx.fillStyle = sideGradL;
      ctx.fillRect(0, 0, 18, 64);

      const sideGradR = ctx.createLinearGradient(46, 0, 64, 0);
      sideGradR.addColorStop(0, '#cfa383');
      sideGradR.addColorStop(1, '#8d644c');
      ctx.fillStyle = sideGradR;
      ctx.fillRect(46, 0, 18, 64);

      ctx.fillStyle = '#dcb496';
      ctx.fillRect(23, 13, 18, 9);

      ctx.fillStyle = '#181619';
      ctx.fillRect(0, 0, 64, 10);
      ctx.fillStyle = 'rgba(24, 22, 25, 0.35)';
      ctx.fillRect(16, 10, 32, 3);
      ctx.fillStyle = '#181619';
      ctx.fillRect(10, 9, 5, 22);
      ctx.fillRect(49, 9, 5, 22);

      // Palpebras fundas
      ctx.fillStyle = '#996a52';
      ctx.fillRect(19, 25, 11, 8);
      ctx.fillRect(34, 25, 11, 8);
      ctx.fillStyle = '#6c4433';
      ctx.fillRect(20, 26, 9, 1);
      ctx.fillRect(35, 26, 9, 1);
      ctx.fillStyle = '#ad7e64';
      ctx.fillRect(20, 32, 9, 2);
      ctx.fillRect(35, 32, 9, 2);

      // Sobrancelhas
      ctx.fillStyle = '#151211';
      ctx.fillRect(19, 22, 10, 2);
      ctx.fillRect(18, 23, 2, 1);
      ctx.fillRect(35, 22, 10, 2);
      ctx.fillRect(44, 23, 2, 1);

      // Olhos
      if (isBlinking) {
        ctx.fillStyle = '#5a3829';
        ctx.fillRect(21, 29, 7, 1);
        ctx.fillRect(36, 29, 7, 1);
      } else {
        const ox = Math.max(-1, Math.min(1, Math.round(lookOffsetX || 0)));
        const oy = Math.max(-1, Math.min(1, Math.round(lookOffsetY || 0)));

        ctx.fillStyle = '#ebe3db';
        ctx.fillRect(21, 28, 7, 3);
        ctx.fillRect(36, 28, 7, 3);

        ctx.fillStyle = '#120c0a';
        ctx.fillRect(23 + ox, 28 + oy, 3, 3);
        ctx.fillRect(37 + ox, 28 + oy, 3, 3);

        ctx.fillStyle = '#1b1210';
        ctx.fillRect(21, 27, 7, 1);
        ctx.fillRect(36, 27, 7, 1);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(24 + ox, 28 + oy, 1, 1);
        ctx.fillRect(38 + ox, 28 + oy, 1, 1);
      }

      // Nariz sombreado em pixel art
      ctx.fillStyle = '#e3bc9f';
      ctx.fillRect(31, 26, 2, 10);
      ctx.fillStyle = '#b98c6f';
      ctx.fillRect(30, 28, 1, 8);
      ctx.fillRect(33, 28, 1, 8);
      ctx.fillStyle = '#a3755a';
      ctx.fillRect(29, 36, 6, 2);
      ctx.fillStyle = '#6c4736';
      ctx.fillRect(29, 37, 2, 1);
      ctx.fillRect(33, 37, 2, 1);

      // Boca
      ctx.fillStyle = '#bc8e70';
      ctx.fillRect(31, 39, 2, 3);
      ctx.fillStyle = '#9e5d56';
      ctx.fillRect(27, 43, 10, 2);
      ctx.fillStyle = '#b9776d';
      ctx.fillRect(28, 45, 8, 2);
      ctx.fillStyle = '#6a3c37';
      ctx.fillRect(27, 44, 10, 1);
      if (expression === 'smile') {
        ctx.fillRect(26, 43, 1, 1);
        ctx.fillRect(37, 43, 1, 1);
      }
      ctx.fillStyle = '#a5795f';
      ctx.fillRect(29, 48, 6, 1);

      ctx.fillStyle = '#926850';
      ctx.fillRect(0, 58, 64, 6);

      tex.needsUpdate = true;
    }

    drawFace(false, 0, 0, 'neutral');
    return { tex: tex, drawFace: drawFace };
  }

  function createKnitSweaterTex() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#121318';
    ctx.fillRect(0, 0, 64, 64);

    for (let y = 0; y < 64; y += 4) {
      for (let x = 0; x < 64; x += 4) {
        ctx.fillStyle = ((x + y) % 8 === 0) ? '#1c1e26' : '#0d0e12';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function createCargoPantsTex() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#16181f';
    ctx.fillRect(0, 0, 64, 64);

    ctx.fillStyle = '#1e212b';
    for (let y = 0; y < 64; y += 6) {
      for (let x = 0; x < 64; x += 6) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.fillStyle = '#0e1015';
    ctx.fillRect(0, 0, 2, 64);
    ctx.fillRect(62, 0, 2, 64);

    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function createAllStarLacesTex() {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 32, 64);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(9, 4, 14, 56);

    for (let y = 10; y <= 52; y += 8) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(7, y, 2, 2);
      ctx.fillRect(23, y, 2, 2);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(9, y, 14, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(11, y + 3, 10, 1);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    return tex;
  }

  function createAllStarPatchTex() {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 32, 32);

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(16, 16, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(16, 16, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(14, 10, 4, 12);
    ctx.fillRect(10, 14, 12, 4);

    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    return tex;
  }

  function createPhoneScreenTex() {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 32, 64);

    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(3, 3, 26, 3);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(3, 12, 26, 18);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(3, 12, 4, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(9, 15, 16, 3);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(9, 21, 12, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(9, 25, 18, 2);

    ctx.fillStyle = '#172033';
    ctx.fillRect(3, 34, 26, 12);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(5, 37, 14, 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(5, 41, 20, 2);

    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    return tex;
  }

  // =========================================================================
  // 4. CONSTRUCAO DO PERSONAGEM 3D PS1 DE CORPO INTEIRO
  // =========================================================================
  const faceCtrl = createPs1FaceTex();
  const sweaterTex = createKnitSweaterTex();
  const cargoTex = createCargoPantsTex();
  const lacesTex = createAllStarLacesTex();
  const patchTex = createAllStarPatchTex();
  const phoneTex = createPhoneScreenTex();

  const skinMat = makePs1Mat({ color: 0xc99c7d });
  const faceMat = makePs1Mat({ map: faceCtrl.tex, ambient: 0.50 });
  const hairDarkMat = makePs1Mat({ color: 0x171619 });
  const hairMidMat = makePs1Mat({ color: 0x26252b });
  const earbudMat = makePs1Mat({ color: 0x0d0f14, emissive: 0x000000 });
  const sweaterMat = makePs1Mat({ map: sweaterTex });
  const sweaterRibMat = makePs1Mat({ color: 0x0b0c10 });
  const shirtCollarMat = makePs1Mat({ color: 0xf1f5f9 });
  const shirtTailShadeMat = makePs1Mat({ color: 0xdbe2ea });
  const silverChainMat = makePs1Mat({ color: 0xe2e8f0 });
  const cargoMat = makePs1Mat({ map: cargoTex });
  const cargoPocketMat = makePs1Mat({ color: 0x1e212b });
  const redCanvasMat = makePs1Mat({ color: 0xdc2626 });
  const redDarkMat = makePs1Mat({ color: 0xb91c1c });
  const whiteRubberMat = makePs1Mat({ color: 0xf8fafc });
  const blackStripeMat = makePs1Mat({ color: 0x111827 });
  const lacesMat = makePs1Mat({ map: lacesTex });
  const patchMat = makePs1Mat({ map: patchTex, transparent: true });
  const phoneBodyMat = makePs1Mat({ color: 0x18181b });
  const phoneScreenMat = makePs1Mat({ map: phoneTex, emissive: 0x38bdf8, ambient: 0.85 });

  const characterRoot = new THREE.Group();
  scene.add(characterRoot);

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 16),
    new THREE.MeshBasicMaterial({ color: 0x020408, transparent: true, opacity: 0.55 })
  );
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.position.set(0, 0.002, 0);
  characterRoot.add(shadowDisc);

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.59, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  floorRing.rotation.x = -Math.PI * 0.5;
  floorRing.position.set(0, 0.003, 0);
  characterRoot.add(floorRing);

  // Quadril / Pelvis
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 1.04, 0);
  characterRoot.add(pelvisGroup);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.25), cargoMat);
  pelvisMesh.position.set(0, 0.02, 0);
  pelvisGroup.add(pelvisMesh);

  // Tronco
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.08, 0);
  pelvisGroup.add(torsoGroup);

  // Moletom preto grande (oversized)
  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.72, 12), sweaterMat);
  torsoMesh.scale.set(1.12, 1.0, 0.68);
  torsoMesh.position.set(0, 0.20, 0);
  torsoGroup.add(torsoMesh);

  const sweaterHem = new THREE.Mesh(new THREE.CylinderGeometry(0.256, 0.252, 0.07, 12), sweaterRibMat);
  sweaterHem.scale.set(1.13, 1.0, 0.69);
  sweaterHem.position.set(0, -0.18, 0);
  torsoGroup.add(sweaterHem);

  // Pontinhas retangulares da camisa social saindo por baixo do moletom
  const shirtSkirtGroup = new THREE.Group();
  shirtSkirtGroup.position.set(0, -0.225, 0);
  shirtSkirtGroup.scale.set(1.0, 0.70, 0.70);
  torsoGroup.add(shirtSkirtGroup);

  const frontStrips = [
    { x: -0.18, y: -0.015, z:  0.148, w: 0.11, h: 0.085, d: 0.022, ry: -0.22, mat: shirtCollarMat },
    { x: -0.065, y: -0.022, z: 0.162, w: 0.11, h: 0.095, d: 0.022, ry: -0.06, mat: shirtCollarMat },
    { x:  0.065, y: -0.022, z: 0.162, w: 0.11, h: 0.095, d: 0.022, ry:  0.06, mat: shirtTailShadeMat },
    { x:  0.18, y: -0.015, z:  0.148, w: 0.11, h: 0.085, d: 0.022, ry:  0.22, mat: shirtTailShadeMat },
    { x: -0.255, y: -0.010, z:  0.04, w: 0.022, h: 0.075, d: 0.12, ry: 0, mat: shirtTailShadeMat },
    { x: -0.255, y: -0.010, z: -0.07, w: 0.022, h: 0.075, d: 0.11, ry: 0, mat: shirtTailShadeMat },
    { x:  0.255, y: -0.010, z:  0.04, w: 0.022, h: 0.075, d: 0.12, ry: 0, mat: shirtTailShadeMat },
    { x:  0.255, y: -0.010, z: -0.07, w: 0.022, h: 0.075, d: 0.11, ry: 0, mat: shirtTailShadeMat },
    { x: -0.16, y: -0.018, z: -0.152, w: 0.13, h: 0.088, d: 0.022, ry:  0.16, mat: shirtTailShadeMat },
    { x:  0.00, y: -0.024, z: -0.162, w: 0.15, h: 0.095, d: 0.022, ry:  0.00, mat: shirtCollarMat },
    { x:  0.16, y: -0.018, z: -0.152, w: 0.13, h: 0.088, d: 0.022, ry: -0.16, mat: shirtTailShadeMat }
  ];
  frontStrips.forEach(function (st) {
    const stripMesh = new THREE.Mesh(new THREE.BoxGeometry(st.w, st.h, st.d), st.mat);
    stripMesh.position.set(st.x, st.y, st.z);
    stripMesh.rotation.y = st.ry;
    shirtSkirtGroup.add(stripMesh);
  });

  // Gola do moletom + gola da camisa social branca + correntinha prata
  const collarGroup = new THREE.Group();
  collarGroup.position.set(0, 0.555, 0);
  torsoGroup.add(collarGroup);

  const crewNeckRing = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.022, 6, 14), sweaterRibMat);
  crewNeckRing.position.set(0, 0.0, 0.008);
  crewNeckRing.rotation.x = Math.PI * 0.5 + 0.10;
  collarGroup.add(crewNeckRing);

  const collarBand = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.104, 0.052, 12), shirtCollarMat);
  collarBand.position.set(0, 0.024, 0.005);
  collarGroup.add(collarBand);

  [-1, 1].forEach(function (side) {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.044, 0.016), shirtCollarMat);
    tab.position.set(side * 0.052, 0.014, 0.092);
    tab.rotation.set(-0.34, side * 0.42, side * -0.22);
    collarGroup.add(tab);
  });

  const chainMesh = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.005, 5, 16, Math.PI * 1.05), silverChainMat);
  chainMesh.position.set(0, 0.006, 0.098);
  chainMesh.rotation.set(0.38, 0, Math.PI * 0.975);
  collarGroup.add(chainMesh);

  // Pescoco
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.086, 0.14, 10), skinMat);
  neckMesh.position.set(0, 0.625, 0);
  torsoGroup.add(neckMesh);

  // Cabeca, Orelhas, Fones Intra-auriculares e Cabelo Wolf Cut
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.68, 0.01);
  torsoGroup.add(headPivot);

  const headGeo = new THREE.CylinderGeometry(0.185, 0.12, 0.42, 12, 5, false);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    let z = hPos.getZ(i);
    const normY = (y + 0.21) / 0.42;
    if (normY > 0.78) {
      x *= 0.82; z *= 0.82;
    } else if (normY < 0.24) {
      const s = 0.70 + normY * 0.95;
      x *= s; z *= 0.88;
      if (z < 0) z -= 0.015;
    }
    if (normY > 0.35 && normY < 0.65) x *= 1.03;
    hPos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.position.set(0, 0.21, 0);
  headMesh.rotation.y = Math.PI;
  headPivot.add(headMesh);

  [-1, 1].forEach(function (side) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.095, 0.052), skinMat);
    ear.position.set(side * 0.175, 0.185, -0.01);
    ear.rotation.z = side * -0.06;
    headPivot.add(ear);

    const budHead = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.032, 0.032), earbudMat);
    budHead.position.set(side * 0.185, 0.175, 0.02);
    const budStem = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.058, 0.018), earbudMat);
    budStem.position.set(side * 0.190, 0.145, 0.028);
    budStem.rotation.z = side * 0.08;
    headPivot.add(budHead, budStem);
  });

  // Cabelo Wolf-Cut esculpido (topo arredondado sem vazar pele)
  const hairGroup = new THREE.Group();
  headPivot.add(hairGroup);

  const hairShellGeo = new THREE.SphereGeometry(0.214, 16, 12);
  const hsPos = hairShellGeo.attributes.position;
  for (let i = 0; i < hsPos.count; i++) {
    let x = hsPos.getX(i);
    let y = hsPos.getY(i);
    let z = hsPos.getZ(i);

    if (z > 0.035 && y < 0.025) {
      z *= 0.22;
      x *= 0.92;
    }
    if (z < -0.035 && y < 0.0) {
      y *= 1.34;
      z *= 0.90;
      x *= 0.93;
    }
    if (y > 0.02) {
      y *= 0.96;
      x *= 1.02;
      z *= 1.02;
    }
    hsPos.setXYZ(i, x, y, z);
  }
  hairShellGeo.computeVertexNormals();
  const hairShell = new THREE.Mesh(hairShellGeo, hairDarkMat);
  hairShell.position.set(0, 0.292, -0.015);
  hairGroup.add(hairShell);

  function addHairStrand(x, y, z, rx, ry, rz, radius, length, mat) {
    const strandGeo = new THREE.ConeGeometry(radius, length, 4);
    strandGeo.rotateX(Math.PI);
    const m = new THREE.Mesh(strandGeo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    hairGroup.add(m);
  }

  // Mechas suaves no topo da cabeca
  addHairStrand(-0.045, 0.495, -0.01, -0.18,  0.15,  0.32, 0.044, 0.09, hairMidMat);
  addHairStrand( 0.045, 0.495, -0.02, -0.18, -0.15, -0.32, 0.044, 0.09, hairDarkMat);
  addHairStrand( 0.000, 0.488,  0.05, -0.35,  0.00,  0.05, 0.046, 0.10, hairMidMat);

  // Franja repicada
  addHairStrand(-0.085, 0.34, 0.165, -0.25,  0.2,  0.22, 0.048, 0.13, hairDarkMat);
  addHairStrand(-0.025, 0.35, 0.178, -0.22,  0.0,  0.08, 0.044, 0.11, hairMidMat);
  addHairStrand( 0.035, 0.35, 0.178, -0.22,  0.0, -0.10, 0.044, 0.11, hairDarkMat);
  addHairStrand( 0.090, 0.34, 0.162, -0.25, -0.2, -0.24, 0.048, 0.13, hairMidMat);

  // Laterais
  addHairStrand(-0.172, 0.24,  0.05,  0.05, 0.0,  0.14, 0.052, 0.21, hairDarkMat);
  addHairStrand( 0.172, 0.24,  0.05,  0.05, 0.0, -0.14, 0.052, 0.21, hairMidMat);
  addHairStrand(-0.168, 0.14, -0.05, -0.08, 0.0,  0.18, 0.050, 0.19, hairMidMat);
  addHairStrand( 0.168, 0.14, -0.05, -0.08, 0.0, -0.18, 0.050, 0.19, hairDarkMat);

  // Nuca repicada
  addHairStrand(-0.09, 0.11, -0.165, -0.16, 0.0,  0.12, 0.055, 0.18, hairDarkMat);
  addHairStrand( 0.00, 0.10, -0.175, -0.18, 0.0,  0.00, 0.060, 0.19, hairMidMat);
  addHairStrand( 0.09, 0.11, -0.165, -0.16, 0.0, -0.12, 0.055, 0.18, hairDarkMat);

  // Bracos articulados (ombro arredondado + cotovelo + punho + mao)
  function buildArm(side) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.275, 0.485, 0);
    torsoGroup.add(shoulderPivot);

    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 7), sweaterMat);
    shoulderJoint.scale.set(0.95, 1.05, 0.92);
    shoulderPivot.add(shoulderJoint);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.066, 0.28, 8), sweaterMat);
    upperArm.position.set(side * 0.012, -0.14, 0);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(side * 0.016, -0.28, 0);
    shoulderPivot.add(elbowPivot);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.064, 7, 6), sweaterMat);
    elbowPivot.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.052, 0.25, 8), sweaterMat);
    forearm.position.set(0, -0.125, 0);
    elbowPivot.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.048, 0.036, 8), sweaterRibMat);
    cuff.position.set(0, -0.255, 0);
    elbowPivot.add(cuff);

    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.305, 0);
    elbowPivot.add(handGroup);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.068, 0.064), skinMat);
    handGroup.add(palm);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.058), skinMat);
    fingers.position.set(-side * 0.004, -0.048, 0.002);
    fingers.rotation.z = -side * 0.14;
    handGroup.add(fingers);

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.038, 0.024), skinMat);
    thumb.position.set(-side * 0.012, -0.012, 0.036);
    thumb.rotation.x = 0.35;
    handGroup.add(thumb);

    return { shoulder: shoulderPivot, elbow: elbowPivot, hand: handGroup };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Smartphone na mao direita
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(-0.022, -0.025, 0.048);
  phoneGroup.rotation.set(-0.35, -0.25, 0.12);
  phoneGroup.visible = false;

  const phoneCase = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.175, 0.016), phoneBodyMat);
  const phoneDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.160), phoneScreenMat);
  phoneDisplay.position.set(0, 0, 0.009);
  phoneGroup.add(phoneCase, phoneDisplay);
  rightArm.hand.add(phoneGroup);

  // Pernas articuladas: Calca Cargo Preta + Tenis All-Star Cano Alto Vermelho
  function buildLeg(side) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.13, -0.04, 0);
    pelvisGroup.add(hipPivot);

    const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.44, 8), cargoMat);
    thighMesh.position.set(0, -0.22, 0);
    hipPivot.add(thighMesh);

    const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.125), cargoPocketMat);
    cargoPocket.position.set(side * 0.102, -0.24, 0.01);
    const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.042, 0.132), cargoMat);
    pocketFlap.position.set(side * 0.104, -0.155, 0.01);
    hipPivot.add(cargoPocket, pocketFlap);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.44, 0);
    hipPivot.add(kneePivot);

    const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.40, 8), cargoMat);
    shinMesh.position.set(0, -0.20, 0);
    kneePivot.add(shinMesh);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.40, 0);
    kneePivot.add(anklePivot);

    const shoeGroup = new THREE.Group();
    anklePivot.add(shoeGroup);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.042, 0.305), whiteRubberMat);
    sole.position.set(0, -0.139, 0.055);
    shoeGroup.add(sole);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.010, 0.308), blackStripeMat);
    stripe.position.set(0, -0.128, 0.055);
    shoeGroup.add(stripe);

    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.056, 0.095), whiteRubberMat);
    toeCap.position.set(0, -0.102, 0.165);
    shoeGroup.add(toeCap);

    const footUpper = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.068, 0.195), redCanvasMat);
    footUpper.position.set(0, -0.092, 0.032);
    shoeGroup.add(footUpper);

    const highTop = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.135, 0.148), redDarkMat);
    highTop.position.set(0, -0.015, 0.005);
    shoeGroup.add(highTop);

    const frontLaces = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.165), lacesMat);
    frontLaces.position.set(0, -0.025, 0.081);
    frontLaces.rotation.x = -0.16;
    shoeGroup.add(frontLaces);

    const anklePatch = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.058), patchMat);
    anklePatch.position.set(-side * 0.068, -0.005, 0.005);
    anklePatch.rotation.y = -side * Math.PI * 0.5;
    shoeGroup.add(anklePatch);

    return { hip: hipPivot, knee: kneePivot, ankle: anklePivot };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // 5. NOTAS MUSICAIS 8-BIT FLUTUANTES
  // =========================================================================
  function createMusicNoteTex(symbol) {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 24px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 16, 17);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    return tex;
  }

  const noteTexA = createMusicNoteTex('♪');
  const noteTexB = createMusicNoteTex('♫');
  const musicNotes = [];
  for (let i = 0; i < 6; i++) {
    const nMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.14),
      new THREE.MeshBasicMaterial({
        map: (i % 2 === 0) ? noteTexA : noteTexB,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide
      })
    );
    nMesh.visible = false;
    characterRoot.add(nMesh);
    musicNotes.push({
      mesh: nMesh,
      phase: i * 1.05,
      side: (i % 2 === 0) ? -1 : 1
    });
  }

  // =========================================================================
  // 6. CAMERA ORBIT & RASTREAMENTO DO MOUSE
  // =========================================================================
  const camTarget = new THREE.Vector3(0, 1.08, 0);
  const camSpherical = { radius: 4.35, theta: 0.18, phi: 1.44 };
  const pointerNdc = { x: 0, y: 0 };

  let isDragging = false;
  let lastPointer = { x: 0, y: 0 };

  function updateCamera() {
    const r = camSpherical.radius;
    camera.position.set(
      camTarget.x + r * Math.sin(camSpherical.phi) * Math.sin(camSpherical.theta),
      camTarget.y + r * Math.cos(camSpherical.phi),
      camTarget.z + r * Math.sin(camSpherical.phi) * Math.cos(camSpherical.theta)
    );
    camera.lookAt(camTarget);
  }
  updateCamera();

  renderer.domElement.addEventListener('pointerdown', function (e) {
    isDragging = true;
    lastPointer = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('pointermove', function (e) {
    pointerNdc.x = (e.clientX / Math.max(width, 1)) * 2 - 1;
    pointerNdc.y = -((e.clientY / Math.max(height, 1)) * 2 - 1);

    if (isDragging) {
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      camSpherical.theta -= dx * 0.008;
      camSpherical.phi = Math.max(0.55, Math.min(1.62, camSpherical.phi - dy * 0.007));
    }
  });

  window.addEventListener('pointerup', function () {
    isDragging = false;
  });

  renderer.domElement.addEventListener('wheel', function (e) {
    e.preventDefault();
    camSpherical.radius = Math.max(2.1, Math.min(6.8, camSpherical.radius + e.deltaY * 0.003));
  }, { passive: false });

  // =========================================================================
  // 7. MAQUINA DE ESTADOS DE ANIMACAO (Intervalo Longo + Trava Infinita)
  // =========================================================================
  const ACTION_DURATIONS = {
    IDLE: 10.0,
    WAVE: 4.5,
    LOOK_BACK: 6.5,
    CHAIR: 8.0,
    PHONE: 7.0,
    DANCE: 8.0
  };

  const AUTO_SEQUENCE = ['IDLE', 'WAVE', 'IDLE', 'LOOK_BACK', 'IDLE', 'CHAIR', 'IDLE', 'PHONE', 'IDLE', 'DANCE'];
  let autoIndex = 0;
  let autoCycleEnabled = true;
  let currentAction = 'IDLE';
  let actionTimer = 0;

  const actionButtons = document.querySelectorAll('#actionBar [data-action]');
  const btnAuto = document.getElementById('btnAuto');

  function setAction(newAction, fromAuto) {
    if (!fromAuto && newAction !== 'AUTO') {
      autoCycleEnabled = false;
      btnAuto.textContent = 'AUTO: OFF';
      btnAuto.classList.remove('auto-on');
    }
    currentAction = newAction;
    actionTimer = 0;

    actionButtons.forEach(function (btn) {
      const act = btn.getAttribute('data-action');
      if (act === 'AUTO') return;
      btn.classList.toggle('active', act === currentAction);
    });
  }

  actionButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const act = btn.getAttribute('data-action');
      if (act === 'AUTO') {
        autoCycleEnabled = !autoCycleEnabled;
        btnAuto.textContent = autoCycleEnabled ? 'AUTO: ON' : 'AUTO: OFF';
        btnAuto.classList.toggle('auto-on', autoCycleEnabled);
        if (autoCycleEnabled) {
          actionTimer = 0;
        }
        return;
      }
      setAction(act, false);
    });
  });

  document.getElementById('btnResetCam').addEventListener('click', function () {
    camSpherical.radius = 4.35;
    camSpherical.theta = 0.18;
    camSpherical.phi = 1.44;
    camTarget.set(0, 1.08, 0);
  });

  function damp(cur, target, lambda, dt) {
    return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
  }

  const pose = {
    pelvisY: 1.04,
    pelvisZ: 0,
    pelvisRotY: 0,
    torsoRotX: 0,
    torsoRotY: 0,
    torsoRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    lShoulderX: 0, lShoulderY: 0, lShoulderZ: -0.09,
    lElbowX: -0.16, lElbowZ: 0.04,
    rShoulderX: 0, rShoulderY: 0, rShoulderZ: 0.09,
    rElbowX: -0.16, rElbowZ: -0.04,
    lHipX: 0, lHipZ: -0.025,
    lKneeX: 0,
    lAnkleX: 0,
    rHipX: 0, rHipZ: 0.025,
    rKneeX: 0,
    rAnkleX: 0
  };

  // =========================================================================
  // 8. LOOP PRINCIPAL DE ANIMACAO
  // =========================================================================
  const clock = new THREE.Clock();
  let blinkTimer = 0;
  let isBlinking = false;
  let lastLookX = 0;
  let lastLookY = 0;
  let lastExpr = 'neutral';

  function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();
    actionTimer += dt;

    if (autoCycleEnabled) {
      const maxDur = ACTION_DURATIONS[currentAction] || 10.0;
      if (actionTimer >= maxDur) {
        autoIndex = (autoIndex + 1) % AUTO_SEQUENCE.length;
        currentAction = AUTO_SEQUENCE[autoIndex];
        actionTimer = 0;
        actionButtons.forEach(function (btn) {
          const act = btn.getAttribute('data-action');
          if (act !== 'AUTO') btn.classList.toggle('active', act === currentAction);
        });
      }
    }

    // Pose base parado (respiracao + olhar acompanhando mouse)
    const breathe = Math.sin(elapsed * 2.1);
    const mouseHeadY = Math.max(-0.52, Math.min(0.52, pointerNdc.x * 0.48));
    const mouseHeadX = Math.max(-0.30, Math.min(0.30, -pointerNdc.y * 0.28));

    pose.pelvisY = 1.04 + breathe * 0.008;
    pose.pelvisZ = 0;
    pose.pelvisRotY = Math.sin(elapsed * 0.8) * 0.03;

    pose.torsoRotX = breathe * 0.015;
    pose.torsoRotY = mouseHeadY * 0.22;
    pose.torsoRotZ = Math.sin(elapsed * 1.05) * 0.015;

    pose.headRotX = mouseHeadX;
    pose.headRotY = mouseHeadY * 0.78;
    pose.headRotZ = Math.sin(elapsed * 1.1) * 0.025;

    pose.lShoulderX = 0.04 + breathe * 0.02;
    pose.lShoulderY = 0;
    pose.lShoulderZ = -0.09 - breathe * 0.015;
    pose.lElbowX = -0.16;
    pose.lElbowZ = 0.04;

    pose.rShoulderX = 0.04 + breathe * 0.02;
    pose.rShoulderY = 0;
    pose.rShoulderZ = 0.09 + breathe * 0.015;
    pose.rElbowX = -0.16;
    pose.rElbowZ = -0.04;

    pose.lHipX = 0;
    pose.lHipZ = -0.025;
    pose.lKneeX = 0;
    pose.lAnkleX = 0;

    pose.rHipX = 0;
    pose.rHipZ = 0.025;
    pose.rKneeX = 0;
    pose.rAnkleX = 0;

    let showPhone = false;
    let showMusic = false;
    let expr = 'neutral';

    // 1. ACENAR (eterno quando travado)
    if (currentAction === 'WAVE') {
      expr = 'smile';
      const waveSwing = Math.sin(actionTimer * 8.5) * 0.34;
      pose.rShoulderX = -0.22;
      pose.rShoulderY = -0.15;
      pose.rShoulderZ = 2.45 + waveSwing;
      pose.rElbowX = -0.58 - Math.abs(waveSwing) * 0.25;
      pose.rElbowZ = -0.28;
      pose.headRotZ = 0.06;
      pose.torsoRotZ = -0.04;
    }

    // 2. OLHAR PARA TRAS (ciclo lento de 9s olhando e voltando)
    if (currentAction === 'LOOK_BACK') {
      const cyclePos = (actionTimer % 9.0) / 9.0;
      let turnAmount = 0;
      if (cyclePos < 0.16) {
        const p = cyclePos / 0.16;
        turnAmount = p * p * (3 - 2 * p);
      } else if (cyclePos < 0.54) {
        turnAmount = 1.0;
      } else if (cyclePos < 0.72) {
        const p = 1 - (cyclePos - 0.54) / 0.18;
        turnAmount = p * p * (3 - 2 * p);
      } else {
        turnAmount = 0;
      }

      pose.pelvisRotY = -0.42 * turnAmount;
      pose.torsoRotY = -0.78 * turnAmount;
      pose.headRotY = -0.95 * turnAmount + (1 - turnAmount) * mouseHeadY * 0.6;
      pose.headRotX = 0.05 * turnAmount + (1 - turnAmount) * mouseHeadX;
      pose.lShoulderX = -0.18 * turnAmount;
      pose.rShoulderX = 0.22 * turnAmount;
    }

    // 3. CADEIRA INVISIVEL (sentado direto e infinito quando travado)
    if (currentAction === 'CHAIR') {
      const sitIn = Math.min(1, actionTimer / 0.55);
      const standOut = autoCycleEnabled ? Math.min(1, (ACTION_DURATIONS.CHAIR - actionTimer) / 0.60) : 1.0;
      const s = sitIn * sitIn * (3 - 2 * sitIn) * (standOut * standOut * (3 - 2 * standOut));

      const chillNod = Math.sin(actionTimer * 2.0) * 0.03 * s;
      const footTap = Math.max(0, Math.sin(actionTimer * 4.8)) * 0.14 * s;

      pose.pelvisY = 1.04 - 0.42 * s;
      pose.pelvisZ = -0.24 * s;
      pose.pelvisRotY = 0.16 * s;

      pose.torsoRotX = -0.05 * s;
      pose.torsoRotY = mouseHeadY * 0.25;
      pose.torsoRotZ = Math.sin(actionTimer * 1.3) * 0.02 * s;

      pose.lHipX = -1.52 * s;
      pose.lHipZ = -0.06 * s;
      pose.lKneeX = 1.52 * s;
      pose.lAnkleX = 0;

      pose.rHipX = -1.52 * s;
      pose.rHipZ = 0.06 * s;
      pose.rKneeX = 1.52 * s;
      pose.rAnkleX = -footTap;

      pose.lShoulderX = -0.34 * s;
      pose.lShoulderZ = -0.06 * s;
      pose.lElbowX = -0.92 * s;
      pose.lElbowZ = 0.12 * s;

      pose.rShoulderX = -0.34 * s;
      pose.rShoulderZ = 0.06 * s;
      pose.rElbowX = -0.92 * s;
      pose.rElbowZ = -0.12 * s;

      pose.headRotX = mouseHeadX * 0.6 + chillNod;
      pose.headRotY = mouseHeadY * 0.85;
      pose.headRotZ = Math.sin(actionTimer * 1.2) * 0.03 * s;
    }

    // 4. CELULAR (pega e fica mexendo sem guardar quando travado)
    if (currentAction === 'PHONE') {
      const t = actionTimer;
      if (t < 0.55) {
        const reach = Math.sin((t / 0.55) * Math.PI * 0.5);
        pose.rShoulderX = 0.14 * reach;
        pose.rShoulderZ = 0.22 * reach;
        pose.rElbowX = -0.48 * reach;
        pose.headRotX = 0.22 * reach;
        pose.headRotY = -0.18 * reach;
      } else if (!autoCycleEnabled || t < ACTION_DURATIONS.PHONE - 0.65) {
        showPhone = true;
        const thumbTap = Math.sin(t * 6.5) > 0.62 ? -0.05 : 0;
        pose.rShoulderX = -0.78;
        pose.rShoulderY = -0.28;
        pose.rShoulderZ = 0.18;
        pose.rElbowX = -1.48 + thumbTap;
        pose.rElbowZ = -0.42;

        pose.torsoRotY = -0.10;
        pose.headRotX = 0.30 + Math.sin(t * 1.8) * 0.03;
        pose.headRotY = -0.10;
      } else {
        const back = Math.max(0, Math.min(1, (ACTION_DURATIONS.PHONE - t) / 0.65));
        pose.rShoulderX = -0.78 * back;
        pose.rShoulderY = -0.28 * back;
        pose.rShoulderZ = 0.18 * back + 0.09;
        pose.rElbowX = -1.48 * back - 0.16;
        pose.rElbowZ = -0.42 * back;
        pose.headRotX = 0.30 * back;
      }
    }

    // 5. MUSICA / DANCA (coloca fone e danca sem parar quando travado)
    if (currentAction === 'DANCE') {
      showMusic = true;
      expr = 'smile';
      const t = actionTimer;

      if (t < 1.05) {
        const putIn = Math.sin(Math.min(1, t / 0.80) * Math.PI * 0.5);
        pose.lShoulderX = -0.42 * putIn;
        pose.lShoulderZ = -1.38 * putIn;
        pose.lElbowX = -1.65 * putIn;
        pose.lElbowZ = 0.55 * putIn;

        pose.rShoulderX = -0.42 * putIn;
        pose.rShoulderZ = 1.38 * putIn;
        pose.rElbowX = -1.65 * putIn;
        pose.rElbowZ = -0.55 * putIn;

        pose.headRotZ = Math.sin(t * 6.0) * 0.08;
      } else {
        const beat = (t - 1.05) * 6.2;
        const bounce = Math.abs(Math.sin(beat));
        const sideGroove = Math.sin(beat * 0.5);

        pose.pelvisY = 1.04 - bounce * 0.065;
        pose.pelvisRotY = sideGroove * 0.24;
        pose.torsoRotY = -sideGroove * 0.20;
        pose.torsoRotZ = sideGroove * 0.11;
        pose.torsoRotX = 0.06 + bounce * 0.05;

        pose.headRotX = 0.08 + Math.sin(beat * 2.0) * 0.11;
        pose.headRotY = sideGroove * 0.25;
        pose.headRotZ = -sideGroove * 0.12;

        pose.lShoulderX = -0.36 + Math.sin(beat) * 0.22;
        pose.lShoulderZ = -0.34 - bounce * 0.14;
        pose.lElbowX = -1.05 - Math.cos(beat) * 0.24;
        pose.lElbowZ = 0.26;

        pose.rShoulderX = -0.36 - Math.sin(beat) * 0.22;
        pose.rShoulderZ = 0.34 + bounce * 0.14;
        pose.rElbowX = -1.05 + Math.cos(beat) * 0.24;
        pose.rElbowZ = -0.26;

        const kneeBend = bounce * 0.30;
        pose.lHipX = -kneeBend * 0.52;
        pose.lKneeX = kneeBend;
        pose.lAnkleX = -kneeBend * 0.48;

        pose.rHipX = -kneeBend * 0.52;
        pose.rKneeX = kneeBend;
        pose.rAnkleX = -kneeBend * 0.48;
      }
    }

    // Interpolacao suave das articulacoes
    const spd = 11.0;
    pelvisGroup.position.y = damp(pelvisGroup.position.y, pose.pelvisY, spd, dt);
    pelvisGroup.position.z = damp(pelvisGroup.position.z, pose.pelvisZ, spd, dt);
    pelvisGroup.rotation.y = damp(pelvisGroup.rotation.y, pose.pelvisRotY, spd, dt);

    torsoGroup.rotation.x = damp(torsoGroup.rotation.x, pose.torsoRotX, spd, dt);
    torsoGroup.rotation.y = damp(torsoGroup.rotation.y, pose.torsoRotY, spd, dt);
    torsoGroup.rotation.z = damp(torsoGroup.rotation.z, pose.torsoRotZ, spd, dt);

    headPivot.rotation.x = damp(headPivot.rotation.x, pose.headRotX, spd, dt);
    headPivot.rotation.y = damp(headPivot.rotation.y, pose.headRotY, spd, dt);
    headPivot.rotation.z = damp(headPivot.rotation.z, pose.headRotZ, spd, dt);

    leftArm.shoulder.rotation.x = damp(leftArm.shoulder.rotation.x, pose.lShoulderX, spd, dt);
    leftArm.shoulder.rotation.y = damp(leftArm.shoulder.rotation.y, pose.lShoulderY, spd, dt);
    leftArm.shoulder.rotation.z = damp(leftArm.shoulder.rotation.z, pose.lShoulderZ, spd, dt);
    leftArm.elbow.rotation.x = damp(leftArm.elbow.rotation.x, pose.lElbowX, spd, dt);
    leftArm.elbow.rotation.z = damp(leftArm.elbow.rotation.z, pose.lElbowZ, spd, dt);

    rightArm.shoulder.rotation.x = damp(rightArm.shoulder.rotation.x, pose.rShoulderX, spd, dt);
    rightArm.shoulder.rotation.y = damp(rightArm.shoulder.rotation.y, pose.rShoulderY, spd, dt);
    rightArm.shoulder.rotation.z = damp(rightArm.shoulder.rotation.z, pose.rShoulderZ, spd, dt);
    rightArm.elbow.rotation.x = damp(rightArm.elbow.rotation.x, pose.rElbowX, spd, dt);
    rightArm.elbow.rotation.z = damp(rightArm.elbow.rotation.z, pose.rElbowZ, spd, dt);

    leftLeg.hip.rotation.x = damp(leftLeg.hip.rotation.x, pose.lHipX, spd, dt);
    leftLeg.hip.rotation.z = damp(leftLeg.hip.rotation.z, pose.lHipZ, spd, dt);
    leftLeg.knee.rotation.x = damp(leftLeg.knee.rotation.x, pose.lKneeX, spd, dt);
    leftLeg.ankle.rotation.x = damp(leftLeg.ankle.rotation.x, pose.lAnkleX, spd, dt);

    rightLeg.hip.rotation.x = damp(rightLeg.hip.rotation.x, pose.rHipX, spd, dt);
    rightLeg.hip.rotation.z = damp(rightLeg.hip.rotation.z, pose.rHipZ, spd, dt);
    rightLeg.knee.rotation.x = damp(rightLeg.knee.rotation.x, pose.rKneeX, spd, dt);
    rightLeg.ankle.rotation.x = damp(rightLeg.ankle.rotation.x, pose.rAnkleX, spd, dt);

    phoneGroup.visible = showPhone;

    earbudMat.uniforms.uEmissive.value.setHex(showMusic ? 0x0ea5e9 : 0x000000);
    musicNotes.forEach(function (n) {
      n.mesh.visible = showMusic;
      if (showMusic) {
        const cycle = (elapsed * 0.9 + n.phase) % 1.0;
        n.mesh.position.set(
          n.side * (0.28 + Math.sin(cycle * 5.0 + n.phase) * 0.08),
          1.82 + cycle * 0.55,
          0.08
        );
        n.mesh.material.opacity = Math.sin(cycle * Math.PI);
        n.mesh.lookAt(camera.position);
      }
    });

    blinkTimer += dt;
    const blinkCycle = blinkTimer % 3.6;
    const shouldBlink = (blinkCycle > 3.44 && blinkCycle < 3.58);
    const lookX = currentAction === 'PHONE' ? 0 : Math.round(pointerNdc.x);
    const lookY = currentAction === 'PHONE' ? 1 : Math.round(-pointerNdc.y);

    if (shouldBlink !== isBlinking || lookX !== lastLookX || lookY !== lastLookY || expr !== lastExpr) {
      isBlinking = shouldBlink;
      lastLookX = lookX;
      lastLookY = lookY;
      lastExpr = expr;
      faceCtrl.drawFace(isBlinking, lookX, lookY, expr);
    }

    updateCamera();

    renderer.setRenderTarget(ps1RT);
    renderer.clear();
    renderer.render(scene, camera);

    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(screenScene, screenCam);
  }

  window.addEventListener('resize', function () {
    width = window.innerWidth;
    height = window.innerHeight;

    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);

    ps1RT.dispose();
    ps1Width = Math.max(180, Math.round(ps1Height * (width / Math.max(height, 1))));
    ps1RT = new THREE.WebGLRenderTarget(ps1Width, ps1Height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat
    });
    screenMat.map = ps1RT.texture;
    screenMat.needsUpdate = true;
  });

  animate();
});
