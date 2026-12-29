// Frostline Curling — stone physics: friction, curl, collisions, rules checks.
'use strict';
window.FL = window.FL || {};

FL.makeStone = function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0,
    spin: 1,            // +1 curls one way, -1 the other
    angle: Math.random() * Math.PI * 2, // handle orientation, rotates as it slides
    moving: false, removed: false, thrown: false,
    hitFlash: 0,
  };
};

FL.stoneSpeed = function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); };

// Advance every stone one fixed step. `sweeping` applies to the delivered
// stone only (the one the sweepers are running with).
FL.stepPhysics = function stepPhysics(game, dt) {
  const c = FL.Config;
  const events = [];
  for (const s of game.stones) {
    if (s.removed || !s.moving) continue;
    const speed = FL.stoneSpeed(s);
    if (speed <= 0) { s.moving = false; continue; }
    const isDelivered = s === game.delivered;
    const swept = isDelivered && game.sweeping;

    // Curl: lateral drift that grows as the stone slows (the heart of curling).
    const curlScale = Math.max(0, 1 - speed / 430);
    const curlAccel = c.CURL_FORCE * curlScale * (swept ? c.SWEPT_CURL : 1);
    // Perpendicular to travel, sign set by the handle turn.
    const px = -s.vy / speed, py = s.vx / speed;
    s.vx += px * curlAccel * s.spin * dt;
    s.vy += py * curlAccel * s.spin * dt;

    // Friction opposes travel; sweeping melts a film of water and cuts it.
    const decel = c.FRICTION * (swept ? c.SWEPT_FRICTION : 1);
    const newSpeed = speed - decel * dt;
    if (newSpeed <= c.STOP_SPEED) {
      s.vx = 0; s.vy = 0; s.moving = false;
    } else {
      const k = newSpeed / speed;
      s.vx *= k; s.vy *= k;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt * (0.35 + speed / 260);
    }
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt * 3);
  }

  // Stone-on-stone collisions: equal masses, near-elastic, momentum exchange.
  const live = game.stones.filter((s) => !s.removed);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = c.STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue; // already separating
      const impulse = -(1 + c.RESTITUTION) * along / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = FL.stoneSpeed(a) > c.STOP_SPEED;
      b.moving = FL.stoneSpeed(b) > c.STOP_SPEED;
      a.hitFlash = 1; b.hitFlash = 1;
      events.push({ type: 'collision', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: Math.abs(along) });
    }
  }
  return events;
};

FL.allStonesStopped = function allStonesStopped(game) {
  return game.stones.every((s) => s.removed || !s.moving);
};

// A stone is out of play past the back line, off the sheet sides, or if the
// delivered stone never crosses the far hog line (and touches nothing).
FL.applyOutOfBounds = function applyOutOfBounds(game) {
  const c = FL.Config;
  const removed = [];
  for (const s of game.stones) {
    if (s.removed) continue;
    const offSide = s.y - c.STONE_R < c.SHEET.y || s.y + c.STONE_R > c.SHEET.y + c.SHEET.h;
    const pastBack = s.x - c.STONE_R > c.BACK_X;
    if (offSide || pastBack) { s.removed = true; s.moving = false; removed.push(s); }
  }
  const d = game.delivered;
  if (d && !d.removed && !game.deliveredTouchedStone && d.x + c.STONE_R < c.FAR_HOG_X) {
    d.removed = true; d.moving = false; removed.push(d);
    game.message = 'Hogged! The stone never crossed the far hog line.';
  }
  return removed;
};

// Free guard zone: before the 5th stone of the end, an opponent stone sitting
// between the far hog line and the tee (outside the house) may not be removed.
// If it is knocked out, the delivered stone is removed and guards restored.
FL.snapshotGuards = function snapshotGuards(game) {
  const c = FL.Config;
  return game.stones
    .filter((s) => !s.removed && s.team !== game.turnTeam && FL.inFreeGuardZone(s))
    .map((s) => ({ stone: s, x: s.x, y: s.y }));
};

FL.inFreeGuardZone = function inFreeGuardZone(s) {
  const c = FL.Config;
  if (s.x < c.FAR_HOG_X || s.x > c.TEE_X) return false;
  return Math.hypot(s.x - c.TEE_X, s.y - c.CENTER_Y) > c.HOUSE_R + c.STONE_R * 0.4;
};

FL.enforceFreeGuardZone = function enforceFreeGuardZone(game, snapshot) {
  if (game.thrownThisEnd >= 5 || !snapshot.length) return false;
  const violated = snapshot.some(({ stone, x, y }) =>
    stone.removed ||
    (!FL.inFreeGuardZone(stone) && Math.hypot(stone.x - x, stone.y - y) > FL.Config.STONE_R * 2.2));
  if (!violated) return false;
  for (const { stone, x, y } of snapshot) {
    stone.removed = false; stone.x = x; stone.y = y; stone.vx = 0; stone.vy = 0; stone.moving = false;
  }
  if (game.delivered) { game.delivered.removed = true; game.delivered.moving = false; }
  game.message = 'Free guard zone! Guards restored, delivered stone removed.';
  return true;
};

// End scoring: the team with the stone closest to the button scores one point
// for every stone closer than the opponent's best. Only stones in the house count.
FL.scoreEnd = function scoreEnd(game) {
  const c = FL.Config;
  const inHouse = game.stones
    .filter((s) => !s.removed)
    .map((s) => ({ s, d: Math.hypot(s.x - c.TEE_X, s.y - c.CENTER_Y) }))
    .filter(({ d }) => d <= c.HOUSE_R + c.STONE_R * 0.55)
    .sort((a, b) => a.d - b.d);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const winner = inHouse[0].s.team;
  const counting = [];
  for (const entry of inHouse) {
    if (entry.s.team !== winner) break;
    counting.push(entry.s);
  }
  return { team: winner, points: counting.length, counting };
};

// Simulate a delivery for the aim preview (no collisions, pure ice line).
FL.previewPath = function previewPath(angle, speed, spin, steps) {
  const c = FL.Config;
  const ghost = { stones: [], delivered: null, sweeping: false };
  const s = FL.makeStone(0, c.HACK_X, c.CENTER_Y);
  s.vx = Math.cos(angle) * speed;
  s.vy = Math.sin(angle) * speed;
  s.spin = spin; s.moving = true;
  ghost.stones = [s]; ghost.delivered = s;
  const points = [];
  const dt = 1 / 60;
  for (let i = 0; i < (steps || 420); i++) {
    FL.stepPhysics(ghost, dt);
    if (i % 7 === 0) points.push({ x: s.x, y: s.y });
    if (!s.moving) break;
  }
  return { points, restX: s.x, restY: s.y };
};
