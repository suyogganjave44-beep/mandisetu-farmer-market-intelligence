(function initMandiSetu3DHero() {
  const container = document.getElementById('hero-3d-canvas');
  if (!container) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loadThree(callback) {
    if (window.THREE) return callback(window.THREE);
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.async = true;
    script.onload = () => callback(window.THREE);
    document.head.appendChild(script);
  }

  loadThree((THREE) => {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0.4, 9.2);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const worldGroup = new THREE.Group();
    worldGroup.position.x = window.innerWidth > 920 ? 2.5 : 0;
    scene.add(worldGroup);

    // 1. Geodesic Agri-Network Globe
    const sphereGeo = new THREE.IcosahedronGeometry(2.55, 2);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      wireframe: true,
      transparent: true,
      opacity: 0.25
    });
    worldGroup.add(new THREE.Mesh(sphereGeo, wireMat));

    const coreGeo = new THREE.SphereGeometry(2.38, 32, 32);
    const coreMat = new THREE.MeshPhongMaterial({
      color: 0x064e3b,
      emissive: 0x042416,
      transparent: true,
      opacity: 0.62,
      shininess: 70
    });
    worldGroup.add(new THREE.Mesh(coreGeo, coreMat));

    // 2. Orbital Data Rings
    const ringGeo = new THREE.TorusGeometry(3.25, 0.015, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.32 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.6;
    ring.rotation.y = 0.25;
    worldGroup.add(ring);

    // 3. Mandi Nodes & Trade Arcs
    const nodePositions = [];
    const posAttr = sphereGeo.attributes.position;
    const nodeGeo = new THREE.SphereGeometry(0.065, 12, 12);

    for (let i = 0; i < posAttr.count; i += 4) {
      const v = new THREE.Vector3().fromBufferAttribute(posAttr, i);
      nodePositions.push(v);
      const isGold = i % 8 === 0;
      const dot = new THREE.Mesh(
        nodeGeo,
        new THREE.MeshBasicMaterial({ color: isGold ? 0xfbbf24 : 0x4ade80 })
      );
      dot.position.copy(v);
      worldGroup.add(dot);
    }

    const arcMat = new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.38 });
    for (let i = 0; i < Math.min(18, nodePositions.length - 1); i++) {
      const start = nodePositions[i];
      const end = nodePositions[(i + 5) % nodePositions.length];
      const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(3.2);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
      worldGroup.add(new THREE.Line(arcGeo, arcMat));
    }

    // 4. Floating Golden Harvest Particles
    const particleCount = 130;
    const pGeo = new THREE.BufferGeometry();
    const pCoords = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      pCoords[i] = (Math.random() - 0.5) * 14;
      pCoords[i + 1] = (Math.random() - 0.5) * 9;
      pCoords[i + 2] = (Math.random() - 0.5) * 8;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pCoords, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xfde047, size: 0.055, transparent: true, opacity: 0.65 })
    );
    scene.add(particles);

    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    const point = new THREE.PointLight(0x4ade80, 1.6, 20);
    point.position.set(5, 5, 5);
    scene.add(ambient, point);

    let targetX = 0;
    let targetY = 0;
    window.addEventListener('pointermove', (e) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 0.55;
      targetY = (e.clientY / window.innerHeight - 0.5) * 0.35;
    }, { passive: true });

    let isVisible = true;
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    }, { threshold: 0.05 });
    observer.observe(container);

    function animate() {
      requestAnimationFrame(animate);
      if (!isVisible) return;

      if (!prefersReducedMotion) {
        worldGroup.rotation.y += 0.0024;
        ring.rotation.z += 0.0018;
        particles.rotation.y -= 0.0007;
      }

      worldGroup.rotation.x += (targetY - worldGroup.rotation.x) * 0.05;
      camera.position.x += (targetX - camera.position.x) * 0.05;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      worldGroup.position.x = window.innerWidth > 920 ? 2.5 : 0;
    });
  });
})();
