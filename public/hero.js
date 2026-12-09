(function initCinema3DExplodedShowcase() {
  const stage = document.getElementById('scroll-3d-stage');
  const canvas = document.getElementById('cinema-3d-canvas');
  const hudFill = document.getElementById('hud-fill');
  const hudPercent = document.getElementById('hud-percent');
  const beats = Array.from(document.querySelectorAll('.story-beat'));

  if (!stage || !canvas) return;

  function loadThree(callback) {
    if (window.THREE) return callback(window.THREE);
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.async = true;
    script.onload = () => callback(window.THREE);
    document.head.appendChild(script);
  }

  loadThree((THREE) => {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x040907, 0.045);

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0.35, 9.5);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    // Studio Lighting (High-contrast rim + warm gold key + emerald fill)
    const ambient = new THREE.AmbientLight(0xd1fae5, 0.55);
    const keyLight = new THREE.PointLight(0xfbbf24, 2.8, 30);
    keyLight.position.set(6, 6, 7);

    const rimLight = new THREE.PointLight(0x22c55e, 3.2, 30);
    rimLight.position.set(-7, 4, -5);

    const bottomFill = new THREE.PointLight(0x10b981, 1.4, 20);
    bottomFill.position.set(0, -5, 4);

    scene.add(ambient, keyLight, rimLight, bottomFill);

    // Master 3D Assembly Group (Explodes apart on scroll!)
    const assembly = new THREE.Group();
    scene.add(assembly);

    // 1. Central Golden Harvest Core (Glowing Seed / Value Nucleus)
    const coreGeo = new THREE.OctahedronGeometry(1.15, 2);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.18
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    assembly.add(coreMesh);

    // 2. Inner Emerald Data Gyroscope Rings
    const innerRingGeo = new THREE.TorusGeometry(1.75, 0.045, 20, 100);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x065f46,
      emissiveIntensity: 0.5,
      metalness: 0.7,
      roughness: 0.25
    });
    const gyro1 = new THREE.Mesh(innerRingGeo, ringMat);
    const gyro2 = new THREE.Mesh(innerRingGeo, ringMat);
    gyro2.rotation.x = Math.PI / 2;
    assembly.add(gyro1, gyro2);

    // 3. Explodable Outer Armor Petals (6 Protective Husk Shells that separate outward)
    const petals = [];
    const petalGeo = new THREE.CylinderGeometry(1.55, 1.85, 2.5, 6, 1, true, 0, Math.PI / 3.3);
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x022c22,
      metalness: 0.78,
      roughness: 0.22,
      side: THREE.DoubleSide
    });

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.y = angle;
      const dir = new THREE.Vector3(Math.sin(angle + 0.45), (i % 2 === 0 ? 0.35 : -0.35), Math.cos(angle + 0.45)).normalize();
      petal.userData = {
        basePos: new THREE.Vector3(0, 0, 0),
        explodeDir: dir,
        rotOffset: (i % 2 === 0 ? 1 : -1) * 0.65
      };
      assembly.add(petal);
      petals.push(petal);
    }

    // 4. Orbiting Mandi Market Satellites (8 Golden & Emerald Nodes)
    const satellites = [];
    const satGeo = new THREE.IcosahedronGeometry(0.22, 1);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const isGold = i % 2 === 0;
      const satMat = new THREE.MeshStandardMaterial({
        color: isGold ? 0xfbbf24 : 0x4ade80,
        emissive: isGold ? 0x92400e : 0x065f46,
        metalness: 0.8,
        roughness: 0.2
      });
      const sat = new THREE.Mesh(satGeo, satMat);
      const baseRadius = 2.45;
      sat.position.set(Math.cos(angle) * baseRadius, Math.sin(angle * 2) * 0.6, Math.sin(angle) * baseRadius);
      sat.userData = {
        angle,
        baseRadius,
        yBase: Math.sin(angle * 2) * 0.6
      };
      assembly.add(sat);
      satellites.push(sat);
    }

    // 5. Architectural Studio Floor Grid
    const gridHelper = new THREE.GridHelper(28, 36, 0x22c55e, 0x0b261b);
    gridHelper.position.y = -3.1;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.28;
    scene.add(gridHelper);

    // 6. Floating Golden Grain Dust Particles
    const pCount = 160;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount * 3; i += 3) {
      pPos[i] = (Math.random() - 0.5) * 16;
      pPos[i + 1] = (Math.random() - 0.5) * 10;
      pPos[i + 2] = (Math.random() - 0.5) * 12;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xfde047, size: 0.06, transparent: true, opacity: 0.7 })
    );
    scene.add(particles);

    // Scroll Progress & Smooth Lerp State
    let targetProgress = 0;
    let currentProgress = 0;
    let pointerX = 0;
    let pointerY = 0;

    function updateScrollTarget() {
      const rect = stage.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      if (scrollable <= 0) return;
      const scrolled = Math.min(Math.max(-rect.top, 0), scrollable);
      targetProgress = scrolled / scrollable;
    }

    window.addEventListener('scroll', updateScrollTarget, { passive: true });
    window.addEventListener('pointermove', (e) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.6;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.4;
    }, { passive: true });

    updateScrollTarget();

    function updateStoryBeats(p) {
      if (hudFill) hudFill.style.width = `${(p * 100).toFixed(1)}%`;
      if (hudPercent) hudPercent.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;

      let activeIdx = 0;
      if (p >= 0.76) activeIdx = 3;
      else if (p >= 0.50) activeIdx = 2;
      else if (p >= 0.22) activeIdx = 1;

      beats.forEach((el, idx) => {
        el.classList.toggle('active', idx === activeIdx);
      });
    }

    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Smoothly interpolate scroll progress for buttery exploded-view scrubbing
      currentProgress += (targetProgress - currentProgress) * 0.08;
      updateStoryBeats(currentProgress);

      // Bell-curve explosion factor: 0 at start -> 1 at middle (exploded!) -> 0.15 at end
      const explodeFactor = Math.sin(currentProgress * Math.PI);

      // Rotate entire assembly with scroll + gentle idle motion
      assembly.rotation.y = currentProgress * Math.PI * 2.2 + elapsed * 0.22 + pointerX * 0.5;
      assembly.rotation.x = Math.sin(currentProgress * Math.PI) * 0.35 + pointerY * 0.35;

      // Shift assembly slightly left/right opposite to active text cards on desktop
      if (window.innerWidth > 820) {
        const sideShift = Math.cos(currentProgress * Math.PI * 2) * 1.65;
        assembly.position.x += (sideShift - assembly.position.x) * 0.06;
      } else {
        assembly.position.x = 0;
        assembly.position.y = 0.85;
      }

      // Pulse core
      const coreScale = 1 + explodeFactor * 0.32 + Math.sin(elapsed * 2.5) * 0.04;
      coreMesh.scale.setScalar(coreScale);
      coreMesh.rotation.y -= 0.015;

      // Expand gyroscope rings
      gyro1.scale.setScalar(1 + explodeFactor * 0.55);
      gyro2.scale.setScalar(1 + explodeFactor * 0.72);
      gyro1.rotation.z = elapsed * 0.6 + currentProgress * 3;
      gyro2.rotation.y = elapsed * 0.5 - currentProgress * 3;

      // Explode outer husk petals outward in 3D space!
      petals.forEach((petal) => {
        const dist = explodeFactor * 2.15;
        petal.position.copy(petal.userData.explodeDir).multiplyScalar(dist);
        petal.rotation.z = explodeFactor * petal.userData.rotOffset;
      });

      // Expand orbiting market satellites outward
      satellites.forEach((sat, idx) => {
        const r = sat.userData.baseRadius + explodeFactor * 1.9;
        const a = sat.userData.angle + elapsed * 0.35 + currentProgress * 1.5;
        sat.position.set(
          Math.cos(a) * r,
          sat.userData.yBase * (1 + explodeFactor * 1.6) + Math.sin(elapsed * 2 + idx) * 0.12,
          Math.sin(a) * r
        );
        sat.rotation.x += 0.02;
        sat.rotation.y += 0.02;
      });

      // Camera subtle zoom-in during explosion
      camera.position.z = 9.5 - explodeFactor * 1.4;
      particles.rotation.y = elapsed * 0.04;

      renderer.render(scene, camera);
    }

    animate();

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  });
})();
