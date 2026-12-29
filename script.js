// ===== Part 1: scroll effects =====
document.documentElement.classList.add('js');

const bar = document.querySelector('.progress');

function updateBar() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  bar.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
}
window.addEventListener('scroll', updateBar, { passive: true });
updateBar();

// Show each block when it enters the screen
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.scroll-in').forEach((el) => observer.observe(el));

// ===== Part 2: the WebGL hero =====
function startScene() {
  const box = document.getElementById('scene');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Scene = the world, camera = your eye, renderer = draws it
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 6, 12);
  camera.lookAt(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  box.appendChild(renderer.domElement);

  const world = new THREE.Group();
  scene.add(world);

  // A block with outlined edges
  function block(w, h, d, color, x, y, z) {
    const geometry = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
    mesh.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: 0x8FA3BF })
    ));
    mesh.position.set(x, y, z);
    world.add(mesh);
    return mesh;
  }

  const grid = new THREE.GridHelper(10, 10, 0x3A4C66, 0x2A3B55);
  grid.position.y = -2.6;
  world.add(grid);

  const balancer = block(1.8, 0.5, 1.2, 0xB93C0A, 0, 2.2, 0);
  const publicNets = [-1.8, 1.8].map((x) => block(2.4, 0.3, 1.6, 0x1B2C45, x, 0, 1.1));
  const privateNets = [-1.8, 1.8].map((x) => block(2.4, 0.3, 1.6, 0x233755, x, -1.6, 1.8));

  // Lines and moving dots: balancer to each public subnet
  const links = publicNets.map((net) => {
    const line = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xF4753F })
    );
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xF4753F })
    );
    world.add(line, dot);
    return { net, line, dot };
  });

  // Names: HTML labels that follow the 3D blocks
  box.style.position = 'relative';
  const labels = [
    [balancer, 'Load balancer'],
    [publicNets[0], 'Public subnet 1'],
    [publicNets[1], 'Public subnet 2'],
    [privateNets[0], 'Private subnet 1'],
    [privateNets[1], 'Private subnet 2']
  ].map(([mesh, name]) => {
    const tag = document.createElement('span');
    tag.textContent = name;
    tag.style.cssText = 'position:absolute;transform:translate(-50%,-50%);white-space:nowrap;' +
      'font-size:13px;font-weight:600;pointer-events:none;text-shadow:0 1px 3px #0E1A2B;' +
      // white on the orange block, light orange on the dark blocks
      'color:' + (mesh === balancer ? '#FFFFFF' : '#FF9A70');
    box.appendChild(tag);
    return { mesh, tag };
  });

  // Draw the 3D scene, then move each name onto its block
  const point = new THREE.Vector3();
  function render() {
    renderer.render(scene, camera);
    labels.forEach(({ mesh, tag }) => {
      mesh.getWorldPosition(point);
      if (mesh === balancer) point.y += 0.9; // name sits above the block
      point.project(camera);
      tag.style.left = (point.x + 1) / 2 * box.clientWidth + 'px';
      tag.style.top = (1 - point.y) / 2 * box.clientHeight + 'px';
    });
  }

  // Keep the drawing the same size as its box
  function resize() {
    renderer.setSize(box.clientWidth, box.clientHeight);
    camera.aspect = box.clientWidth / box.clientHeight;
    // Move back on narrow boxes so nothing is cut off
    camera.position.set(0, 6, 12).multiplyScalar(Math.max(1, 1.15 / camera.aspect));
    camera.updateProjectionMatrix();
    if (calm) render();
  }
  window.addEventListener('resize', resize);
  resize();

  // Micro-interaction: the model follows your mouse
  let mouseX = 0;
  box.addEventListener('pointermove', (e) => {
    mouseX = (e.clientX - box.getBoundingClientRect().left) / box.clientWidth - 0.5;
  });
  box.addEventListener('pointerleave', () => { mouseX = 0; });

  function draw(time) {
    // Scroll-linked motion: 0 at the top, 1 after 500px
    const s = calm ? 0 : Math.min(window.scrollY / 500, 1);
    world.rotation.y += (mouseX * 0.12 + s * 0.2 - world.rotation.y) * 0.05;
    balancer.position.y = 2.2 + s * 0.8;
    privateNets.forEach((net) => { net.position.y = -1.6 - s * 0.8; });
    grid.position.y = -2.6 - s * 0.8;

    links.forEach((link, i) => {
      link.line.geometry.setFromPoints([balancer.position, link.net.position]);
      const t = calm ? 0.5 : (time / 1800 + i * 0.5) % 1;
      link.dot.position.lerpVectors(balancer.position, link.net.position, t);
    });

    render();
    if (!calm) requestAnimationFrame(draw);
  }
  draw(0);
}

// Run the 3D part only if Three.js loaded and the browser supports it
try {
  startScene();
} catch (error) {
  console.warn('3D scene not available:', error);
  document.getElementById('scene').textContent = '';
}