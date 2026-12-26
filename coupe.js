import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function create(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 50);
  const env = new RoomEnvironment();
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.03).texture;
  pm.dispose();
  env.dispose();
  const car = new T.Group();
  scene.add(car);
  const mat = (color, metalness = 0.6, roughness = 0.26) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
    });
  const paint = new T.MeshPhysicalMaterial({
    color: 0xcc1122,
    metalness: 0.58,
    roughness: 0.22,
    clearcoat: 1,
    side: T.DoubleSide,
  });
  const black = mat(0x101014),
    rubber = mat(0x111116, 0, 0.65),
    rim = mat(0xa3a4ac, 0.87),
    glass = mat(0x09101c, 0.45, 0.105);
  const led = new T.MeshBasicMaterial({ color: 0xffffff }),
    red = new T.MeshBasicMaterial({ color: 0xff0926 });
  function add(g, m, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(g, m);
    obj.position.set(x, y, z);
    car.add(obj);
    return obj;
  }
  const box = (m, x, y, z, w, h, d) =>
    add(new T.BoxGeometry(w, h, d), m, x, y, z);
  function beam(m, a, b, r) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const mid = start.clone().lerp(end, 0.5);
    const obj = add(
      new T.CylinderGeometry(r, r, start.distanceTo(end), 8),
      m,
      ...mid,
    );
    obj.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.sub(start).normalize(),
    );
  }
  // Loft the body from transverse sections. The nose faces positive X.
  function loft(rows, m) {
    const vertices = [],
      indices = [];
    rows.forEach(([x, low, high, w, roof], i) => {
      const ring = [
        [-w * 0.94, low],
        [-w, low + 0.09],
        [-w, high - 0.09],
        [-roof, high - 0.015],
        [0, high],
        [roof, high - 0.015],
        [w, high - 0.09],
        [w, low + 0.09],
        [w * 0.94, low],
      ];
      for (const [z, y] of ring) vertices.push(x, y, z);
      for (let j = 0; i && j < 9; j++) {
        const a = i * 9 + j,
          b = i * 9 + ((j + 1) % 9);
        indices.push(a - 9, b - 9, a, a, b - 9, b);
      }
    });
    const k = (rows.length - 1) * 9;
    for (let j = 1; j < 8; j++) indices.push(0, j + 1, j, k, k + j, k + j + 1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g.toNonIndexed(), m).geometry.computeVertexNormals();
  }
  loft(
    [
      [-2.27, 0.25, 0.85, 0.84, 0.77],
      [-2.1, 0.18, 0.96, 0.94, 0.8],
      [-1.43, 0.17, 0.98, 0.95, 0.81],
      [-0.7, 0.17, 0.9, 0.88, 0.79],
      [0.7, 0.17, 0.88, 0.89, 0.78],
      [1.45, 0.17, 0.92, 0.94, 0.76],
      [2.12, 0.18, 0.74, 0.9, 0.8],
      [2.32, 0.23, 0.61, 0.8, 0.73],
    ],
    paint,
  );
  loft(
    [
      [-1.78, 0.88, 0.98, 0.78, 0.72],
      [-0.76, 0.87, 1.39, 0.79, 0.62],
      [-0.32, 0.86, 1.425, 0.79, 0.62],
      [0.2, 0.85, 1.38, 0.8, 0.625],
      [1.06, 0.84, 0.927, 0.78, 0.71],
    ],
    glass,
  );
  loft(
    [
      [-0.84, 1.32, 1.4, 0.65, 0.59],
      [-0.36, 1.365, 1.45, 0.65, 0.61],
      [0.22, 1.32, 1.4, 0.65, 0.6],
    ],
    paint,
  );
  box(black, 2.32, 0.365, 0, 0.04, 0.25, 1.54);
  box(black, 2.22, 0.204, 0, 0.3, 0.056, 1.72);
  box(black, -2.28, 0.68, 0, 0.045, 0.18, 1.61);
  box(red, -2.31, 0.7, 0, 0.02, 0.04, 1.55);
  box(black, -2.28, 0.32, 0, 0.08, 0.14, 1.64);
  box(paint, -2.12, 1.085, 0, 0.24, 0.045, 1.85);
  for (const s of [-1, 1]) {
    box(black, -2.09, 0.995, 0.57 * s, 0.1, 0.16, 0.035);
    beam(paint, [0.21, 1.37, 0.63 * s], [1.07, 0.89, 0.79 * s], 0.036);
    beam(paint, [-0.78, 1.36, 0.64 * s], [-1.68, 0.95, 0.81 * s], 0.075);
    beam(black, [-0.65, 1.37, 0.66 * s], [-0.73, 0.9, 0.8 * s], 0.038);
    beam(black, [0.75, 0.89, 0.79 * s], [0.59, 0.97, 1 * s], 0.035);
    box(paint, 0.59, 1, 1 * s, 0.16, 0.085, 0.18);
    box(black, -0.54, 0.739, 0.895 * s, 0.21, 0.032, 0.024);
    box(black, 0, 0.176, 0.9 * s, 2.17, 0.082, 0.1);
    box(black, 2.327, 0.55, 0.478 * s, 0.046, 0.11, 0.58);
    for (let j = 0; j < 2; j++)
      box(led, 2.354, 0.528 + j * 0.05, 0.478 * s, 0.012, 0.018, 0.53);
    box(paint, 2.35, 0.36, 0.49 * s, 0.035, 0.25, 0.055).rotation.x = s * 0.28;
    for (let j = 0; j < 4; j++)
      box(
        black,
        1.45 + j * 0.075,
        0.921 - j * 0.02,
        0.57 * s,
        0.038,
        0.015,
        0.22,
      );
    for (const x of [-1.45, 1.45]) {
      const wheel = (m, r, d, z) => {
        const o = add(new T.CylinderGeometry(r, r, d, 48), m, x, 0.415, z * s);
        o.rotation.x = Math.PI / 2;
      };
      wheel(black, 0.455, 0.08, 0.928);
      wheel(rubber, 0.414, 0.25, 0.872);
      wheel(black, 0.327, 0.02, 1);
      wheel(rim, 0.256, 0.015, 1.012);
      box(paint, x - 0.18, 0.42, 1.025 * s, 0.08, 0.24, 0.033);
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5;
        box(
          rim,
          x + 0.171 * Math.cos(a),
          0.415 + 0.171 * Math.sin(a),
          1.051 * s,
          0.29,
          0.034,
          0.025,
        ).rotation.z = a + 0.14 * s;
      }
      add(new T.TorusGeometry(0.305, 0.016, 8, 56), rim, x, 0.415, 1.05 * s);
      wheel(black, 0.077, 0.03, 1.06);
      wheel(rim, 0.04, 0.02, 1.08);
    }
  }
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 256;
  const ctx = shadow.getContext("2d"),
    gr = ctx.createRadialGradient(128, 128, 25, 128, 128, 128);
  gr.addColorStop(0, "black");
  gr.addColorStop(0.6, "#000c");
  gr.addColorStop(1, "transparent");
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 256, 256);
  add(
    new T.PlaneGeometry(7, 3.8),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadow),
      transparent: true,
      depthWrite: false,
    }),
  ).rotation.x = -Math.PI / 2;
  const light = new T.DirectionalLight(0xff3344, 4);
  light.position.set(-2, 3, -4);
  scene.add(light);
  const key = new T.DirectionalLight(0xfff4ee, 2);
  key.position.set(3, 6, 2);
  scene.add(key);
  const ring = add(
    new T.RingGeometry(2.84, 2.853, 128),
    new T.MeshBasicMaterial({
      color: 0xf34356,
      transparent: true,
      opacity: 0.48,
    }),
    0,
    -0.02,
  );
  ring.rotation.x = -Math.PI / 2;
  let target = 0,
    frame = 0,
    first = true;
  function draw() {
    car.rotation.y += (target - car.rotation.y) * 0.14;
    renderer.render(scene, camera);
    frame =
      Math.abs(target - car.rotation.y) > 0.001
        ? requestAnimationFrame(draw)
        : 0;
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function set(p, angle, tint, instant) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const small = w <= 800;
    const dpr = Math.min(devicePixelRatio, 1.6);
    if (
      canvas.width !== Math.floor(w * dpr) ||
      canvas.height !== Math.floor(h * dpr)
    ) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    }
    target = angle - 0.78 + 2.95 * p;
    if (first || instant) car.rotation.y = target;
    first = false;
    paint.color.set(tint);
    const dist =
      Math.max(small ? 14 : 6.6, (small ? 11 : 17) / (w / h)) *
      (1 - 0.085 * Math.sin((p * Math.PI) / 2));
    const elevation = 0.18 + 0.24 * Math.sin((p * Math.PI) / 2);
    camera.position.set(
      0,
      0.68 + dist * Math.sin(elevation),
      dist * Math.cos(elevation),
    );
    camera.lookAt(0, 0.68, 0);
    camera.setViewOffset(
      w,
      h,
      small ? 0 : -w * 0.183,
      small ? h * 0.232 : 0,
      w,
      h,
    );
    if (!frame) frame = requestAnimationFrame(draw);
  }
  return { set, stop };
}
