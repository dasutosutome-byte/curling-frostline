// Frostline Curling — game state machine and main loop.
// A complete club match vs the rival skip: 4 ends, 8 stones each, hammer,
// free guard zone, sweeping, take-outs, draws and guards.
'use strict';
window.FL = window.FL || {};

FL.createGame = function createGame() {
  const c = FL.Config;
  const game = {
    state: 'title',           // title | aim | aiAim | sliding | endScore | matchEnd
    stones: [],
    delivered: null,
    deliveredTouchedStone: false,
    sweeping: false,
    end: 1,
    score: [0, 0],
    endScores: [],
    hammerTeam: 0,
    turnTeam: 0,
    thrownByTeam: [0, 0],
    thrownThisEnd: 0,
    aim: { angle: 0, power: FL.speedToPower(FL.drawSpeedTo(c.TEE_X)), spin: 1 },
    charging: false,
    chargeDir: 1,
    message: 'Welcome to Frostline Curling Club.',
    call: '',
    endHeadline: '',
    endDetail: '',
    countingStones: [],
    brushTrail: [],
    particles: [],
    mouse: { x: 640, y: 352, down: false },
    keys: {},
    aiTimer: 0,
    settleTimer: 0,
    guardSnapshot: [],
    shotMode: null,
  };

  game.startMatch = function startMatch() {
    game.score = [0, 0];
    game.endScores = [];
    game.end = 1;
    game.hammerTeam = 0; // you start with last stone
    game.startEnd();
  };

  game.startEnd = function startEnd() {
    game.stones = [];
    game.delivered = null;
    game.thrownByTeam = [0, 0];
    game.thrownThisEnd = 0;
    game.countingStones = [];
    game.brushTrail = [];
    game.turnTeam = 1 - game.hammerTeam; // hammer throws last
    game.message = `End ${game.end}: ${game.hammerTeam === 0 ? 'you have' : 'rival has'} the hammer.`;
    game.beginTurn();
  };

  game.beginTurn = function beginTurn() {
    game.delivered = null;
    game.sweeping = false;
    if (game.turnTeam === 0) {
      game.state = 'aim';
      game.aim.angle = 0;
      game.aim.spin = 1;
      game.aim.power = FL.speedToPower(FL.drawSpeedTo(c.TEE_X));
      game.charging = false;
      game.call = 'Your call, skip';
      if (!game.message || game.thrownThisEnd > 0) {
        game.message = game.thrownThisEnd === 0
          ? 'Opening stone: draw, guard — your call.'
          : 'Your stone. Aim, charge the weight, release.';
      }
    } else {
      game.state = 'aiAim';
      game.aiTimer = 1.15;
      const plan = FL.planAiShot(game);
      game.aiPlan = plan;
      game.aim.angle = plan.angle;
      game.aim.spin = plan.spin;
      game.aim.power = FL.speedToPower(plan.speed);
      game.call = `Rival skip: “${plan.call}”`;
      game.message = 'Rival in the hack…';
    }
  };

  game.beginCharge = function beginCharge() {
    game.charging = true;
    game.chargeDir = 1;
    game.aim.power = 0.04;
  };

  game.releaseThrow = function releaseThrow() {
    game.charging = false;
    game.deliver(game.turnTeam, game.aim.angle, FL.powerToSpeed(game.aim.power), game.aim.spin);
  };

  game.deliver = function deliver(team, angle, speed, spin) {
    const stone = FL.makeStone(team, c.HACK_X, c.CENTER_Y);
    stone.vx = Math.cos(angle) * speed;
    stone.vy = Math.sin(angle) * speed;
    stone.spin = spin;
    stone.moving = true;
    stone.thrown = true;
    game.stones.push(stone);
    game.delivered = stone;
    game.deliveredTouchedStone = false;
    game.guardSnapshot = FL.snapshotGuards(game);
    game.thrownByTeam[team]++;
    game.thrownThisEnd++;
    game.state = 'sliding';
    game.settleTimer = 0;
    game.message = team === 0
      ? 'Stone away! Hold S / mouse to sweep it farther and straighter.'
      : 'Rival stone sliding…';
  };

  game.finishShot = function finishShot() {
    FL.applyOutOfBounds(game);
    FL.enforceFreeGuardZone(game, game.guardSnapshot);
    game.delivered = null;
    game.sweeping = false;
    const totalThrown = game.thrownByTeam[0] + game.thrownByTeam[1];
    if (totalThrown >= c.STONES_PER_END * 2) { game.finishEnd(); return; }
    game.turnTeam = 1 - game.turnTeam;
    game.beginTurn();
  };

  game.finishEnd = function finishEnd() {
    const result = FL.scoreEnd(game);
    game.countingStones = result.counting;
    const row = [0, 0];
    if (result.team >= 0) {
      row[result.team] = result.points;
      game.score[result.team] += result.points;
      game.hammerTeam = 1 - result.team; // scorer loses the hammer
      game.endHeadline = result.team === 0
        ? `🎉 You score ${result.points}!`
        : `Rival scores ${result.points}`;
      game.endDetail = result.points >= 3
        ? 'A big end! The crowd is on its feet.'
        : 'Counting stones are ringed in gold.';
      FL.Audio.cheer(result.points >= 2);
    } else {
      game.endHeadline = 'Blank end';
      game.endDetail = 'No stones in the house — hammer stays put.';
    }
    game.endScores[game.end - 1] = row;
    game.state = 'endScore';
    game.call = `End ${game.end} complete`;
    game.message = game.endHeadline;
  };

  game.nextEnd = function nextEnd() {
    if (game.end >= c.ENDS_IN_MATCH) {
      game.state = 'matchEnd';
      game.call = 'Full time';
      game.message = game.score[0] > game.score[1] ? 'Champions!' : 'Match over.';
      FL.Audio.cheer(game.score[0] > game.score[1]);
      return;
    }
    game.end++;
    game.startEnd();
  };

  // One simulation tick (fixed dt from the rAF loop).
  game.update = function update(dt) {
    // Brush marks fade slowly.
    for (const mark of game.brushTrail) mark.life -= dt * 0.16;
    game.brushTrail = game.brushTrail.filter((m) => m.life > 0);
    for (const p of game.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt * 1.6;
    }
    game.particles = game.particles.filter((p) => p.life > 0);

    if (game.state === 'aim' && game.charging) {
      game.aim.power += game.chargeDir * dt * 0.62;
      if (game.aim.power >= 1) { game.aim.power = 1; game.chargeDir = -1; }
      if (game.aim.power <= 0.03) { game.aim.power = 0.03; game.chargeDir = 1; }
    }

    if (game.state === 'aiAim') {
      game.aiTimer -= dt;
      if (game.aiTimer <= 0) {
        const plan = game.aiPlan;
        game.deliver(1, plan.angle, plan.speed, plan.spin);
      }
    }

    if (game.state === 'sliding') {
      const s = game.delivered;
      game.sweeping = !!(s && s.moving && s.x > c.NEAR_HOG_X &&
        (s.team === 0 ? FL.playerWantsSweep(game) : FL.aiShouldSweep(game)));
      const before = s ? { x: s.x, y: s.y } : null;
      const events = FL.stepPhysics(game, dt);
      for (const ev of events) {
        if (ev.type === 'collision') {
          game.deliveredTouchedStone = true;
          FL.Audio.clack(ev.force);
          for (let i = 0; i < 10; i++) {
            const a = Math.random() * Math.PI * 2;
            game.particles.push({
              x: ev.x, y: ev.y,
              vx: Math.cos(a) * (30 + Math.random() * 70),
              vy: Math.sin(a) * (30 + Math.random() * 70) - 30,
              life: 0.7 + Math.random() * 0.4,
            });
          }
          if (ev.force > 150) game.message = '💥 Big take-out!';
        }
      }
      if (game.sweeping && s && before) {
        game.brushTrail.push({
          x1: before.x + 26, y1: before.y - 9,
          x2: s.x + 26, y2: s.y - 9, life: 1,
        });
        game.brushTrail.push({
          x1: before.x + 26, y1: before.y + 9,
          x2: s.x + 26, y2: s.y + 9, life: 1,
        });
        if (game.brushTrail.length > 260) game.brushTrail.splice(0, game.brushTrail.length - 260);
      }
      // Remove stones that leave play mid-slide so they vanish at the boards.
      for (const stone of game.stones) {
        if (stone.removed) continue;
        const offSide = stone.y - c.STONE_R < c.SHEET.y || stone.y + c.STONE_R > c.SHEET.y + c.SHEET.h;
        const pastBack = stone.x - c.STONE_R > c.BACK_X;
        if (offSide || pastBack) { stone.removed = true; stone.moving = false; }
      }
      if (FL.allStonesStopped(game)) {
        game.settleTimer += dt;
        if (game.settleTimer > 0.45) game.finishShot();
      } else {
        game.settleTimer = 0;
      }
    }

    // Audio beds follow the action.
    const s = game.delivered;
    const rumble = s && s.moving ? FL.stoneSpeed(s) / 900 : 0;
    FL.Audio.setLevels(rumble, game.sweeping ? 0.3 : 0);
  };

  return game;
};

// ---- deterministic screenshot scenes (?shot=cover|aim|takeout|score) ----
FL.setupShot = function setupShot(game, name) {
  const c = FL.Config;
  const place = (team, x, y, angle) => {
    const s = FL.makeStone(team, x, y);
    s.thrown = true;
    if (angle !== undefined) s.angle = angle;
    game.stones.push(s);
    return s;
  };
  const trail = (x0, y0, x1, y1) => {
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      game.brushTrail.push({
        x1: x0 + (x1 - x0) * t, y1: y0 + (y1 - y0) * t - 9,
        x2: x0 + (x1 - x0) * (t + 0.04), y2: y0 + (y1 - y0) * (t + 0.04) - 9, life: 0.55 + t * 0.45,
      });
      game.brushTrail.push({
        x1: x0 + (x1 - x0) * t, y1: y0 + (y1 - y0) * t + 9,
        x2: x0 + (x1 - x0) * (t + 0.04), y2: y0 + (y1 - y0) * (t + 0.04) + 9, life: 0.55 + t * 0.45,
      });
    }
  };
  game.score = [3, 2];
  game.end = 3;
  game.hammerTeam = 0;
  game.endScores = [[2, 0], [0, 2], null, null];

  if (name === 'cover') {
    // Mid-action: your stone sliding in with sweepers, house already busy.
    place(1, c.TEE_X - 8, c.CENTER_Y - 34, 0.6);
    place(0, c.TEE_X + 44, c.CENTER_Y + 30, 2.1);
    place(1, c.TEE_X + 70, c.CENTER_Y - 62, 1.2);
    place(0, c.TEE_X - 78, c.CENTER_Y + 58, 2.8);
    place(1, c.FAR_HOG_X + 96, c.CENTER_Y - 18, 0.2); // guard
    const sliding = place(0, 796, c.CENTER_Y + 18, 0.4);
    sliding.vx = 215; sliding.vy = -14; sliding.moving = true; sliding.spin = 1;
    game.delivered = sliding;
    game.sweeping = true;
    game.state = 'sliding';
    game.turnTeam = 0;
    game.thrownByTeam = [6, 6];
    game.thrownThisEnd = 12;
    trail(500, c.CENTER_Y + 48, 822, c.CENTER_Y + 18);
    game.call = 'Your call, skip';
    game.message = 'Sweep! Bringing it around the guard…';
    game.freezeShot = true;
  } else if (name === 'aim') {
    place(1, c.TEE_X - 14, c.CENTER_Y + 20, 1.9);
    place(0, c.TEE_X + 52, c.CENTER_Y - 44, 0.8);
    place(1, c.FAR_HOG_X + 110, c.CENTER_Y + 8, 2.6);
    place(0, c.TEE_X - 66, c.CENTER_Y - 70, 1.4);
    game.state = 'aim';
    game.turnTeam = 0;
    game.thrownByTeam = [5, 5];
    game.thrownThisEnd = 10;
    game.aim.angle = -0.032;
    game.aim.spin = 1;
    game.aim.power = FL.speedToPower(FL.drawSpeedTo(c.TEE_X)) + 0.015;
    trail(430, c.CENTER_Y - 30, 700, c.CENTER_Y - 52);
    game.call = 'Your call, skip';
    game.message = 'Draw around the guard to the button.';
    game.freezeShot = true;
  } else if (name === 'takeout') {
    place(1, c.TEE_X - 6, c.CENTER_Y - 10, 0.9);
    place(0, c.TEE_X - 42, c.CENTER_Y - 16, 2.4); // just made contact
    place(1, c.TEE_X + 58, c.CENTER_Y + 48, 1.7);
    place(0, c.TEE_X + 26, c.CENTER_Y - 74, 0.3);
    place(1, c.TEE_X - 88, c.CENTER_Y + 66, 2.9);
    place(0, c.FAR_HOG_X + 84, c.CENTER_Y - 26, 1.1);
    const hitter = game.stones[1];
    hitter.vx = 150; hitter.vy = 18; hitter.moving = true;
    game.delivered = hitter;
    game.sweeping = true;
    game.state = 'sliding';
    game.turnTeam = 0;
    game.thrownByTeam = [7, 7];
    game.thrownThisEnd = 14;
    trail(748, c.CENTER_Y - 8, c.TEE_X - 34, c.CENTER_Y - 16);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      game.particles.push({
        x: c.TEE_X - 24 + Math.cos(a) * 14, y: c.CENTER_Y - 13 + Math.sin(a) * 14,
        vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.9,
      });
    }
    game.call = 'Take-out!';
    game.message = '💥 Big take-out! Rival stone on its way out.';
    game.freezeShot = true;
  } else if (name === 'score') {
    place(0, c.TEE_X - 10, c.CENTER_Y - 16, 0.7);
    place(0, c.TEE_X + 38, c.CENTER_Y + 26, 2.2);
    place(1, c.TEE_X + 72, c.CENTER_Y - 40, 1.5);
    place(1, c.TEE_X - 70, c.CENTER_Y + 62, 2.7);
    place(0, c.FAR_HOG_X + 92, c.CENTER_Y + 14, 0.1);
    game.thrownByTeam = [8, 8];
    game.thrownThisEnd = 16;
    game.end = 3;
    trail(500, c.CENTER_Y + 30, 820, c.CENTER_Y + 8);
    game.finishEnd(); // scores the end, rings counting stones, shows board
    game.freezeShot = true;
  }
};

// ---- boot ----
(function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = FL.createGame();
  window.__game = game;
  FL.attachInput(canvas, game);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) { game.shotMode = shot; FL.setupShot(game, shot); }

  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 120;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.freezeShot) {
      accumulator += dt;
      while (accumulator >= STEP) { game.update(STEP); accumulator -= STEP; }
    }
    FL.Render.draw(ctx, game, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
