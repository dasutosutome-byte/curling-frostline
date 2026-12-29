// Frostline Curling — the rival skip: reads the house, calls the shot.
'use strict';
window.FL = window.FL || {};

// Plan one AI delivery. Returns { angle, speed, spin, call } where `call` is
// the skip's shouted shot name shown on screen ("Take-out!", "Draw!", ...).
FL.planAiShot = function planAiShot(game) {
  const c = FL.Config;
  const me = 1, foe = 0;
  const live = game.stones.filter((s) => !s.removed);
  const distToButton = (s) => Math.hypot(s.x - c.TEE_X, s.y - c.CENTER_Y);
  const inHouse = live.filter((s) => distToButton(s) <= c.HOUSE_R + c.STONE_R * 0.55)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const myBest = inHouse.find((s) => s.team === me);
  const foeBest = inHouse.find((s) => s.team === foe);
  const foeCounting = foeBest && (!myBest || distToButton(foeBest) < distToButton(myBest));
  const stonesLeft = c.STONES_PER_END - game.thrownByTeam[me];
  const iHaveHammer = game.hammerTeam === me;
  const earlyEnd = game.thrownThisEnd < 5;

  // Skill noise: a good club curler, not a robot. Errors shrink with the hammer.
  const noise = (scale) => (Math.random() * 2 - 1) * scale * (iHaveHammer ? 0.8 : 1);
  const aimAt = (tx, ty, speed, spin, call) => ({
    angle: Math.atan2(ty - c.CENTER_Y, tx - c.HACK_X) + noise(0.0052),
    speed: speed * (1 + noise(0.03)),
    spin, call,
  });
  // A draw must start wide of the target so the curl brings it back.
  const drawTo = (tx, ty, call) => {
    const spin = ty <= c.CENTER_Y ? 1 : -1;
    const aimY = ty - spin * 46; // start off-line, curl home
    return aimAt(tx, aimY, FL.drawSpeedTo(tx) * 1.005, spin, call);
  };

  // 1) Opponent counting and we can hit it: take it out (unless it's a
  //    protected free guard — those are outside the house anyway).
  if (foeCounting && distToButton(foeBest) < c.RING8_R + 26) {
    const hitSpeed = FL.drawSpeedTo(foeBest.x) * 1.34;
    const spin = foeBest.y <= c.CENTER_Y ? 1 : -1;
    return aimAt(foeBest.x, foeBest.y - spin * 10, hitSpeed, spin, 'Take-out!');
  }

  // 2) We're counting late with hammer: guard the shot stone.
  if (myBest && !foeCounting && stonesLeft <= 3 && Math.random() < 0.55) {
    const gx = c.FAR_HOG_X + 92 + Math.random() * 40;
    const gy = c.CENTER_Y + (myBest.y - c.CENTER_Y) * 0.55;
    return drawTo(gx, gy, 'Guard!');
  }

  // 3) Early end, nothing in the house: throw a centre guard to build behind.
  if (earlyEnd && !inHouse.length && Math.random() < 0.5) {
    return drawTo(c.FAR_HOG_X + 78, c.CENTER_Y + noise(26), 'Centre guard!');
  }

  // 4) Freeze onto a friendly stone, or draw around a guard.
  if (myBest && Math.random() < 0.3) {
    return drawTo(myBest.x - c.STONE_R * 1.7, myBest.y + noise(14), 'Freeze!');
  }

  // 5) Default: draw to the button, favouring the open side of the house.
  const side = foeBest && foeBest.y < c.CENTER_Y ? 1 : -1;
  const tx = c.TEE_X + noise(30);
  const ty = c.CENTER_Y + side * (14 + Math.random() * 30);
  return drawTo(tx, ty, foeCounting ? 'Draw to out-count!' : 'Draw to the button!');
};

// The rival sweepers judge weight: sweep hard when the stone looks light.
FL.aiShouldSweep = function aiShouldSweep(game) {
  const s = game.delivered;
  if (!s || !s.moving) return false;
  const c = FL.Config;
  const speed = FL.stoneSpeed(s);
  const remaining = Math.max(0, c.TEE_X - s.x);
  const needed = Math.sqrt(2 * c.FRICTION * remaining);
  return s.x > c.NEAR_HOG_X && speed < needed * 1.04;
};
