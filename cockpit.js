import * as T from "three";

// Separate near scene keeps the gauges legible on narrow screens without
// changing the road's field of view. Coordinates are fractions of screen height.
export function cockpit(renderer, world) {
  const dash = new T.Scene(),
    eye = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 8);
  eye.position.z = 3;
  const leather = new T.MeshStandardMaterial({
    color: 0x181a21,
    roughness: 0.62,
  });
  const alloy = new T.MeshStandardMaterial({
    color: 0x828a96,
    metalness: 0.48,
    roughness: 0.33,
  });
  const red = new T.MeshBasicMaterial({ color: 0xed1737 });
  const key = new T.DirectionalLight(0xffe0ce, 2.6);
  key.position.set(-2, 4, 2);
  dash.add(key, new T.HemisphereLight(0xecf5ff, 0x646778, 1.45));
  function mesh(parent, geo, mat, x, y, z) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function box(parent, mat, x, y, z, w, h, d = 0.01) {
    return mesh(parent, new T.BoxGeometry(w, h, d), mat, x, y, z);
  }
  box(dash, leather, 0, -0.411, 0, 6, 0.39, 0.15).rotation.x = 0.28;
  box(dash, red, 0, -0.254, 0.14, 6, 0.003);
  box(dash, alloy, 0, -0.266, 0.14, 6, 0.004);
  const recess = new T.MeshBasicMaterial({ color: 0x07090f });
  for (const side of [-1, 1]) {
    box(dash, alloy, 0.417 * side, -0.31, 0.12, 0.285, 0.072);
    box(dash, recess, 0.417 * side, -0.31, 0.13, 0.28, 0.067);
    for (let k = 0; k < 4; k++)
      box(dash, leather, 0.417 * side, -0.33 + k * 0.014, 0.14, 0.275, 0.006);
    box(dash, alloy, 0.42 * side, -0.31, 0.15, 0.035, 0.008);
  }
  const wheel = new T.Group();
  dash.add(wheel);
  wheel.position.set(0, -0.412, 0.38);
  wheel.rotation.order = "XYZ";
  wheel.rotation.x = -0.34;
  const ring = (mat, r, t, from = 0, len = 2 * Math.PI) =>
    (mesh(
      wheel,
      new T.TorusGeometry(r, t, 14, 80, len),
      mat,
      0,
      0,
      0,
    ).rotation.z = from);
  ring(leather, 0.221, 0.024);
  ring(red, 0.221, 0.0245, Math.PI / 2 - 0.055, 0.11);
  ring(alloy, 0.197, 0.002);
  for (const sign of [-1, 1]) {
    box(wheel, alloy, 0.137 * sign, -0.023, 0, 0.158, 0.053, 0.018).rotation.z =
      0.21 * sign;
    box(
      wheel,
      leather,
      0.139 * sign,
      -0.016,
      0.012,
      0.15,
      0.045,
      0.019,
    ).rotation.z = 0.21 * sign;
    for (let i = 0; i < 3; i++)
      box(
        wheel,
        alloy,
        (0.114 + 0.021 * i) * sign,
        -0.02 + 0.004 * i,
        0.023,
        0.012,
        0.012,
      );
  }
  box(wheel, alloy, 0, -0.139, 0, 0.048, 0.134);
  mesh(
    wheel,
    new T.CylinderGeometry(0.081, 0.09, 0.05, 10),
    leather,
    0,
    0,
    0.024,
  ).rotation.x = Math.PI / 2;
  for (const a of [-0.7, 0.7])
    box(wheel, red, 0, 0, 0.054, 0.012, 0.056).rotation.z = a;
  const screen = document.createElement("canvas");
  screen.width = 640;
  screen.height = 240;
  const ctx = screen.getContext("2d"),
    texture = new T.CanvasTexture(screen);
  texture.colorSpace = T.SRGBColorSpace;
  const flat = (map) => new T.MeshBasicMaterial({ map, toneMapped: false });
  const cluster = mesh(
    dash,
    new T.PlaneGeometry(0.303, 0.114),
    flat(texture),
    0,
    -0.281,
    0.18,
  );
  const mirrors = [-1, 1].map((side) => {
    const target = new T.WebGLRenderTarget(320, 128);
    target.texture.repeat.x = -1;
    target.texture.offset.x = 1;
    const camera = new T.PerspectiveCamera(33, 2.5, 0.1, 380);
    const frame = new T.Group();
    dash.add(frame);
    box(frame, leather, 0, 0, 0, 0.26, 0.112, 0.024);
    mesh(
      frame,
      new T.PlaneGeometry(0.244, 0.098),
      flat(target.texture),
      0,
      0,
      0.014,
    );
    box(
      frame,
      leather,
      side * 0.066,
      -0.078,
      -0.01,
      0.025,
      0.075,
      0.03,
    ).rotation.z = side * 0.48;
    box(frame, alloy, 0, -0.052, 0.012, 0.213, 0.002);
    const pillar = box(dash, leather, 0, 0.05, -0.1, 0.048, 1.24, 0.05);
    pillar.rotation.z = side * 0.25;
    return { frame, side, camera, target, pillar };
  });
  let last = 0,
    previous = "";
  return function render(s, aspect, now, force) {
    eye.left = -aspect / 2;
    eye.right = aspect / 2;
    eye.updateProjectionMatrix();
    const scale = Math.min(1, aspect * 1.45);
    wheel.scale.setScalar(scale);
    wheel.position.y = -0.21 - 0.202 * scale;
    cluster.scale.setScalar(scale);
    cluster.position.y = -0.21 - 0.071 * scale;
    wheel.rotation.z = s.steer * 9.5;
    const speed = Math.round(Math.abs(s.v) * 3.6);
    const gear =
      s.v < -0.01
        ? "R"
        : speed === 0
          ? "N"
          : "D" + Math.min(6, 1 + Math.floor(speed / 23));
    if (previous !== speed + gear) {
      previous = speed + gear;
      ctx.fillStyle = "#080d16";
      ctx.fillRect(0, 0, 640, 240);
      ctx.fillStyle = "#edf7ff";
      ctx.textAlign = "center";
      ctx.font = "bold 120px sans-serif";
      ctx.fillText(speed, 320, 151);
      ctx.font = "bold 38px sans-serif";
      ctx.fillText("km/h", 320, 204);
      ctx.fillStyle = "#ff4057";
      ctx.font = "bold 66px sans-serif";
      ctx.fillText(gear, 112, 140);
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle =
          i <= speed / 4 ? (i > 23 ? "#ff2946" : "#d1eaff") : "#323c48";
        ctx.fillRect(22 + i * 20, 10, 15, 16);
      }
      texture.needsUpdate = true;
    }
    const refresh = force || now - last > 65;
    if (refresh) last = now;
    for (const { frame, side, camera, target, pillar } of mirrors) {
      const size = Math.min(1, aspect * 1.28);
      frame.scale.setScalar(size);
      frame.position.set(
        side * (aspect * 0.485 - 0.13 * size),
        -0.191 + 0.083 * size,
        0.22,
      );
      pillar.position.x = side * (aspect / 2 + 0.045);
      if (!refresh) continue;
      const a = s.yaw,
        dx = Math.cos(a),
        dz = -Math.sin(a);
      camera.position.set(s.x - dz * side * 1.04, 1.14, s.z + dx * side * 1.04);
      camera.lookAt(
        s.x - 12 * dx - dz * side * 5,
        0.45,
        s.z - 12 * dz + dx * side * 5,
      );
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
    }
    renderer.setRenderTarget(null);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(dash, eye);
    renderer.autoClear = true;
  };
}
