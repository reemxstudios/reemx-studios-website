// Combustion pulses follow a shared RPM envelope, with a short starter flare.
export function startMotor() {
  const ctx = new AudioContext();
  ctx.resume();
  const gain = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 0.65;
  filter.connect(gain).connect(ctx.destination);
  const crank = ctx.createOscillator();
  crank.type = "sawtooth";
  crank.connect(filter);
  const rumble = ctx.createOscillator();
  rumble.type = "triangle";
  rumble.connect(filter);
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 5.7;
  const depth = ctx.createGain();
  depth.gain.value = 1.6;
  wobble.connect(depth).connect(crank.frequency);
  for (const node of [crank, rumble, wobble]) node.start();
  function flare(start) {
    const t = ctx.currentTime;
    for (const [p, idle, peak] of [
      [crank.frequency, 56, 224],
      [rumble.frequency, 28, 112],
      [filter.frequency, 185, 780],
      [gain.gain, 0.084, 0.15],
    ]) {
      const v = p.value;
      p.cancelScheduledValues(t);
      p.setValueAtTime(start ? 0 : v, t);
      if (start) p.linearRampToValueAtTime(idle * 0.48, t + 0.21);
      p.linearRampToValueAtTime(start ? peak * 0.62 : peak, t + 0.4);
      p.exponentialRampToValueAtTime(idle, t + 1.55);
    }
  }
  flare(true);
  return {
    rev: () => flare(false),
    speed(v, gas) {
      const t = ctx.currentTime;
      const gear = Math.min(5, Math.floor((v * 3.6) / 23));
      const rpm =
        56 +
        Math.min(145, v * [16, 9, 6.2, 4.8, 3.9, 3.2][gear] + (gas ? 20 : 0));
      for (const [p, val] of [
        [crank.frequency, rpm],
        [rumble.frequency, rpm / 2],
        [filter.frequency, 185 + v * 14],
        [gain.gain, gas ? 0.11 : 0.075],
      ]) {
        p.cancelScheduledValues(t);
        p.setTargetAtTime(val, t, 0.08);
      }
    },
    stop() {
      const t = ctx.currentTime,
        v = gain.gain.value;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(v, t);
      gain.gain.linearRampToValueAtTime(0, t + 0.16);
      setTimeout(() => ctx.close(), 200);
    },
  };
}
