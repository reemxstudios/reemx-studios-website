import { market, inventory } from "./market.js";
import {
  buildCity,
  moveTraffic,
  garage,
  road,
  radar,
  wrap,
  block,
} from "./city.js";
import { cockpit } from "./cockpit.js";
import * as T from "three";
const $ = (id) => document.getElementById(id);
const clamp = T.MathUtils.clamp;
// Bicycle model in metres. Limit lateral acceleration and ease steering back to center.
const axleSpacing = 2.99;
export function step(s, keys, dt, cars = []) {
  const gas = keys.has("up"),
    reverse = keys.has("down"),
    stop = keys.has("brake");
  const speed = Math.abs(s.v),
    pedal = Number(gas) - Number(reverse);
  const desired = Number(keys.has("left")) - Number(keys.has("right"));
  // A tap changes lanes. Holding the control progressively engages turn assist.
  s.held = desired ? (s.direction === desired ? s.held : 0) + dt : 0;
  s.direction = desired;
  const assist = clamp((s.held - 0.085) / 0.16, 0, 1);
  const maxSteer = Math.min(
    0.56,
    Math.atan((axleSpacing * 15.2) / (speed * speed + 18)),
  );
  s.steer = T.MathUtils.damp(s.steer, desired * maxSteer, desired ? 9 : 15, dt);
  if (Math.abs(s.steer) < 0.0001) s.steer = 0;
  const braking = stop || (gas && reverse) || pedal * s.v < 0;
  const drag = 0.48 + 0.0045 * speed * speed;
  const drive = gas ? 6.6 / (1 + 0.017 * speed) : 4;
  let a = braking ? -13 : pedal ? drive - drag : -drag;
  if (assist)
    a = Math.min(a, clamp((10 - speed) * 4, -16, 4) + (1 - assist) * 18);
  const sign = Math.sign(s.v) || pedal;
  const ahead = (d) =>
    road(s.x + sign * Math.cos(s.yaw) * d, s.z - sign * Math.sin(s.yaw) * d);
  // Reduce the approach speed before a junction so a steering input at
  // the crosswalk has enough road left for a full 90 degree turn.
  const alongX = Math.abs(Math.cos(s.yaw)) > Math.SQRT1_2;
  const approach =
    -wrap(alongX ? s.x : s.z, block) *
    Math.sign(alongX ? Math.cos(s.yaw) : -Math.sin(s.yaw));
  const limit = Math.sqrt(14 ** 2 + 19 * Math.max(0, approach - 14));
  const entering = approach > -5 && s.v > limit;
  if (entering) a = Math.min(a, -10);
  const guard = speed > 6 && !ahead(2.1 + (speed * speed) / 29);
  if (guard) a = Math.min(a, -15);
  s.v = sign * clamp(speed + a * dt, 0, sign < 0 ? 7 : 29);
  const distance = s.v * dt;
  const curvature = Math.tan(s.steer) / axleSpacing;
  const beta = Math.atan(1.49 * curvature);
  const yawRate = clamp(
    s.v * curvature * Math.cos(beta),
    -16 / (speed + 0.1),
    16 / (speed + 0.1),
  );
  s.rate = T.MathUtils.damp(s.rate || 0, yawRate, 18, dt);
  if (Math.abs(s.v) < 0.05) s.rate = 0;
  let yaw = s.yaw + s.rate * dt;
  const heading = (yaw + s.yaw) / 2 + beta;
  let x = s.x + Math.cos(heading) * distance,
    z = s.z - Math.sin(heading) * distance;
  const clear = (x, z, yaw) => {
    const a = Math.cos(yaw) * 1.24,
      b = Math.sin(yaw) * 1.24;
    return road(x + a, z - b) && road(x - a, z + b) && road(x, z);
  };
  s.hit = Math.max(0, s.hit - dt);
  s.assist = entering || guard || (assist > 0.3 && speed > 10);
  if (!clear(x, z, yaw)) {
    // Keep tangential motion on a glancing impact.
    const slideX = clear(x, s.z, yaw),
      slideZ = clear(s.x, z, yaw);
    if (slideX && Math.abs(Math.cos(heading)) > 0.44) z = s.z;
    else if (slideZ && Math.abs(Math.sin(heading)) > 0.44) x = s.x;
    else {
      x = s.x;
      z = s.z;
      yaw = s.yaw;
      s.v = s.rate = 0;
      s.hit = 1;
    }
    s.v *= Math.exp(-dt * 4);
  }
  for (const other of cars) {
    const dx = wrap(x - other.x),
      dz = wrap(z - other.z);
    if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
    const angle = other.yaw ?? (other.axis ? Math.PI / 2 : 0);
    const u = dx * Math.cos(angle) - dz * Math.sin(angle),
      v = dx * Math.sin(angle) + dz * Math.cos(angle);
    const ca = Math.abs(Math.cos(yaw - angle)),
      sa = Math.abs(Math.sin(yaw - angle));
    if (Math.abs(u) > 2.2 + 2.3 * ca + sa || Math.abs(v) > 1 + 2.3 * sa + ca)
      continue;
    if (
      Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) > 2.3 + 2.2 * ca + sa ||
      Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) > 1 + 2.2 * sa + ca
    )
      continue;
    if (
      dx * dx + dz * dz >=
      wrap(s.x - other.x) ** 2 + wrap(s.z - other.z) ** 2
    )
      continue;
    x = s.x;
    z = s.z;
    yaw = s.yaw;
    s.v = s.rate = 0;
    s.hit = 1;
    break;
  }
  Object.assign(s, {
    x,
    z,
    yaw,
    spin: s.spin + distance / 0.41,
    braking: a < -2 || braking,
  });
}
export function buildDrive({ renderer, scene, car, lamps }) {
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 5.3, 390);
  world.environment = scene.environment;
  world.background = new T.Color(0xffc8ad);
  world.fog = new T.FogExp2(0xffc4aa, 0.011);
  const sky = new T.Mesh(
    new T.SphereGeometry(300, 40, 24),
    new T.ShaderMaterial({
      uniforms: { day: { value: 1 }, phase: { value: 0 } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float day;uniform float phase;varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=mix(vec3(1.,.51,.3),vec3(.09,.18,.42),smoothstep(.0,.42,v.y));float sun=pow(max(0.,dot(v,normalize(vec3(1.,.13,-.23)))),1500.);vec3 noon=mix(vec3(.73,.85,1.),vec3(.045,.23,.6),smoothstep(.0,.75,v.y));
 c=mix(c,noon,smoothstep(.55,1.,day));float disc=pow(max(0.,dot(v,normalize(vec3(cos(phase),sin(phase),-.35)))),2000.);
 vec3 night=mix(vec3(.04,.035,.1),vec3(.004,.006,.022),max(0.,v.y));
 gl_FragColor=vec4(mix(night,c,day)+disc*vec3(3.,2.,1.),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  world.add(sky);
  const sun = new T.DirectionalLight(0xffdbc6, 2.6);
  sun.position.set(60, 45, -30);
  const fill = new T.HemisphereLight(0xffefff, 0x705c69, 1.25);
  const headlight = new T.SpotLight(0xfff1d7, 0, 43, 0.52, 0.58, 1.35);
  world.add(sun, fill, headlight, headlight.target);
  const dusk = new T.Color(0xef9c70),
    noon = new T.Color(0xc7e1fd),
    night = new T.Color(0x10162f);
  let hour = 15;
  $("timeOfDay").onclick = () => {
    hour = hour >= 6 && hour < 18 ? 22 : 10;
    dirty = true;
  };
  const city = buildCity(world);
  let clock = 0;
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
  const collection = inventory(car);
  const shop = market(collection.select, clear);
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
    if (shop.paused) return;
    if (e.type === "keydown" && !e.repeat) {
      if (e.code === "KeyC") switchView();
      if (/^Digit[123]$/.test(e.code)) switchView(Number(e.code.at(-1)) - 1);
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
  function reset(street = false) {
    keys.clear();
    s = {
      x: street ? 18 : -42,
      z: street ? 3.1 : 42,
      yaw: 0,
      v: 0,
      spin: 0,
      steer: 0,
      hit: 0,
    };
    if (street) {
      for (let x = 18; x < 65; x += 6)
        if (
          city.fleet.every(
            (t) => Math.hypot(wrap(t.x - x), wrap(t.z - 3.1)) > 7,
          )
        ) {
          s.x = x;
          break;
        }
    }
    center();
  }
  $("resetRide").onclick = () => reset();
  $("toCity").onclick = () => reset(true);
  const cabin = cockpit(renderer, world);
  const ride = $("ride");
  let orbit = 0,
    pitch = 0.34,
    zoom = 7.6,
    follow = 0,
    lag = 0,
    drag = null,
    dirty = true;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function center() {
    orbit = 0;
    pitch = 0.34;
    zoom = 7.6;
    follow = s.yaw;
    lag = 0;
    drag = null;

    dirty = true;
  }
  function switchView(next = (view + 1) % 3) {
    view = next;
    $("viewRide").textContent = ["Cockpit", "Hood", "Orbit"][view];
    ride.dataset.view = ["chase", "cockpit", "hood"][view];
    center();
  }
  $("viewRide").onclick = () => switchView();
  $("angleRide").onclick = () => {
    if (view) switchView(0);
    orbit = (((Math.round(orbit / (Math.PI / 2)) + 1) % 4) * Math.PI) / 2;
    dirty = true;
  };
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
    if (shop.paused) {
      last = now;
      frame = requestAnimationFrame(tick);
      return;
    }
    let dt = Math.min(0.2, elapsed);
    last = now;
    if (elapsed > 0.06 && ++slow >= 4 && quality > 0.5) {
      quality = Math.max(0.5, quality - 0.25);
      slow = 0;
      renderer.setPixelRatio(quality);
    }

    while (dt > 0) {
      const stepTime = Math.min(dt, 1 / 90);
      clock += stepTime;
      moveTraffic(city.fleet, s, clock, stepTime);
      step(s, keys, stepTime, city.fleet);
      dt -= stepTime;
    }
    hour = (hour + Math.min(elapsed, 1) / 10) % 24;
    const phase = ((hour - 6) * Math.PI) / 12;
    const day = T.MathUtils.smoothstep(Math.sin(phase), -0.22, 0.38);
    sky.material.uniforms.day.value = day;
    sky.material.uniforms.phase.value = phase;
    sun.position.set(
      60 * Math.cos(phase),
      Math.max(3, 60 * Math.sin(phase)),
      -21,
    );
    sun.intensity = day * 2.45;
    fill.intensity = 0.36 + 1.05 * day;
    world.fog.color
      .copy(dusk)
      .lerp(noon, day ** 3)
      .lerp(night, 1 - day);
    headlight.intensity = (1 - day) * 125;
    headlight.position.set(
      s.x + 2.3 * Math.cos(s.yaw),
      0.78,
      s.z - 2.3 * Math.sin(s.yaw),
    );
    headlight.target.position.set(
      s.x + 15 * Math.cos(s.yaw),
      0,
      s.z - 15 * Math.sin(s.yaw),
    );
    $("timeOfDay").textContent =
      (day > 0.5 ? "☀ " : "☾ ") +
      String(Math.floor(hour)).padStart(2, "0") +
      ":" +
      String(Math.floor((hour % 1) * 60)).padStart(2, "0");
    shop.tick(s);
    collection.animate(s);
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
      cam.near = 0.12;
      // Only clip the foreground when a building obstructs the orbit.
      for (let t = 0.1; t < 0.88; t += 0.08) {
        const px = T.MathUtils.lerp(cam.position.x, s.x, t);
        const pz = T.MathUtils.lerp(cam.position.z, s.z, t);
        if (!road(px, pz))
          cam.near = Math.min(distance - 2.6, distance * t + 0.5);
      }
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

    const inBay = garage(s.x, s.z) && Math.abs(wrap(s.x + 42)) < 27;
    const eastWest = Math.abs(wrap(s.z, block)) < Math.abs(wrap(s.x, block));
    const street = eastWest
      ? ["Harbor", "Union", "Palm", "Market", "Sunset", "Cedar", "King"][
          ((Math.round(s.z / block) % 7) + 7) % 7
        ] + " St"
      : (((Math.round(s.x / block) % 7) + 7) % 7) + 1 + " Avenue";
    $("sector").textContent = inBay ? "ReemX Showroom" : street;
    $("best").textContent = s.hit
      ? "Blocked · Change direction"
      : s.assist
        ? "Turn assist · Slowing"
        : inBay
          ? "Exit, then turn left or right"
          : garage(s.x, s.z)
            ? "Turn onto the avenue"
            : "Free drive";
    for (const b of buttons)
      b.classList.toggle("pressed", keys.has(b.dataset.pedal));
    const stamp = [
      Math.floor(clock * (s.v ? 24 : 12)),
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
      city.draw(s, clock, day);
      radar($("map"), s, city.fleet);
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
    shop.choose();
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
    shop.close();
    collection.select(-1);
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
