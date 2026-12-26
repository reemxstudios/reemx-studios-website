import { buildDrive } from "./driving.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Reflector } from "three/addons/objects/Reflector.js";

// Production exports take priority over the credited sample.
const files = import.meta.glob("./models/car.glb", {
  query: "?url",
  import: "default",
  eager: true,
});
const source = files["./models/car.glb"] || "./models/concept.glb";
export async function create(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.05, 100);
  scene.background = new T.Color(0x090b13);
  scene.fog = new T.FogExp2(0x161626, 0.018);
  const car = new T.Group();
  scene.add(car);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const asset = await loader.loadAsync(source, (e) => {
    if (e.total)
      document.querySelector("#progress").textContent =
        "Loading car · " + Math.round((e.loaded / e.total) * 100) + "%";
  });
  const model = asset.scene,
    paints = [],
    lamps = new Map();
  model.traverse((o) => {
    if (o.isLight || o.isCamera) o.visible = false;
    if (!o.isMesh) return;
    const m = o.material;
    if (/^Paint(?: |$)|^BodyPaint/i.test(m.name)) paints.push(m);
    if (files["./models/car.glb"]) return;
    if (m.name === "Glass") {
      m.transmission = 0;
      m.transparent = true;
      m.opacity = 0.63;
      m.color.set(0x152033);
      m.metalness = 0.4;
      m.roughness = 0.12;
    }
    if (m.name === "License" || o.name === "InteriorSteeringEmblem")
      o.visible = false;
    if (m.name === "Headlight" || m.name === "Brakelight") {
      lamps.set(m, m.name === "Headlight");
      m.emissiveIntensity = 0;
    }
  });
  // Remove the sample's 30-degree display pose before measuring tire contact.
  if (!files["./models/car.glb"]) {
    model.updateMatrixWorld(true);
    for (const name of ["WheelFrontL", "WheelFrontR"]) {
      const wheel = model.getObjectByName(name);
      if (!wheel) continue;
      const up = new T.Vector3(0, 1, 0).applyQuaternion(
        wheel.parent.getWorldQuaternion(new T.Quaternion()).invert(),
      );
      wheel.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(up, Math.PI / 6),
      );
    }
  }
  const bounds = new T.Box3().setFromObject(model, true),
    size = bounds.getSize(new T.Vector3());
  if (!Number.isFinite(size.length()) || !size.length())
    throw Error("Empty model");
  const center = bounds.getCenter(new T.Vector3());
  model.position.sub(new T.Vector3(center.x, bounds.min.y, center.z));
  const mount = new T.Group();
  mount.add(model);
  mount.scale.setScalar(4.65 / Math.max(size.x, size.z));
  if (size.z > size.x) mount.rotation.y = Math.PI / 2;
  car.add(mount);

  function mesh(parent, geometry, material, x, y, z) {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  const block = (parent, m, x, y, z, w, h, d) =>
    mesh(parent, new T.BoxGeometry(w, h, d), m, x, y, z);
  const flat = (color) => new T.MeshBasicMaterial({ color });
  const metal = (color) =>
    new T.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.38 });
  const dark = metal(0x181c25),
    steel = metal(0x434751),
    panel = metal(0x303342);
  const accent = flat(0xff153f),
    cool = flat(0xdcefff);
  // Long softboxes form real specular highlights on the clear coat.
  const rig = new T.Scene();
  rig.background = new T.Color(0x30303d);
  for (const s of [-1, 1]) {
    block(rig, flat(new T.Color(7, 8, 10)), s * 2, 4, 0, 1.6, 0.05, 10);
    block(rig, flat(new T.Color(4, 4, 4)), 0, 2, s * 6, 12, 0.65, 0.05);
    block(rig, flat(new T.Color(2, 2, 2)), s * 6, 1, 0, 0.1, 1, 7);
  }
  block(rig, flat(0x858995), 0, -3, 0, 25, 0.05, 25);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(rig, 0.025).texture;
  pm.dispose();
  rig.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  const rim = new T.DirectionalLight(0xff2351, 3);
  rim.position.set(-3, 2, -4);
  scene.add(rim);
  const key = new T.DirectionalLight(0xc3e6ff, 2.1);
  key.position.set(4, 6, 3);
  scene.add(key);
  const wash = new T.PointLight(0xff1237, 21, 12);
  wash.position.set(1, 1.6, -3.3);
  scene.add(wash);
  // Workshop bays, ribbed shutters and overhead light tracks.
  block(scene, dark, 0, 3, -6, 60, 12, 0.2);
  for (let i = -2; i <= 2; i++) {
    const x = i * 5;
    block(scene, panel, x, 2, -5.8, 4.6, 4, 0.1);
    for (let j = 0; j < 16; j++)
      block(scene, steel, x, j * 0.24, -5.72, 4.5, 0.022, 0.05);
    block(scene, dark, x + 2.5, 3, -5.4, 0.46, 8, 0.8);
    block(scene, accent, x + 2.5, 1.95, -4.99, 0.055, 3.8, 0.04);
    block(scene, cool, x, 4.12, -5.57, 3.6, 0.055, 0.1);
    block(scene, dark, x, 4.6, 0, 0.36, 0.22, 17);
    block(scene, cool, x, 4.48, 0, 0.19, 0.04, 17);
  }
  block(scene, accent, 0, 0.16, -4.94, 50, 0.048, 0.05);
  const floor = new Reflector(new T.PlaneGeometry(70, 70), {
    color: 0x3e3f47,
    textureWidth: canvas.clientWidth < 800 ? 512 : 896,
    textureHeight: canvas.clientWidth < 800 ? 512 : 512,
    clipBias: 0,
  });
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.003;
  // A symmetric overscan frustum keeps the off-center product shot inside
  // the mirror texture even when the main camera uses a view offset.
  const reflect = floor.onBeforeRender;
  const mirrorView = new T.PerspectiveCamera();
  floor.onBeforeRender = function (r, scene, cam) {
    mirrorView.copy(cam);
    mirrorView.clearViewOffset();
    mirrorView.fov =
      2 *
      T.MathUtils.radToDeg(
        Math.atan(Math.tan((cam.fov * Math.PI) / 360) * 1.14),
      );
    mirrorView.updateProjectionMatrix();
    reflect.call(this, r, scene, mirrorView);
  };
  scene.add(floor);
  const polish = mesh(
    scene,
    new T.PlaneGeometry(70, 70),
    new T.MeshBasicMaterial({
      color: 0x21232c,
      transparent: true,
      opacity: 0.57,
      depthWrite: false,
    }),
    0,
    -0.0025,
    0,
  );
  polish.rotation.x = -Math.PI / 2;
  polish.renderOrder = -2;
  const grid = new T.GridHelper(48, 32, 0x404043, 0x404043);
  grid.material.transparent = true;
  grid.material.opacity = 0.32;
  grid.position.y = -0.002;
  scene.add(grid);
  const circle = mesh(
    scene,
    new T.RingGeometry(2.79, 2.805, 180),
    accent,
    0,
    -0.0015,
    0,
  );
  circle.rotation.x = -Math.PI / 2;
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 128;
  const ctx = shadow.getContext("2d"),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "black");
  g.addColorStop(0.63, "#000e");
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  mesh(
    car,
    new T.PlaneGeometry(6.7, 3.4),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadow),
      transparent: true,
      depthWrite: false,
    }),
    0,
    -0.001,
    0,
  ).rotation.x = -Math.PI / 2;
  function lighting(day) {
    accent.color.set(day ? 0xafffff : 0xff153f);
    rim.color.set(day ? 0xe0faff : 0xff2351);
    wash.color.set(day ? 0x71deff : 0xff1237);
    key.intensity = day ? 3.5 : 2;
    scene.environmentIntensity = day ? 1.5 : 1;
    renderer.toneMappingExposure = day ? 1.35 : 1;
  }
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
    const dpr = Math.min(devicePixelRatio, 1.4);
    if (
      canvas.width !== Math.floor(w * dpr) ||
      canvas.height !== Math.floor(h * dpr)
    ) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    }
    target = angle - 0.88 + 2.55 * p;
    if (first || instant) car.rotation.y = target;
    first = false;
    for (const m of paints) m.color.set(tint);
    const dist =
      Math.max(small ? 14 : 6.6, (small ? 11 : 17.5) / (w / h)) *
      (1 - 0.085 * Math.sin((p * Math.PI) / 2));
    const elevation = 0.16 + 0.16 * Math.sin((p * Math.PI) / 2);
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
  function engine(on) {
    for (const [mat, front] of lamps) {
      mat.emissive.set(front ? 0xbbeaff : 0xff0011);
      mat.emissiveIntensity = on ? (front ? 6 : 3) : 0;
    }
  }
  let drive;
  return {
    set,
    stop,
    lighting,
    engine,
    drive(audio) {
      stop();
      drive ??= buildDrive({ renderer, scene, car, lamps });
      drive.start(audio);
    },
    park() {
      drive.end();
      first = true;
    },
  };
}
