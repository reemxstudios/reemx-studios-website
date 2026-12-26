import { startMotor } from "./motor.js";
let motor,
  driving = false;
const canvas = document.querySelector("canvas");
let homeStarted = false;

const $ = (id) => document.getElementById(id);
const pages = ["showroom", "paint", "play"];
let viewer,
  loading,
  tab = -1,
  angle = 0,
  color = 0;
const colors = ["#c51623", "#d4d8de", "#2867cc", "#ff970f"];
const names = ["Crimson", "Silver", "Cobalt", "Amber"];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function route() {
  if (driving) park();
  const index = pages.indexOf(location.hash.slice(1));
  const open = index >= 0;
  $("tour").hidden = !open;
  for (const el of document.querySelectorAll("body > header, main, footer"))
    el.hidden = open;
  document.body.classList.toggle("inside", open);
  if (!open) {
    if (!homeStarted) {
      homeStarted = true;
      const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
      });
      if (context)
        import("./effects.js").then(({ start }) => start(canvas, context));
    }
    if (motor) switchEngine(false);
    viewer?.stop();
    tab = -1;
    if (location.hash === "#games")
      $("games").scrollIntoView({ behavior: "instant" });
    return;
  }
  if (!loading) {
    loading = import("./coupe.js")
      .then(async ({ create }) => {
        viewer = await create($("car"));
        $("progress").hidden = true;
        $("light").hidden = false;
        $("ignition").hidden = false;
        $("start").hidden = !window.AudioContext;
        update();
      })
      .catch((error) => {
        console.error(error);
        $("progress").hidden = true;
        $("stage").classList.add("fallback");
        $("turn").hidden = true;
        render();
      });
  }
  window.scrollTo({
    top: (index * ($("tour").offsetHeight - innerHeight)) / 2,
    behavior: "instant",
  });
  update();
}
function update() {
  if (driving) return;
  if ($("tour").hidden) return;
  const p = Math.min(
    2,
    Math.max(0, (2 * scrollY) / ($("tour").offsetHeight - innerHeight)),
  );
  const i = Math.round(p);
  if (i !== tab) {
    if (location.hash !== "#" + pages[i])
      history.replaceState(null, "", "#" + pages[i]);
    tab = i;
    document
      .querySelectorAll("#bar a")
      .forEach((a, j) => a.classList.toggle("active", j === i));
    render();
  }
  viewer?.set(reduced.matches ? i : p, angle, colors[color], reduced.matches);
}
function render() {
  const fallback = $("stage").classList.contains("fallback");
  const copy = $("copy");
  copy.innerHTML =
    tab === 0
      ? `<small>INTERNAL TESTING</small><h2>Car Dealer<br>Simulator<span>.</span></h2><p>Every car has a price. Can you find the margin?</p><a class="pill" href="#play">Play mini-game ↗</a> <a href="#paint" class="next">Customize ↓</a>`
      : tab === 1
        ? `<small>RX–01 / CONCEPT COUPE</small><h2>Pick your<br>finish<span>.</span></h2><p>${fallback ? "3D preview unavailable. Select a color for your first deal." : "Drag the car to inspect it from every angle."}</p><div id="swatches">${colors.map((c, i) => `<button aria-label="${names[i]}" aria-pressed="${color === i}" style="background:${c}"></button>`).join("")}</div><p id="shade">${names[color]}</p><a href="#play" class="pill">Start dealing →</a>`
        : "";
  if (tab === 1)
    document.querySelectorAll("#swatches button").forEach(
      (b, i) =>
        (b.onclick = () => {
          color = i;
          update();
          render();
          $("swatches").children[i].focus({ preventScroll: true });
        }),
    );
  if (tab === 2) game();
}

const cash = (n) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
let round = 0,
  score = 0,
  phase = "intro",
  cost,
  offer,
  limit,
  base,
  result;
function lot() {
  base = 18000 + Math.floor(Math.random() * 15) * 500;
  cost = base - (2 + Math.floor(Math.random() * 6)) * 250;
  limit = base + Math.floor(Math.random() * 7) * 250;
  offer = base - 500 + Math.floor(Math.random() * 3) * 250;
  phase = "offer";
  game();
}
function settle(price) {
  const gain = price - cost;
  score += gain;
  result =
    price < cost
      ? "Buyer walked. Sold at auction."
      : "Deal closed at " + cash(price) + ".";
  result +=
    " " + (gain >= 0 ? "Profit " : "Loss ") + cash(Math.abs(gain)) + ".";
  phase = "result";
  game();
}
function game() {
  const intro = phase === "intro",
    done = phase === "result" && round === 3;
  const box = $("copy");
  box.innerHTML = `<small>DEALER DASH / MINI-GAME</small><h2>${intro ? "Close the deal" : done ? (score >= 4500 ? "Target hit!" : "Try again") : "Deal " + round + " of 3"}</h2><div aria-live="polite"></div><div id="choices"></div>`;
  const info = box.querySelector("[aria-live]");
  function action(label, fn) {
    const b = document.createElement("button");
    b.className = $("choices").children.length ? "outline" : "pill";
    b.textContent = label;
    b.onclick = fn;
    $("choices").append(b);
  }
  if (intro) {
    info.innerHTML =
      "<p>Earn $4,500 across three sales. Take the offer or risk a counter. If the buyer walks, you lose $500 at auction.</p><p>Standalone web challenge · Full game in internal testing</p>";
    action("Start challenge", () => {
      round = 1;
      score = 0;
      lot();
    });
  } else if (phase === "offer") {
    info.innerHTML = `<p>${names[color]} RX–01 · Profit so far ${cash(score)}</p><dl><dt>Your cost</dt><dd>${cash(cost)}</dd><dt>Market value</dt><dd>${cash(base)}</dd><dt>Buyer offers</dt><dd>${cash(offer)}</dd></dl><label>Counter <output>${cash(offer + 750)}</output><input type="range" min="250" max="2000" step="250" value="750"></label>`;
    const slider = info.querySelector("input");
    slider.oninput = () =>
      (info.querySelector("output").textContent = cash(
        offer + Number(slider.value),
      ));
    action("Accept", () => settle(offer));
    action("Counter", () => {
      const ask = offer + Number(slider.value);
      settle(ask <= limit ? ask : cost - 500);
    });
  } else {
    let best = 0;
    try {
      best = Number(localStorage.getItem("dealerBest")) || 0;
      if (done && score > best)
        localStorage.setItem("dealerBest", (best = score));
    } catch {}
    info.innerHTML = `<p>${result}</p><p>Total ${cash(score)} / $4,500 ${done ? "<br>Personal best " + cash(Math.max(best, score)) : ""}</p>`;
    action(done ? "Play again" : "Next deal →", () => {
      if (done) {
        phase = "intro";
        game();
      } else {
        round++;
        color = (color + 1) % 4;
        update();
        lot();
      }
    });
  }
}
let last;
$("car").onpointerdown = (e) => {
  if (driving) return;
  last = e.clientX;
  e.target.setPointerCapture(e.pointerId);
};
$("car").onpointermove = (e) => {
  if (e.target.hasPointerCapture(e.pointerId)) {
    angle += (e.clientX - last) * 0.012;
    last = e.clientX;
    update();
  }
};
$("turn").onclick = () => {
  angle += Math.PI / 2;
  update();
};
addEventListener("keydown", (e) => {
  if (driving) {
    if (e.key === "Escape" && !$("trading").open) park();
    return;
  }
  if (e.key === "Escape" && tab >= 0) location.hash = "games";
});
addEventListener("scroll", update);
addEventListener("resize", update);
addEventListener("hashchange", route);
route();
let day = false;
$("light").onclick = () => {
  day = !day;
  viewer.lighting(day);
  $("light").textContent = day ? "Neon" : "Daylight";
  update();
};
function switchEngine(on) {
  if (on) motor = startMotor();
  else {
    motor?.stop();
    motor = null;
  }
  viewer?.engine(on);
  $("start").textContent = on ? "⏻ Stop car" : "⏻ Start car";
  $("start").setAttribute("aria-pressed", String(on));
  $("rev").hidden = !on;
  update();
}
$("start").onclick = () => switchEngine(!motor);
$("rev").onclick = () => motor?.rev();
document.addEventListener("visibilitychange", () => {
  if (document.hidden && driving) park();
  if (document.hidden && motor) switchEngine(false);
});
function park() {
  if (!driving) return;
  driving = false;
  viewer.park();
  document.documentElement.classList.remove("driving");
  $("ride").hidden = true;
  switchEngine(false);
  $("drive").focus({ preventScroll: true });
}
$("park").onclick = park;
$("drive").onclick = () => {
  if (driving || !viewer) return;
  if (!motor && window.AudioContext) switchEngine(true);
  driving = true;
  document.documentElement.classList.add("driving");
  $("ride").hidden = false;
  viewer.engine(true);
  viewer.drive(motor);
  $("park").focus({ preventScroll: true });
};
