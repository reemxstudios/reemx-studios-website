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
import { trafficFleet, moveTraffic, road, wrap, period } from "./city.js";
for (const direction of ["left", "right"])
  for (const at of [-18, -14, -10, -6, 0]) {
    const car = {
      x: -42,
      z: 3,
      v: 28,
      steer: 0,
      rate: 0,
      spin: 0,
      hit: 0,
      yaw: 0,
    };
    for (let i = 0; i < 600 && Math.abs(car.yaw) < 1.48; i++) {
      step(car, new Set(car.x >= at ? ["up", direction] : ["up"]), 1 / 90);
      assert(!car.hit);
    }
    assert(Math.abs(car.yaw) >= 1.48);
  }
const impact = {
  x: 30,
  z: 9.85,
  v: 6,
  steer: 0,
  spin: 0,
  yaw: -Math.PI / 2,
  hit: 0,
};
step(impact, new Set(), 1 / 90);
assert.equal(impact.v, 0);
assert(impact.hit);
const cars = trafficFleet();
const player = { x: -42, z: 42 };
const start = cars.map((t) => t.along);
for (let i = 0; i < 900; i++) moveTraffic(cars, player, i / 30, 1 / 30);
assert(cars.every((t, i) => road(t.x, t.z) && t.along !== start[i]));
assert.equal(wrap(30 + period), 30);
console.log("City driving tests passed");
const stopped = { x: 25, z: 3.1, v: 8, steer: 0, spin: 0, yaw: 0, hit: 0 };
step(stopped, new Set(["up"]), 1 / 90, [{ x: 29.51, z: 3.1, axis: 0 }]);
assert.equal(stopped.v, 0);
step(stopped, new Set(["down"]), 1 / 90, [{ x: 29.51, z: 3.1, axis: 0 }]);
assert(stopped.v < 0);
import { trade, fresh, profit } from "./market.js";
const playerShop = fresh();
assert.equal(trade(playerShop, -1, 0), false);
assert(trade(playerShop, 0, 0));
assert.equal(profit(playerShop), 0);
assert.equal(trade(playerShop, 1, 1), false);
assert(trade(playerShop, 1, 0));
assert.equal(profit(playerShop), 1700);
assert(trade(playerShop, 1, 1));
assert(trade(playerShop, 0, 1));
assert.equal(profit(playerShop), 4500);
assert.equal(playerShop.won, false);
assert(trade(playerShop, 0, 0));
assert(trade(playerShop, 1, 0));
assert.equal(playerShop.won, true);
assert.equal(playerShop.cash, 26200);
assert.equal(playerShop.sales, 3);
assert.equal(trade({ ...fresh(), cash: 1 }, 0, 2), false);
assert(cars.some((t) => t.turns > 0));
assert(cars.some((t) => t.turn));
console.log("Trading and turning tests passed");
