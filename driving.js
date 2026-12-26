import { cockpit } from "./cockpit.js";
import * as T from "three";
const $ = (id) => document.getElementById(id);
const clamp = T.MathUtils.clamp;
// Two 120 m straights joined by 34 m radius hairpins.
const radiusAt = (x, z) => Math.hypot(x - clamp(x, -60, 60), z + 34);
// Bicycle model in metres. Limit lateral acceleration and ease steering back to center.
const axleSpacing = 2.99;
export function step(s, keys, dt) {
  const gas = keys.has("up"),
    reverse = keys.has("down"),
    stop = keys.has("brake");
  const speed = Math.abs(s.v),
    pedal = Number(gas) - Number(reverse);
  const desired = Number(keys.has("left")) - Number(keys.has("right"));
  const maxSteer = Math.atan((axleSpacing * 10.6) / (speed * speed + 45));
  const command = desired * maxSteer;
  const rate =
    desired === 0 ? 8 : Math.sign(command) !== Math.sign(s.steer) ? 7 : 4.6;
  s.steer = T.MathUtils.damp(s.steer, command, rate, dt);
  if (Math.abs(s.steer) < 0.0001) s.steer = 0;
  const braking = stop || (gas && reverse) || pedal * s.v < 0;
  const drag = 0.52 + 0.0038 * speed * speed;
  const drive = gas ? 7.1 / (1 + 0.016 * speed) : 4.3;
  if (braking || !pedal) {
    s.v = Math.sign(s.v) * Math.max(0, speed - dt * (braking ? 10.8 : drag));
  } else s.v = clamp(s.v + pedal * dt * (drive - drag), -7, 34);
  const distance = s.v * dt;
  const curvature = Math.tan(s.steer) / axleSpacing;
  const beta = Math.atan(1.49 * curvature);
  const yawRate = clamp(
    s.v * curvature * Math.cos(beta),
    -11 / (speed + 0.1),
    11 / (speed + 0.1),
  );
  s.rate = T.MathUtils.damp(s.rate || 0, yawRate, 12, dt);
  if (Math.abs(s.v) < 0.05) s.rate = 0;
  const yaw = s.yaw + s.rate * dt;
  const heading = (yaw + s.yaw) / 2 + beta;
  const x = s.x + Math.cos(heading) * distance,
    z = s.z - Math.sin(heading) * distance;
  // Check both ends of the car so the nose cannot turn through barriers.
  function clear(offset) {
    const px = x + offset * Math.cos(yaw),
      pz = z - offset * Math.sin(yaw);
    return (
      (px >= -48.7 && px <= -11.3 && Math.abs(pz) < 14.3) ||
      Math.abs(radiusAt(px, pz) - 34) < 6.8
    );
  }
  if (!clear(-1.19) || !clear(0) || !clear(1.19)) {
    s.v = s.rate = 0;
    s.hit = 1;
    s.braking = true;
    if (s.gate) s.time += dt;
    return;
  }
  s.hit = Math.max(0, s.hit - dt);
  if (s.x < 0 && x >= 0 && Math.abs(z) < 8) {
    if (s.gate === 4) {
      s.last = s.time;
      s.best = Math.min(s.best, s.time);
      s.laps++;
    }
    s.gate = 1;
    s.time = 0;
  }
  if (s.gate === 1 && x > 60 && s.z >= -34 && z < -34) s.gate = 2;
  if (s.gate === 2 && z < -60 && s.x >= 0 && x < 0) s.gate = 3;
  if (s.gate === 3 && x < -60 && s.z <= -34 && z > -34) s.gate = 4;
  if (s.gate) s.time += dt;
  Object.assign(s, { x, z, yaw, spin: s.spin + distance / 0.41, braking });
}
export function buildDrive({ renderer, scene, car, lamps }) {
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 5.3, 390);
  world.environment = scene.environment;
  world.background = new T.Color(0xffc8ad);
  world.fog = new T.FogExp2(0xffc4aa, 0.007);
  const sky = new T.Mesh(
    new T.SphereGeometry(300, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=mix(vec3(1.,.51,.3),vec3(.09,.18,.42),smoothstep(.0,.42,v.y));float sun=pow(max(0.,dot(v,normalize(vec3(1.,.13,-.23)))),1500.);gl_FragColor=vec4(c+sun*vec3(4.,2.,.5),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  world.add(sky);
  const sun = new T.DirectionalLight(0xffdbc6, 2.6);
  sun.position.set(60, 45, -30);
  world.add(sun, new T.HemisphereLight(0xffefff, 0x705c69, 1.25));
  // Batch static geometry to keep draw calls low.
  const batches = new Map(),
    dummy = new T.Object3D();
  function box(color, x, y, z, w, h, d, yaw = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color).push(dummy.matrix.clone());
  }
  const red = 0xff1636,
    white = 0xfff9ee,
    grey = 0x313540;
  box(0x656456, 0, -0.22, -34, 600, 0.2, 600);
  for (let i = 0; i < 130; i++) {
    const a = i * 2.4,
      h = 9 + ((i * 37) % 45),
      r = 133 + (i % 7) * 9;
    const x = r * Math.cos(a),
      z = r * Math.sin(a) - 34;
    box(0x3e4356, x, h / 2, z, 12, h, 13);
    for (let j = 4; j < h; j += 6) box(0xd3a183, x, j, z, 12.1, 0.42, 13.1);
  }
  function strip(r, w, y, color) {
    const points = [];
    for (let i = 0; i <= 96; i++) {
      const a = (Math.PI * i) / 48;
      for (const rad of [r - w / 2, r + w / 2])
        points.push(
          (i <= 48 ? 60 : -60) + rad * Math.sin(a),
          y,
          -34 + rad * Math.cos(a),
        );
    }
    points.push(...points.slice(0, 6));
    const g = new T.BufferGeometry(),
      indices = [];
    for (let i = 0; i < points.length / 3 - 2; i += 2)
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setIndex(indices);
    world.add(
      new T.Mesh(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide })),
    );
  }
  strip(34, 17, -0.035, 0x292c35);
  for (const r of [26.6, 41.4]) strip(r, 0.18, -0.023, white);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 48; i++) {
      const a = ((i + 0.5) * Math.PI) / 48;
      for (const r of [25.7, 42.3])
        box(
          i % 4 < 2 ? red : white,
          side * (60 + r * Math.sin(a)),
          0.28,
          -34 + side * r * Math.cos(a),
          r * 0.067,
          0.65,
          0.4,
          a,
        );
      if (i % 4 === 0)
        box(
          white,
          side * (60 + 34 * Math.sin(a)),
          -0.012,
          -34 + side * 34 * Math.cos(a),
          3,
          0.012,
          0.14,
          a,
        );
    }
  }
  for (let x = -59; x < 60; x += 2) {
    for (const z of [0, -68]) {
      if ((x + 59) % 8 === 0) box(white, x, -0.012, z, 3, 0.012, 0.14);
      if (z === 0 && x > -50 && x < -10) continue;
      for (const s of [-1, 1])
        box(
          x % 4 === 1 || x % 4 === -3 ? red : white,
          x,
          0.28,
          z + s * 8.3,
          2,
          0.65,
          0.4,
        );
    }
  }
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 2; j++)
      box(
        (i + j) % 2 ? white : 0x101010,
        j * 0.8,
        -0.005,
        i * 0.8 - 7.6,
        0.8,
        0.01,
        0.8,
      );
  // Open-ended showroom, with the same red uprights and strip lighting.
  box(grey, -30, -0.084, 0, 40, 0.14, 32);
  box(0x20212a, -30, 7, 0, 40, 0.24, 32);
  for (const s of [-1, 1]) {
    box(0x151720, -30, 3.5, s * 16, 40, 7, 0.25);
    for (let x = -49; x < -10; x += 5) {
      box(0x404450, x, 3.5, s * 15.7, 0.5, 7, 0.6);
      box(red, x, 3.5, s * 15.36, 0.12, 6, 0.08);
      box(white, x, 6.83, s * 7, 0.2, 0.08, 12);
    }
    for (const x of [-50, -10]) box(grey, x, 3.5, s * 12, 0.24, 7, 8);
    for (let i = 0; i < 5; i++)
      box(white, -46 + i * 8, 0.001, s * 11.6, 0.08, 0.01, 7);
  }
  for (let i = 0; i < 4; i++) {
    const x = [0, 94, 0, -94][i],
      z = [0, -34, -68, -34][i],
      a = (i * Math.PI) / 2;
    for (const s of [-1, 1])
      box(
        0x12131a,
        x + Math.sin(a) * s * 8,
        3,
        z + Math.cos(a) * s * 8,
        0.45,
        6,
        0.45,
        a,
      );
    box(0x131521, x, 6, z, 0.7, 1.65, 17, a);
    box(red, x, 5.15, z, 0.7, 0.1, 17, a);
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 100;
    const pen = c.getContext("2d");
    pen.fillStyle = "white";
    pen.font = "bold 74px sans-serif";
    pen.textAlign = "center";
    pen.fillText(
      i ? "‹‹   SECTOR 0" + (i + 1) + "   ‹‹" : "REEMX    /    START",
      512,
      76,
    );
    const sign = new T.Mesh(
      new T.PlaneGeometry(13, 1.25),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(c),
        transparent: true,
      }),
    );
    sign.position.set(x - 0.38 * Math.cos(a), 6, z + 0.38 * Math.sin(a));
    sign.rotation.y = a - Math.PI / 2;
    world.add(sign);
  }
  const cube = new T.BoxGeometry();
  for (const [color, list] of batches) {
    const mat =
      color === white || color === red
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({ color, roughness: 0.83 });
    const mesh = new T.InstancedMesh(cube, mat, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    world.add(mesh);
  }
  // Lightweight driving materials keep the full clear-coat shaders for inspection.
  const drivingMaterials = new Map();
  car.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
    const m = o.material;
    if (!drivingMaterials.has(m))
      drivingMaterials.set(
        m,
        new T.MeshPhongMaterial({
          map: m.map,
          color: m.color,
          transparent: m.transparent,
          opacity: m.opacity,
          side: m.side,
          shininess: 55,
          specular: new T.Color(0.28, 0.28, 0.3),
          emissiveMap: m.emissiveMap,
          emissive: m.emissive,
        }),
      );
  });
  const originals = new Map();
  const wheels = [];
  car.updateMatrixWorld(true);
  car.traverse((o) => {
    if (!/^Wheel(Front|Rear)[LR]$/.test(o.name)) return;
    const base = o.quaternion.clone();
    const inv = o.parent
      .getWorldQuaternion(new T.Quaternion())
      .invert()
      .multiply(car.quaternion);
    wheels.push({
      o,
      base,
      aligned: base.clone(),
      up: new T.Vector3(0, 1, 0).applyQuaternion(inv),
      axle: new T.Vector3(0, 0, 1).applyQuaternion(inv),
      front: o.name.includes("Front"),
      side: o.name.endsWith("L") ? -1 : 1,
    });
  });
  // The concept mesh is posed with a 30° steering lock. Align each front
  // axle to its rear counterpart in car space before applying road steer.
  for (const wheel of wheels) {
    if (!wheel.front) continue;
    const axis = new T.Vector3(1, 0, 0).applyQuaternion(wheel.base);
    const angle = Math.atan2(
      new T.Vector3().crossVectors(axis, wheel.axle).dot(wheel.up),
      axis.dot(wheel.axle),
    );
    if (Math.abs(Math.abs(angle) - Math.PI / 6) < 0.01)
      wheel.aligned.premultiply(
        new T.Quaternion().setFromAxisAngle(wheel.up, angle),
      );
  }
  const keys = new Set(),
    buttons = document.querySelectorAll("[data-pedal]");
  let s,
    frame,
    last,
    motor,
    view = 0,
    previous,
    quality = 1,
    slow = 0;
  const map = {
    KeyW: "up",
    ArrowUp: "up",
    KeyS: "down",
    ArrowDown: "down",
    ArrowLeft: "left",
    KeyA: "left",
    KeyD: "right",
    ArrowRight: "right",
    Space: "brake",
  };
  function key(e) {
    if (e.type === "keydown" && !e.repeat) {
      if (e.code === "KeyC") switchView();
      if (e.code === "KeyR") center();
    }
    if (!map[e.code]) return;
    e.preventDefault();
    if (e.type === "keydown") keys.add(map[e.code]);
    else keys.delete(map[e.code]);
  }
  for (const b of buttons) {
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      keys.add(b.dataset.pedal);
    };
    b.onlostpointercapture =
      b.onpointercancel =
      b.onpointerup =
        () => keys.delete(b.dataset.pedal);
  }
  function reset(track = false) {
    keys.clear();
    s = {
      x: track ? -5 : -33,
      z: 0,
      yaw: 0,
      v: 0,
      spin: 0,
      steer: 0,
      hit: 0,
      time: 0,
      gate: 0,
      laps: 0,
      best: s?.best ?? Infinity,
    };
    center();
  }
  $("resetRide").onclick = () => reset();
  $("toTrack").onclick = () => reset(true);
  const cabin = cockpit(renderer, world);
  const ride = $("ride");
  let orbit = 0,
    pitch = 0.34,
    zoom = 7.6,
    follow = 0,
    lag = 0,
    drag = null,
    release = 0,
    dirty = true;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function center() {
    orbit = 0;
    pitch = 0.34;
    zoom = 7.6;
    follow = s.yaw;
    lag = 0;
    drag = null;
    release = 0;
    dirty = true;
  }
  function switchView() {
    view = (view + 1) % 3;
    $("viewRide").textContent = ["Cockpit", "Hood", "Chase"][view];
    ride.dataset.view = ["chase", "cockpit", "hood"][view];
    center();
  }
  $("viewRide").onclick = switchView;
  ride.onpointerdown = (e) => {
    if (view || drag || e.target.closest("button") || e.button !== 0) return;
    ride.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  ride.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    orbit += (e.clientX - drag.x) * 0.009;
    pitch = clamp(pitch + (e.clientY - drag.y) * 0.005, 0.09, 1.18);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  ride.onlostpointercapture = (e) => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    release = performance.now() + 1200;
    orbit = Math.atan2(Math.sin(orbit), Math.cos(orbit));
  };
  ride.onwheel = (e) => {
    if (view) return;
    e.preventDefault();
    zoom = clamp(zoom + e.deltaY * 0.005, 5.3, 12);
  };
  ride.ondblclick = (e) => {
    if (!e.target.closest("button")) center();
  };
  const spin = new T.Quaternion();
  function tick(now) {
    const elapsed = Math.max(0, (now - last) / 1000);
    let dt = Math.min(0.2, elapsed);
    last = now;
    if (elapsed > 0.06 && s.v && ++slow >= 3 && quality > 0.5) {
      quality = Math.max(0.5, quality - 0.25);
      slow = 0;
      renderer.setPixelRatio(quality);
    }
    if (s.gate) s.time += elapsed - dt;
    while (dt > 0) {
      const stepTime = Math.min(dt, 1 / 90);
      step(s, keys, stepTime);
      dt -= stepTime;
    }
    car.position.set(s.x, 0, s.z);
    car.rotation.order = "YXZ";
    car.rotation.y = s.yaw;
    const lean = motion.matches
      ? 0
      : clamp(s.rate * s.v * 0.0023, -0.026, 0.026);
    const dive = motion.matches
      ? 0
      : s.braking
        ? -0.013 * Math.sign(s.v)
        : keys.has("up")
          ? 0.006
          : 0;
    car.rotation.x = T.MathUtils.damp(
      car.rotation.x,
      lean,
      7,
      Math.min(0.2, elapsed),
    );
    car.rotation.z = T.MathUtils.damp(
      car.rotation.z,
      dive,
      7,
      Math.min(0.2, elapsed),
    );
    for (const w of wheels)
      w.o.quaternion
        .setFromAxisAngle(
          w.up,
          w.front
            ? Math.atan2(
                axleSpacing * Math.tan(s.steer),
                axleSpacing + w.side * 1.04 * Math.tan(s.steer),
              )
            : 0,
        )
        .multiply(spin.setFromAxisAngle(w.axle, -s.spin))
        .multiply(w.aligned);
    for (const [m, front] of lamps)
      if (!front)
        drivingMaterials.get(m).emissiveIntensity = s.braking ? 12 : 2;
    const dx = Math.cos(s.yaw),
      dz = -Math.sin(s.yaw);
    const w = renderer.domElement.clientWidth,
      h = renderer.domElement.clientHeight;
    const aspect = w / h;
    if (
      renderer.domElement.width !== Math.floor(w * quality) ||
      renderer.domElement.height !== Math.floor(h * quality)
    ) {
      renderer.setSize(w, h, false);
    }
    const delta = Math.min(elapsed, 0.2);
    // Let the chassis turn into the corner before the camera catches up.
    follow = T.MathUtils.damp(follow, s.yaw, motion.matches ? 18 : 6.2, delta);
    lag = T.MathUtils.damp(lag, Math.abs(s.v) / 34, 3, delta);
    if (!drag && now > release && Math.abs(s.v) > 1) {
      orbit = T.MathUtils.damp(orbit, 0, 3.2, delta);
      pitch = T.MathUtils.damp(pitch, 0.34, 3.2, delta);
    }
    cam.aspect = aspect;
    cam.fov =
      view === 1
        ? aspect < 0.8
          ? 82
          : 66
        : view === 2
          ? 68
          : (aspect < 0.8 ? 75 : 57) + lag * 5;
    if (view === 0) {
      const a = follow + orbit,
        distance = zoom + lag * 0.85 + (aspect < 0.8 ? 0.9 : 0);
      const back = distance * Math.cos(pitch);
      cam.position.set(
        s.x - back * Math.cos(a),
        0.75 + distance * Math.sin(pitch),
        s.z + back * Math.sin(a),
      );
      const lead = (1.45 + lag) * Math.max(0, Math.cos(orbit));
      cam.lookAt(s.x + dx * lead, 0.74, s.z + dz * lead);
      cam.near = Math.max(0.2, distance - 2.9);
    } else {
      cam.near = 0.045;
      const offset = view === 1 ? 0.18 : 1.32;
      cam.position.set(
        s.x + dx * offset,
        view === 1 ? 1.17 : 1.29,
        s.z + dz * offset,
      );
      const look = s.yaw + (view === 1 ? s.rate * 0.055 : 0);
      cam.lookAt(
        s.x + 10 * Math.cos(look),
        view === 1 ? 0.32 : 0.65,
        s.z - 10 * Math.sin(look),
      );
    }
    cam.updateProjectionMatrix();
    car.visible = view !== 1;
    sky.position.copy(cam.position);
    motor?.speed(Math.abs(s.v), keys.has("up") || keys.has("down"));
    $("mph").textContent =
      (s.v < 0 ? "R " : "") + Math.round(Math.abs(s.v) * 3.6);
    $("sector").textContent = s.hit
      ? "Barrier · Change direction"
      : s.gate
        ? "Lap " +
          (s.laps + 1) +
          "  /  " +
          s.gate +
          " of 4  ·  " +
          s.time.toFixed(1) +
          "s"
        : s.x < -10
          ? "Showroom  ·  Drive straight to exit"
          : "Cross the start line";
    $("best").textContent = s.last
      ? "Last " + s.last.toFixed(2) + "s   /   Best " + s.best.toFixed(2) + "s"
      : "Follow the circuit left";
    for (const b of buttons)
      b.classList.toggle("pressed", keys.has(b.dataset.pedal));
    const stamp = [
      s.x,
      s.z,
      car.rotation.x.toFixed(4),
      car.rotation.z.toFixed(4),
      s.steer.toFixed(3),
      orbit.toFixed(4),
      pitch.toFixed(4),
      zoom,
      follow.toFixed(4),
      lag.toFixed(3),
      s.v.toFixed(2),
      s.yaw,
      s.braking,
      view,
      w,
      h,
      quality,
    ].join("/");
    if (dirty || stamp !== previous) {
      renderer.render(world, cam);
      if (view === 1) cabin(s, aspect, now, dirty || s.v === 0);
      dirty = false;
      previous = stamp;
    }
    frame = requestAnimationFrame(tick);
  }
  function clear() {
    keys.clear();
    s.v = s.rate = 0;
    drag = null;
  }
  function start(audio) {
    car.traverse((o) => {
      const alt = drivingMaterials.get(o.material);
      if (!alt) return;
      originals.set(o, o.material);
      alt.color.copy(o.material.color);
      alt.emissive.copy(o.material.emissive);
      alt.emissiveIntensity = o.material.emissiveIntensity;
      o.material = alt;
    });
    view = 0;
    ride.dataset.view = "chase";
    $("viewRide").textContent = "Cockpit";
    motor = audio;
    reset();
    previous = null;
    world.add(car);
    renderer.setPixelRatio(quality);
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    addEventListener("blur", clear);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function end() {
    cancelAnimationFrame(frame);
    removeEventListener("keydown", key);
    removeEventListener("keyup", key);
    removeEventListener("blur", clear);
    for (const [o, m] of originals) o.material = m;
    originals.clear();
    car.rotation.set(0, 0, 0, "XYZ");
    car.visible = true;
    scene.add(car);
    car.position.set(0, 0, 0);
    for (const w of wheels) w.o.quaternion.copy(w.base);
    motor?.speed(0, false);
  }
  return { start, end };
}
