import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { wrap, dealers } from "./city.js";
export const stock = [
  { name: "Nova Hatch", prices: [7200, 9400, 8400], paint: 0x12b2ae },
  { name: "Atlas SUV", prices: [17600, 14300, 16500], paint: 0xe4ae38 },
  { name: "Sprint GT", prices: [19500, 21700, 17900], paint: 0x4879ef },
];
export const fresh = () => ({
  cash: 20000,
  owned: -1,
  cost: 0,
  sales: 0,
  won: false,
});
export const profit = (p) => p.cash + p.cost - 20000;
export function trade(p, lot, id) {
  const offer = stock[id]?.prices[lot];
  if (!offer) return false;
  if (p.owned === -1) {
    if (p.cash < offer) return false;
    p.owned = id;
    p.cost = offer;
    p.cash -= offer;
  } else {
    if (p.owned !== id) return false;
    p.cash += offer - 500;
    p.owned = -1;
    p.cost = 0;
    p.sales++;
    if (profit(p) >= 5000) p.won = true;
  }
  return true;
}
const money = (n) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
const $ = (id) => document.getElementById(id);
export function market(garage, clear) {
  let p = fresh(),
    lot = -1,
    paused = false,
    goal = 0;
  const modal = $("trading");
  try {
    const v = JSON.parse(localStorage.getItem("rxCity1"));
    if (
      v &&
      Number.isFinite(v.cash) &&
      Number.isFinite(v.cost) &&
      [-1, 0, 1, 2].includes(v.owned)
    )
      p = v;
  } catch {}
  function choose() {
    goal =
      p.owned < 0
        ? 0
        : stock[p.owned].prices.indexOf(Math.max(...stock[p.owned].prices));
    garage(p.owned);
  }
  function save() {
    choose();
    try {
      localStorage.setItem("rxCity1", JSON.stringify(p));
    } catch {}
  }
  choose();
  function panel(message = "") {
    const owned = stock[p.owned],
      at = dealers[lot];
    const list = owned ? [p.owned] : [0, 1, 2];
    $("offers").innerHTML = `<small>REEMX / CITY TRADER</small>
    <h2>${at?.name || "Dealer map"}</h2>
    <p>${p.won ? "Goal reached · Keep trading or explore" : "Earn $5,000 in profit. Buy low, drive to another dealer and sell."}</p>
    <div class="balance">${money(p.cash)} cash · ${money(profit(p))} profit · ${p.sales} sold</div>
    <p role="status">${message || (!at ? "Stop on a gold marker to trade." : owned ? "You paid " + money(p.cost) + " for the " + owned.name + "." : "Choose a car to buy and drive.")}</p>
    ${list
      .map((id) => {
        const m = stock[id],
          price = m.prices[lot],
          sale = price - 500;
        return `<div class="listing"><b>${m.name}</b>${at ? `<button data-id="${id}" ${!owned && price > p.cash ? "disabled" : ""}>${owned ? "Sell " + money(sale) : "Buy " + money(price)}</button>` : ""}
       <div>${dealers.map((d, i) => d.short + " " + money(m.prices[i] - 500)).join(" · ")}</div></div>`;
      })
      .join("")}
    <p>Offers shown below each car include the $500 dealer fee. Your RX–01 is available again after each sale.</p>
    <div class="actions"><button id="restart">New game</button><button id="resume">Drive →</button></div>`;
    $("resume").onclick = () => modal.close();
    $("restart").onclick = () => {
      if (confirm("Start over with $20,000 and clear this trading game?")) {
        p = fresh();
        save();
        panel();
      }
    };
    for (const b of modal.querySelectorAll("[data-id]"))
      b.onclick = () => {
        const id = Number(b.dataset.id),
          before = profit(p),
          was = p.won;
        if (!trade(p, lot, id)) return;
        save();
        if (p.owned < 0) {
          goal = lot;
          panel(
            (!was && p.won ? "You win! " : "") +
              "Sold " +
              stock[id].name +
              " · " +
              money(profit(p) - before) +
              " on this deal.",
          );
        } else
          panel(
            "Purchased. Best offer at " +
              dealers[goal].name +
              ". Follow the gold arrow.",
          );
      };
  }
  modal.onclose = () => {
    paused = false;
    clear();
  };
  $("trade").onclick = () => {
    clear();
    paused = true;
    panel();
    modal.showModal();
  };
  function tick(s) {
    lot = dealers.findIndex(
      (d) => Math.hypot(wrap(d.x - s.x), wrap(d.z - s.z)) < d.radius,
    );
    const near = dealers[lot];
    if (near && Math.abs(s.v) > 0.6) lot = -1;
    const d = dealers[goal],
      dx = wrap(d.x - s.x),
      dz = wrap(d.z - s.z);
    $("trade").textContent = near
      ? lot < 0
        ? "Stop to trade"
        : (p.owned < 0 ? "Buy" : "Sell") + " · " + near.short
      : "Dealers";
    $("wallet").textContent =
      money(p.cash) + " · " + (p.won ? "Won!" : money(profit(p)) + " / $5k");
    $("direction").style.transform =
      "rotate(" + (Math.atan2(dz, dx) + s.yaw + Math.PI / 2) + "rad)";
    $("destination").textContent =
      near === d
        ? near.name
        : d.short + " · " + Math.round(Math.hypot(dx, dz)) + " m";
  }
  return {
    tick,
    choose,
    get paused() {
      return paused;
    },
    close() {
      if (modal.open) modal.close();
    },
  };
}
// Compact web models for purchased inventory. The original GLB stays intact.
export function inventory(car) {
  const original = car.children[0],
    cars = [];
  for (let i = 0; i < stock.length; i++) {
    const shell = new T.Group(),
      tires = [];
    const paint = new T.MeshPhongMaterial({
      color: stock[i].paint,
      shininess: 75,
    });
    const dark = new T.MeshPhongMaterial({ color: 0x131a27 }),
      alloy = new T.MeshPhongMaterial({ color: 0xa6b3c2 });
    const red = new T.MeshBasicMaterial({ color: 0xe8172d }),
      led = new T.MeshBasicMaterial({ color: 0xfffaff });
    function add(parent, g, m, x, y, z) {
      const o = new T.Mesh(g, m);
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    }
    function panel(m, x, y, z, a, b, c, r = 0.04) {
      return add(shell, new RoundedBoxGeometry(a, b, c, 2, r), m, x, y, z);
    }
    const L = [3.85, 4.58, 4.43][i],
      h = [1.48, 1.81, 1.29][i],
      roof = [2.3, 2.78, 1.82][i],
      base = i === 1 ? 1.08 : 0.9;
    panel(paint, 0, (base + 0.21) / 2, 0, L, base - 0.21, 1.83, 0.16);
    panel(
      dark,
      -0.26,
      base + (h - base) / 2 - 0.05,
      0,
      roof + 0.44,
      h - base + 0.13,
      1.64,
      0.24,
    );
    panel(paint, -0.28, h, 0, roof, 0.09, 1.52);
    panel(dark, 0, 0.21, 0, L - 0.09, 0.1, 1.84);
    panel(dark, L / 2, 0.46, 0, 0.05, 0.29, 1.28);
    panel(alloy, -L / 2, 0.42, 0, 0.06, 0.18, 0.57);
    for (const sign of [-1, 1]) {
      panel(paint, -0.34, (base + h) / 2, 0.82 * sign, 0.088, h - base, 0.05);
      panel(dark, 0.65, base + 0.12, sign * 0.97, 0.23, 0.12, 0.21);
      panel(red, -L / 2, base - 0.2, 0.62 * sign, 0.05, 0.13, 0.51);
      panel(led, L / 2, base - 0.2, 0.6 * sign, 0.05, 0.095, 0.52);
      panel(alloy, -0.1, base - 0.12, 0.918 * sign, 0.19, 0.034, 0.02);
      for (const end of [-1, 1]) {
        const pivot = new T.Group();
        pivot.position.set(end * L * 0.317, 0.36, 0.91 * sign);
        shell.add(pivot);
        const tire = add(
          pivot,
          new T.CylinderGeometry(0.36, 0.36, 0.23, 28).rotateX(Math.PI / 2),
          dark,
          0,
          0,
          0,
        );
        add(
          tire,
          new T.CylinderGeometry(0.239, 0.239, 0.24, 24).rotateX(Math.PI / 2),
          alloy,
          0,
          0,
          0,
        );
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          add(
            tire,
            new T.BoxGeometry(0.12, 0.05, 0.25),
            dark,
            0.14 * Math.cos(a),
            0.14 * Math.sin(a),
            0,
          ).rotation.z = a;
        }
        tires.push({ tire, pivot, front: end > 0 });
      }
    }
    cars.push({ shell, tires, red });
    shell.visible = false;
    car.add(shell);
  }
  let current;
  return {
    select(id) {
      original.visible = id < 0;
      current = cars[id];
      for (const c of cars) c.shell.visible = c === current;
    },
    animate(s) {
      if (!current) return;
      current.red.color.set(s.braking ? 0xff5566 : 0xbd0825);
      for (const t of current.tires) {
        t.pivot.rotation.y = t.front ? s.steer : 0;
        t.tire.rotation.z = (-s.spin * 0.41) / 0.36;
      }
    },
  };
}
