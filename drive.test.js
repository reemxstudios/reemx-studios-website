import { step } from "./driving.js";
import assert from "node:assert/strict";
const s = {
  x: -33,
  z: 0,
  yaw: 0,
  spin: 0,
  v: 0,
  steer: 0,
  hit: 0,
  time: 0,
  gate: 0,
  best: Infinity,
  laps: 0,
};
function advance(n, ...buttons) {
  for (let i = 0; i < n; i++) step(s, new Set(buttons), 1 / 90);
}
advance(100, "up");
assert(s.v > 0);
advance(100, "brake");
assert.equal(s.v, 0);
advance(50, "down");
assert(s.v < 0);
advance(100, "brake");
for (let i = 0; i < 4800 && !s.laps; i++) {
  const keys = [];
  if (s.v < 14) keys.push("up");
  const dz = s.z + 34;
  const dx = s.x - Math.max(-60, Math.min(60, s.x));
  const angle = Math.atan2(dx, dz) + (Math.hypot(dx, dz) - 34) * 0.16;
  const delta = Math.atan2(Math.sin(angle - s.yaw), Math.cos(angle - s.yaw));
  keys.push(delta > 0 ? "left" : "right");
  advance(1, ...keys);
  assert(!s.hit);
}
assert.equal(s.laps, 1);
assert(s.best > 30);
console.log("Lap", s.last);
advance(900, "up");
assert.equal(s.v, 0);
assert(s.hit);
