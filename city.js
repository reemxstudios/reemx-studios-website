import * as T from "three";
export const block = 84,
  period = block * 7;
export const wrap = (x, size = period) => x - size * Math.round(x / size);
export function garage(x, z) {
  return Math.abs(wrap(x + 42)) < 42 && Math.abs(wrap(z - 42)) < 42;
}
export function road(x, z) {
  const dx = Math.abs(wrap(x, block)),
    dz = Math.abs(wrap(z, block));
  if (Math.min(dx, dz) < 11.1) return true;
  if (garage(x, z)) {
    const a = Math.abs(wrap(x + 42)),
      b = Math.abs(wrap(z - 42));
    if (b < 8.5 || (a < 25 && b < 17)) return true;
  }
  // Rounded curb at intersections.
  return Math.hypot(Math.max(0, 17 - dx), Math.max(0, 17 - dz)) > 5.9;
}
export function trafficFleet() {
  const cars = [];
  for (let axis = 0; axis < 2; axis++)
    for (let lane = -3; lane <= 3; lane++)
      for (const dir of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const along = wrap(i * 147 + lane * 37 + dir * 53 + axis * 28);
          const across = lane * block + dir * 3.1;
          cars.push({
            id: cars.length,
            passed: 0,
            turns: 0,
            kind: cars.length % 4,
            yaw: axis ? (dir * Math.PI) / 2 : dir === 1 ? 0 : Math.PI,
            axis,
            dir,
            lane,
            along,
            across,
            v: 8,
            cruise: 9 + ((cars.length * 7) % 6),
            x: axis ? across : along,
            z: axis ? along : across,
          });
        }
      }
  return cars;
}
export function green(time, axis) {
  return (time + axis * 9) % 18 < 6.6;
}
// A circular arc joins the incoming and outgoing lane tangents.
function beginTurn(t, side, crossing) {
  const yaw = t.yaw,
    radius = 12 - side * 3.1;
  const x = t.x + (crossing - 12) * Math.cos(yaw),
    z = t.z - (crossing - 12) * Math.sin(yaw);
  t.turn = {
    side,
    radius,
    yaw,
    angle: 0,
    cx: x + side * radius * Math.sin(yaw),
    cz: z + side * radius * Math.cos(yaw),
  };
}
export function moveTraffic(cars, s, time, dt) {
  for (const t of cars) {
    const { axis, dir, along } = t,
      d = axis ? -dir : dir;
    let gap = Infinity;
    const crossing = -wrap(along, block) * d;
    if (!t.turn && !green(time, axis) && crossing >= 14.99 && crossing < 42)
      gap = Math.max(0, crossing - 15);
    const fx = Math.cos(t.yaw),
      fz = -Math.sin(t.yaw);
    function avoid(o) {
      const dx = wrap(o.x - t.x),
        dz = wrap(o.z - t.z);
      const ahead = dx * fx + dz * fz,
        sideways = dz * fx - dx * fz;
      if (ahead > 0 && Math.abs(sideways) < (o === s ? 3.2 : 2.1))
        gap = Math.min(gap, Math.max(0, ahead - 5.35));
    }
    avoid(s);
    for (const other of cars) {
      if (
        other === t ||
        Math.abs(wrap(other.x - t.x)) > 24 ||
        Math.abs(wrap(other.z - t.z)) > 24
      )
        continue;
      if (
        (other.axis === axis && other.dir === dir) ||
        t.turn ||
        other.turn ||
        other.id < t.id
      )
        avoid(other);
    }
    const next = [0, 1, 0, -1, 1, 0][(t.id + t.passed) % 6];
    const target = Math.min(
      t.cruise,
      Math.sqrt(9 * gap),
      t.turn || (next && crossing > 0 && crossing < 22) ? 7 : Infinity,
    );
    t.v = T.MathUtils.clamp(target, t.v - 7 * dt, t.v + 2.5 * dt);
    let travel = Math.min(t.v * dt, gap);
    if (!t.turn && crossing > 12 && crossing - travel <= 12) {
      t.passed++;
      if (next) {
        beginTurn(t, next, crossing);
        travel -= crossing - 12;
      }
    }
    if (t.turn) {
      const a = t.turn;
      a.angle = Math.min(Math.PI / 2, a.angle + travel / a.radius);
      t.yaw = a.yaw - a.side * a.angle;
      t.x = wrap(a.cx - a.side * a.radius * Math.sin(t.yaw));
      t.z = wrap(a.cz - a.side * a.radius * Math.cos(t.yaw));
      if (a.angle === Math.PI / 2) {
        t.axis = 1 - axis;
        t.dir = Math.sign(t.axis ? Math.sin(t.yaw) : Math.cos(t.yaw));
        t.lane = Math.round((t.axis ? t.x : t.z) / block);
        t.across = wrap(t.lane * block + t.dir * 3.1);
        t.along = t.axis ? t.z : t.x;
        t.turn = null;
        t.turns++;
      }
    } else {
      t.along = wrap(along + d * travel);
      t.x = axis ? t.across : t.along;
      t.z = axis ? t.along : t.across;
    }
  }
}
export const dealers = [
  { x: -42, z: 42, name: "ReemX Motors", short: "RX", radius: 15 },
  { x: 42, z: 8, name: "Harbor Auto", short: "Harbor", radius: 11 },
  { x: 126, z: 8, name: "Eastside Cars", short: "East", radius: 11 },
];
function signs(world) {
  const sites = dealers.map((d, i) => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 120;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#161927";
    ctx.fillRect(0, 0, 768, 120);
    ctx.fillStyle = "#ffcf55";
    ctx.fillRect(0, 113, 768, 7);
    ctx.font = "bold 68px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(d.name.toUpperCase(), 384, 83);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(
      new T.PlaneGeometry(12, 1.875),
      new T.MeshBasicMaterial({ map }),
    );
    sign.rotation.y = i ? Math.PI : -Math.PI / 2;
    const ring = new T.Mesh(
      new T.RingGeometry(3.6, 3.76, 64),
      new T.MeshBasicMaterial({ color: 0xffc73c }),
    );
    ring.rotation.x = -Math.PI / 2;
    const beacon = new T.Mesh(new T.OctahedronGeometry(0.66), ring.material);
    world.add(sign, ring, beacon);
    return { sign, beacon, ring, d, i };
  });
  return (s, time) => {
    for (const { sign, beacon, ring, d, i } of sites) {
      const x = s.x + wrap(d.x - s.x),
        z = s.z + wrap(d.z - s.z);
      sign.position.set(x + (i ? 0 : 26), i ? 4.9 : 5.7, z + (i ? 7 : 0));
      ring.position.set(x, 0.018, z);
      beacon.position.set(x, i ? 2.9 + 0.19 * Math.sin(time * 2) : 4, z);
      beacon.rotation.y = time;
    }
  };
}
function walkers(world) {
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    2200,
  );
  mesh.frustumCulled = false;
  world.add(mesh);
  const dummy = new T.Object3D(),
    color = new T.Color();
  const people = [];
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      if (i === -1 && j === 0) continue;
      for (let n = 0; n < 8; n++)
        people.push({
          x: i * 84 + 42,
          z: j * 84 + 42,
          offset: (n * 29 + i * 17 + j * 31 + 500) % 224,
          speed: (n % 2 ? 1 : -1) * (1.05 + (n % 3) * 0.24),
          shirt: [0xf07a56, 0x5387d8, 0xd8aa57, 0xd8e6eb, 0x558762][n % 5],
          skin: [0xeab58b, 0x965640, 0xcb8964][n % 3],
        });
    }
  return (s, time) => {
    let k = 0;
    for (const p of people) {
      const dist = (p.offset + ((p.speed * time) % 224) + 224) % 224,
        side = Math.floor(dist / 56),
        u = (dist % 56) - 28;
      const dx = wrap(p.x - s.x + [u, 28, -u, -28][side]),
        dz = wrap(p.z - s.z + [-28, u, 28, -u][side]);
      if (dx * dx + dz * dz > 88 * 88) continue;
      const a = (-side * Math.PI) / 2 + (p.speed < 0 ? Math.PI : 0),
        swing = Math.sin(dist * 5) * 0.49;
      function piece(y, z, sx, sy, sz, tint, rot = 0) {
        dummy.position.set(
          s.x + dx + Math.sin(a) * z - (Math.cos(a) * Math.sin(rot) * sy) / 2,
          0.15 + y,
          s.z + dz + Math.cos(a) * z + (Math.sin(a) * Math.sin(rot) * sy) / 2,
        );
        dummy.rotation.set(0, a, rot, "YXZ");
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
        mesh.setColorAt(k++, color.set(tint));
      }
      piece(1.11, 0, 0.29, 0.63, 0.39, p.shirt);
      piece(1.59, 0, 0.245, 0.29, 0.24, p.skin);
      piece(1.73, 0, 0.26, 0.095, 0.265, 0x342423);
      for (const sign of [-1, 1]) {
        piece(0.41, sign * 0.108, 0.16, 0.8, 0.16, 0x21263c, swing * sign);
        piece(1.085, sign * 0.255, 0.13, 0.61, 0.13, p.shirt, -swing * sign);
      }
    }
    mesh.count = k;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
}

function facade(seed) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = ["#716a65", "#384353", "#9a9188", "#72504a"][seed];
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 10; j++) {
      const x = i * 64 + 5,
        y = j * 51 + 4;
      const w = seed === 1 ? 62 : 50;
      ctx.fillStyle = "#1d2129";
      ctx.fillRect(x - 2, y - 2, w + 4, 40);
      const grad = ctx.createLinearGradient(x, y, x, y + 36);
      const lit = (i * 13 + j * 31 + seed * 7) % 19 < 3;
      grad.addColorStop(0, lit ? "#ffe5ac" : "#688195");
      grad.addColorStop(1, lit ? "#ad7044" : "#1b293a");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, 35);
      ctx.fillStyle = "#26303e";
      ctx.fillRect(x + w * 0.5, y, 2, 35);
      ctx.fillStyle = "#b0ad9f";
      ctx.fillRect(x - 3, y + 37, w + 5, 2);
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffce8a,
    emissiveIntensity: 0,
  });
}
export function buildCity(world) {
  const people = walkers(world),
    lots = signs(world);
  const parts = new Map(),
    dummy = new T.Object3D(),
    cube = new T.BoxGeometry();
  const white = 0xfaf5e3,
    red = 0xfa2639,
    steel = 0x28313b;
  const light = [0, 1].map(() => new T.MeshBasicMaterial());
  const fronts = Array.from({ length: 4 }, (_, i) => facade(i));
  const crown = new T.DodecahedronGeometry(1);
  function box(color, x, y, z, w, h, d, yaw = 0) {
    if (!parts.has(color)) parts.set(color, []);
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    parts.get(color).push(dummy.matrix.clone());
  }
  const grain = document.createElement("canvas");
  grain.width = grain.height = 256;
  const brush = grain.getContext("2d");
  const data = brush.createImageData(256, 256);
  for (let i = 0; i < data.data.length; i += 4) {
    const n = 30 + Math.random() * 22;
    data.data.set([n, n + 2, n + 6, 255], i);
  }
  brush.putImageData(data, 0, 0);
  const surface = new T.CanvasTexture(grain);
  surface.colorSpace = T.SRGBColorSpace;
  surface.wrapS = surface.wrapT = T.RepeatWrapping;
  surface.repeat.set(85, 85);
  const asphalt = new T.Mesh(
    new T.PlaneGeometry(680, 680),
    new T.MeshLambertMaterial({ map: surface }),
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.y = -0.035;
  world.add(asphalt);
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const x = i * block,
        z = j * block,
        X = x + 42,
        Z = z + 42;
      // Road markings, pedestrian crossings and alternating traffic lights.
      for (const vertical of [0, 1]) {
        function mark(color, u, v, w, d, y = -0.009, h = 0.009) {
          box(
            color,
            x + (vertical ? v : u),
            y,
            z + (vertical ? u : v),
            vertical ? d : w,
            h,
            vertical ? w : d,
          );
        }
        for (const sign of [-1, 1]) {
          mark(0xffb243, 42, sign * 0.16, 55, 0.115);
          mark(white, 42, sign * 11.45, 54, 0.13);
          for (let q = 20; q < 70; q += 10)
            mark(white, q, sign * 5.95, 4, 0.14);
          for (let q = -10; q <= 10; q += 2)
            mark(white, 42 + sign * 28, q, 2.8, 0.81);
          const u = sign * 12.7,
            v = sign * 12.7 * (vertical ? -1 : 1);
          mark(steel, u, v, 0.18, 0.18, 2.85, 5.7);
          mark(steel, u, v * 0.72, 0.16, 7.4, 5.6, 0.15);
          mark(steel, u, v * 0.48, 0.46, 0.86, 4.96, 1.6);
          mark(light[vertical], u - sign * 0.29, v * 0.48, 0.15, 0.72, 5, 0.77);
        }
      }
      if (i === -1 && j === 0) {
        box(0x565963, X, -0.07, Z, 60, 0.11, 40);
        box(steel, X, 7, Z, 54, 0.35, 38);
        for (const sign of [-1, 1]) {
          box(0x20212a, X, 3.5, Z + sign * 19, 54, 7, 0.35);
          for (let k = -24; k <= 24; k += 8) {
            box(red, X + k, 3.5, Z + sign * 18.6, 0.13, 7, 0.16);
            box(white, X + k, 6.79, Z + sign * 9, 0.25, 0.06, 16);
            box(white, X + k, 0.004, Z + sign * 14, 0.12, 0.01, 7);
          }
          for (const end of [-1, 1])
            box(steel, X + end * 27, 3.5, Z + sign * 14.5, 0.4, 7, 9);
        }
        continue;
      }
      box(0x898680, X, 0.055, Z, 60, 0.18, 60);
      const park = (i * 3 + j * 7 + 17) % 9 === 0;
      if (park) box(0x548245, X, 0.18, Z, 52, 0.15, 52);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const n = Math.abs(131 * i + 59 * j + 17 * a + 41 * b);
          const px = X + a * 13,
            pz = Z + b * 13;
          if (!park) {
            const height = 10 + ((n * 17) % 47);
            box(steel, px, 2.3, pz, 24, 4.6, 24);
            box(fronts[n % 4], px, 4.6 + height / 2, pz, 24, height, 24);
            box(0x575a60, px, height + 4.8, pz, 24.4, 0.5, 24.4);
            box(steel, px, height + 6, pz, 8, 2, 10);
            const awning = [red, 0x147b85, 0xe5a74c, 0x514077][n % 4];
            box(awning, px, 3.6, pz + b * 12.6, 22, 0.45, 1.6);
            box(awning, px + a * 12.6, 3.6, pz, 1.6, 0.45, 22);
            box(0x997359, px, 1.8, pz + b * 12.04, 13, 2.8, 0.06);
            box(0x997359, px + a * 12.04, 1.8, pz, 0.06, 2.8, 13);
          }
          for (const offset of park ? [8, 18, 27.5] : [27.5]) {
            const tx = X + a * (offset === 27.5 ? 25.7 : offset),
              tz = Z + b * (park ? offset - 3 : 18);
            box(0x594336, tx, 2, tz, 0.38, 4, 0.38);
            box(0x32694c, tx, 4.9, tz, 2.45, 2.96, 2.35);
            box(0x497954, X + a * 18, 4.7, Z + b * 25.7, 2.2, 2.7, 2.2);
            box(0x594336, X + a * 18, 2, Z + b * 25.7, 0.38, 4, 0.38);
          }
        }
    }
  const batches = [];
  for (const [color, list] of parts) {
    const mat = color.isMaterial
      ? color
      : color === white || color === red
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshLambertMaterial({ color });
    const group = new T.InstancedMesh(
      [0x32694c, 0x497954].includes(color) ? crown : cube,
      mat,
      list.length,
    );
    group.frustumCulled = false;
    world.add(group);
    batches.push({ list, group });
  }
  // Traffic models share a small number of instanced meshes.
  const fleet = trafficFleet();
  const shapes = [];
  function part(mat, offset, size, count = 1) {
    const obj = new T.InstancedMesh(cube, mat, fleet.length * count);
    obj.frustumCulled = false;
    world.add(obj);
    shapes.push({ obj, offset, size, count });
    return obj;
  }
  const body = part(
    new T.MeshPhongMaterial({ shininess: 60 }),
    [0, 0.64, 0],
    [4.42, 0.76, 1.87],
  );
  fleet.forEach((t, k) =>
    body.setColorAt(
      k,
      new T.Color(
        [0x28709a, 0xc42b27, 0xe6b647, 0xdadddf, 0x485569, 0x252629][k % 6],
      ),
    ),
  );
  const shadows = new T.MeshBasicMaterial({
    color: 0x0c0c16,
    transparent: true,
    opacity: 0.55,
  });
  part(shadows, [0, 0.003, 0], [4.6, 0.009, 2.13]);
  const trim = new T.MeshPhongMaterial({ color: 0x192634 });
  part(trim, [-0.18, 1.24, 0], [2.56, 0.58, 1.65]);
  part(
    new T.MeshBasicMaterial({ color: white }),
    [2.22, 0.78, 0.62],
    [0.04, 0.18, 0.47],
    2,
  );
  part(
    new T.MeshBasicMaterial({ color: red }),
    [-2.22, 0.78, 0.62],
    [0.04, 0.18, 0.49],
    2,
  );
  const roof = part(
    new T.MeshPhongMaterial(),
    [-0.18, 1.56, 0],
    [2.55, 0.09, 1.69],
  );
  const pillar = part(trim, [0.15, 1.26, 0.84], [0.1, 0.6, 0.05], 2);
  const cargo = part(
    new T.MeshLambertMaterial({ color: 0xb4bec9 }),
    [-0.96, 1.6, 0],
    [2.45, 1.48, 1.91],
  );
  const wheels = part(
    new T.MeshLambertMaterial({ color: 0x131417 }),
    [1.4, 0.37, 0.92],
    [0.36, 0.21, 0.36],
    4,
  );
  wheels.geometry = new T.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2);
  let cell = "";
  function draw(s, time, day) {
    people(s, time);
    lots(s, time);
    for (const m of fronts) m.emissiveIntensity = 0.72 * (1 - day);
    asphalt.position.set(
      Math.round(s.x / 8) * 8,
      -0.035,
      Math.round(s.z / 8) * 8,
    );
    const key = Math.round(s.x / block) + "," + Math.round(s.z / block);
    if (cell !== key) {
      cell = key;
      for (const { list, group } of batches) {
        let k = 0;
        for (const m of list) {
          const a = m.elements,
            dx = wrap(a[12] - s.x),
            dz = wrap(a[14] - s.z);
          if (dx * dx + dz * dz > 215 * 215) continue;
          dummy.matrix.copy(m).setPosition(s.x + dx, a[13], s.z + dz);
          group.setMatrixAt(k++, dummy.matrix);
        }
        group.count = k;
        group.instanceMatrix.needsUpdate = true;
      }
    }
    light.forEach((m, i) => m.color.set(green(time, i) ? 0x41ff99 : 0xff1726));
    for (const { obj, offset, size, count } of shapes) {
      let k = 0;
      for (let idx = 0; idx < fleet.length; idx++) {
        const t = fleet[idx],
          dx = wrap(t.x - s.x),
          dz = wrap(t.z - s.z);
        if (dx * dx + dz * dz > 145 * 145) continue;
        for (let l = 0; l < count; l++) {
          // Sedan, high-roof SUV, short hatchback and delivery van.
          const kind = t.kind;
          if (obj === cargo && kind !== 3) continue;
          const length = [1, 1.04, 0.83, 1.07][kind];
          const tall = [0, 0.36, 0.14, 0.46][kind];
          let u = offset[0] * (l > 1 ? -1 : 1) * length,
            v = offset[2] * (l % 2 ? -1 : 1),
            y = offset[1];
          dummy.scale.set(size[0] * length, size[1], size[2]);
          if (obj.material === trim || obj === roof) {
            if (obj !== roof) {
              dummy.scale.y += tall;
              y += tall / 2;
            } else y += tall;
            if (kind === 3) {
              u = 1.03;
              dummy.scale.x = 1.28;
            } else if (kind === 1 || kind === 2) {
              u -= 0.32;
              dummy.scale.x += 0.64;
            }
          }
          if (obj === wheels) dummy.scale.x = 0.36;
          const co = Math.cos(t.yaw),
            si = Math.sin(t.yaw);
          dummy.position.set(
            s.x + dx + co * u + si * v,
            y,
            s.z + dz - si * u + co * v,
          );
          dummy.rotation.y = t.yaw;
          dummy.updateMatrix();
          if (obj === body || obj === roof) obj.setColorAt(k, t.color);
          obj.setMatrixAt(k++, dummy.matrix);
        }
      }
      obj.count = k;
      obj.instanceMatrix.needsUpdate = true;
      if (obj.instanceColor) obj.instanceColor.needsUpdate = true;
    }
  }
  fleet.forEach((t, k) => {
    t.color = new T.Color();
    body.getColorAt(k, t.color);
  });
  return { draw, fleet };
}
export function radar(canvas, s, cars) {
  const ctx = canvas.getContext("2d"),
    k = 1.28;
  ctx.fillStyle = "#243437";
  ctx.fillRect(0, 0, 240, 240);
  ctx.save();
  ctx.translate(120, 120);
  ctx.rotate(s.yaw - Math.PI / 2);
  ctx.fillStyle = "#636a78";
  for (let i = -2; i <= 2; i++) {
    const u = i * block;
    ctx.fillRect((u - wrap(s.x, block) - 12) * k, -200, 24 * k, 400);
    ctx.fillRect(-200, (u - wrap(s.z, block) - 12) * k, 400, 24 * k);
  }
  ctx.fillStyle = "#ddba79";
  ctx.fillRect(
    (wrap(-42 - s.x) - 27) * k,
    (wrap(42 - s.z) - 19) * k,
    54 * k,
    38 * k,
  );
  ctx.fillStyle = "#ffcd42";
  for (const d of dealers) {
    const x = wrap(d.x - s.x) * k,
      z = wrap(d.z - s.z) * k;
    ctx.fillRect(x - 8, z - 8, 16, 16);
  }
  ctx.fillStyle = "#fff";
  for (const t of cars) {
    const x = wrap(t.x - s.x) * k,
      z = wrap(t.z - s.z) * k;
    ctx.fillRect(x - 3, z - 3, 6, 6);
  }
  ctx.restore();
  ctx.fillStyle = "#fc253f";
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, 105);
  ctx.lineTo(131, 132);
  ctx.lineTo(120, 128);
  ctx.lineTo(109, 132);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
