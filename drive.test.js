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

// Equal left/right inputs must produce mirrored paths and steering must
// self-center. Reversing changes yaw direction, steering at rest never does.
function experiment(direction, v, n = 45) {
  const sample = {
    x: -32,
    z: 0,
    yaw: 0,
    v,
    spin: 0,
    steer: 0,
    hit: 0,
    gate: 0,
  };
  for (let i = 0; i < n; i++) step(sample, new Set([direction]), 1 / 90);
  return sample;
}
const left = experiment("left", 10);
const right = experiment("right", 10);
assert(left.z < 0 && right.z > 0);
assert(Math.abs(left.z + right.z) < 1e-6);
assert.equal(experiment("left", 0).yaw, 0);
assert(experiment("left", -5).yaw < 0);
assert(Math.abs(experiment("left", 24).steer) < Math.abs(left.steer));
for (let i = 0; i < 100; i++) step(left, new Set(), 1 / 90);
assert(Math.abs(left.steer) < 0.001);
const impact = {
  x: 0,
  z: 6.78,
  v: 6,
  steer: 0,
  spin: 0,
  yaw: -Math.PI / 2,
  gate: 1,
  time: 1,
};
step(impact, new Set(), 1 / 90);
assert.equal(impact.v, 0);
assert(impact.time > 1);
