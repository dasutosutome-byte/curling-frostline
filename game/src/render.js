// Frostline Curling — all canvas rendering: arena, ice, stones, HUD, overlays.
'use strict';
window.FL = window.FL || {};

FL.Render = {
  iceCanvas: null,

  // Pre-render the pebbled, scratched ice once; blit it every frame.
  buildIce() {
    const c = FL.Config;
    const cv = document.createElement('canvas');
    cv.width = c.WIDTH; cv.height = c.HEIGHT;
    const g = cv.getContext('2d');
    const { x, y, w, h } = c.SHEET;
    const grad = g.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#dceef7');
    grad.addColorStop(0.5, '#eef7fc');
    grad.addColorStop(1, '#d4e8f2');
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
    // Pebble: thousands of tiny frozen droplets catching the light.
    let seed = 1234567;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 5200; i++) {
      const px = x + rnd() * w, py = y + rnd() * h;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,190,215,0.35)';
      g.beginPath(); g.arc(px, py, 0.8 + rnd() * 1.5, 0, Math.PI * 2); g.fill();
    }
    // Skate scratches and old slide paths.
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 90; i++) {
      const sx = x + rnd() * w, sy = y + rnd() * h, len = 30 + rnd() * 130;
      g.lineWidth = 0.7 + rnd();
      g.beginPath(); g.moveTo(sx, sy);
      g.lineTo(sx + len, sy + (rnd() - 0.5) * 14); g.stroke();
    }
    // Soft sheen bands from the arena lights.
    for (let i = 0; i < 4; i++) {
      const lx = x + (i + 0.5) * (w / 4);
      const sheen = g.createRadialGradient(lx, y + h / 2, 20, lx, y + h / 2, 300);
      sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sheen;
      g.fillRect(x, y, w, h);
    }
    // Centre-ice club crest and in-ice sponsor decals, frozen under the surface.
    const cx = x + w * 0.42, cy = y + h / 2;
    g.strokeStyle = 'rgba(43,108,176,0.30)'; g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, 86, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(215,38,61,0.28)';
    g.beginPath(); g.arc(cx, cy, 62, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(18,49,79,0.30)';
    g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('FROSTLINE', cx, cy - 4);
    g.font = '800 15px system-ui, sans-serif';
    g.fillText('CURLING CLUB · EST. 1962', cx, cy + 22);
    g.fillStyle = 'rgba(18,49,79,0.20)';
    g.font = '900 21px system-ui, sans-serif';
    g.fillText('GRANITE & SONS', x + 150, y + 52);
    g.fillText('NORTHGATE ICE', x + 150, y + h - 36);
    g.fillText('SWEEP HARD', c.FAR_HOG_X - 130, y + 52);
    this.iceCanvas = cv;
  },

  draw(ctx, game, time) {
    const c = FL.Config;
    if (!this.iceCanvas) this.buildIce();
    this.drawArena(ctx, time);
    ctx.drawImage(this.iceCanvas, 0, 0);
    this.drawSheetMarkings(ctx);
    this.drawBrushTrail(ctx, game);
    if (game.state === 'aim' || game.state === 'aiAim') this.drawAimPreview(ctx, game, time);
    // Stones sorted so lower ones overlap naturally.
    const stones = game.stones.filter((s) => !s.removed).slice().sort((a, b) => a.y - b.y);
    for (const s of stones) this.drawStone(ctx, s, game);
    this.drawSweepers(ctx, game, time);
    this.drawParticles(ctx, game);
    this.drawHud(ctx, game, time);
    if (game.state === 'title') this.drawTitle(ctx, game, time);
    if (game.state === 'endScore') this.drawEndScore(ctx, game);
    if (game.state === 'matchEnd') this.drawMatchEnd(ctx, game, time);
  },

  drawArena(ctx, time) {
    const c = FL.Config;
    const bg = ctx.createLinearGradient(0, 0, 0, c.HEIGHT);
    bg.addColorStop(0, '#0b1626');
    bg.addColorStop(0.55, '#122740');
    bg.addColorStop(1, '#0a1424');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
    // Crowd silhouettes in the stands above and below the sheet.
    ctx.fillStyle = 'rgba(6,12,22,0.85)';
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 72; i++) {
        const hx = 14 + i * 17.6 + ((i * 37 + row * 11) % 7);
        const bob = Math.sin(time * 2.2 + i * 1.7 + row) * 1.6;
        ctx.beginPath(); ctx.arc(hx, 88 + row * 9 + bob, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hx, 618 + row * 9 - bob, 5.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Boards framing the sheet with sponsor stripes.
    const { x, y, w, h } = c.SHEET;
    ctx.strokeStyle = '#274b73'; ctx.lineWidth = 10;
    ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);
    ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 3;
    ctx.strokeRect(x - 11, y - 11, w + 22, h + 22);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F R O S T L I N E   C U R L I N G   C L U B', c.WIDTH / 2, y - 18);
  },

  drawSheetMarkings(ctx) {
    const c = FL.Config;
    const { x, y, w, h } = c.SHEET;
    // House rings: 12ft blue, 8ft white, 4ft red, button white.
    const ring = (r, fill) => {
      ctx.beginPath(); ctx.arc(c.TEE_X, c.CENTER_Y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = 'rgba(20,50,80,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    };
    ring(c.HOUSE_R, '#2b6cb0');
    ring(c.RING8_R, '#f4f9fc');
    ring(c.RING4_R, '#d7263d');
    ring(c.BUTTON_R, '#f4f9fc');
    ctx.fillStyle = '#12314f';
    ctx.beginPath(); ctx.arc(c.TEE_X, c.CENTER_Y, 3, 0, Math.PI * 2); ctx.fill();
    // Lines: centre, tee, back, hog lines.
    ctx.strokeStyle = 'rgba(30,80,130,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, c.CENTER_Y); ctx.lineTo(x + w, c.CENTER_Y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.TEE_X, y); ctx.lineTo(c.TEE_X, y + h); ctx.stroke();
    ctx.strokeStyle = 'rgba(215,38,61,0.8)'; ctx.lineWidth = 4;
    for (const hx of [c.NEAR_HOG_X, c.FAR_HOG_X]) {
      ctx.beginPath(); ctx.moveTo(hx, y); ctx.lineTo(hx, y + h); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30,80,130,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(c.BACK_X, y); ctx.lineTo(c.BACK_X, y + h); ctx.stroke();
    // Free guard zone tint between far hog and tee, outside the house.
    ctx.fillStyle = 'rgba(255,190,60,0.10)';
    ctx.fillRect(c.FAR_HOG_X, y, c.TEE_X - c.FAR_HOG_X, h);
    // The hack: rubber footholds the thrower pushes from.
    ctx.fillStyle = '#1c2f47';
    for (const dy of [-16, 16]) {
      ctx.beginPath();
      ctx.roundRect(c.HACK_X - 26, c.CENTER_Y + dy - 7, 30, 14, 4);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(18,49,79,0.65)';
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('HOG', c.FAR_HOG_X, y + 16);
    ctx.fillText('TEE', c.TEE_X, y + 16);
    ctx.fillText('BACK', c.BACK_X, y + 16);
    ctx.fillText('FREE GUARD ZONE', (c.FAR_HOG_X + c.TEE_X) / 2, y + h - 10);
  },

  drawBrushTrail(ctx, game) {
    // Polished streaks the brushes leave behind on the ice.
    for (const mark of game.brushTrail) {
      ctx.strokeStyle = `rgba(110,170,215,${0.4 * mark.life})`;
      ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(mark.x1, mark.y1); ctx.lineTo(mark.x2, mark.y2); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * mark.life})`;
      ctx.lineWidth = 6.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mark.x1, mark.y1);
      ctx.lineTo(mark.x2, mark.y2);
      ctx.stroke();
    }
  },

  drawAimPreview(ctx, game, time) {
    const c = FL.Config;
    const aim = game.aim;
    const speed = FL.powerToSpeed(aim.power);
    const { points, restX, restY } = FL.previewPath(aim.angle, speed, aim.spin);
    points.forEach((p, i) => {
      const pulse = 0.55 + 0.45 * Math.sin(time * 6 - i * 0.7);
      ctx.fillStyle = `rgba(18,49,79,${0.28 + 0.5 * pulse * (1 - i / points.length)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.2 - i * 0.03, 0, Math.PI * 2); ctx.fill();
    });
    // Ghost stone where it would come to rest.
    ctx.strokeStyle = 'rgba(18,49,79,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(restX, restY, c.STONE_R, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Delivery stone waiting in the hack.
    const team = FL.Config.TEAMS[game.turnTeam];
    this.drawStoneBody(ctx, c.HACK_X, c.CENTER_Y, aim.angle, team, 0);
  },

  drawStone(ctx, s, game) {
    const team = FL.Config.TEAMS[s.team];
    if (game.countingStones && game.countingStones.includes(s)) {
      ctx.strokeStyle = 'rgba(255,190,60,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, FL.Config.STONE_R + 6, 0, Math.PI * 2); ctx.stroke();
    }
    this.drawStoneBody(ctx, s.x, s.y, s.angle, team, s.hitFlash);
  },

  drawStoneBody(ctx, x, y, angle, team, hitFlash) {
    const r = FL.Config.STONE_R;
    // Drop shadow.
    ctx.fillStyle = 'rgba(10,30,50,0.35)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 5, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
    // Polished granite body with a running band.
    const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.2, x, y, r);
    body.addColorStop(0, '#f2f5f7');
    body.addColorStop(0.55, '#b9c4cc');
    body.addColorStop(1, '#6e7d87');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,60,75,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(70,90,105,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${hitFlash * 0.55})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Coloured handle: gooseneck grip pointing along the stone's rotation.
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = team.handleDark;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
    const grip = ctx.createLinearGradient(-r * 0.7, 0, r * 0.7, 0);
    grip.addColorStop(0, team.handleDark);
    grip.addColorStop(0.5, team.handleLight);
    grip.addColorStop(1, team.handle);
    ctx.fillStyle = grip;
    ctx.beginPath(); ctx.roundRect(-r * 0.72, -r * 0.21, r * 1.44, r * 0.42, r * 0.21); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
    // Specular highlight.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.48, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
  },

  // Two sweepers running ahead of the delivered stone, brushes down when sweeping.
  drawSweepers(ctx, game, time) {
    const s = game.delivered;
    if (!s || s.removed || !s.moving || game.state !== 'sliding') return;
    if (s.x > FL.Config.TEE_X - FL.Config.HOUSE_R - 26) return; // sweepers peel off at the house
    const team = FL.Config.TEAMS[s.team];
    const speed = FL.stoneSpeed(s);
    const dirX = speed > 1 ? s.vx / speed : 1, dirY = speed > 1 ? s.vy / speed : 0;
    for (const side of [-1, 1]) {
      const ahead = 42;
      const px = s.x + dirX * ahead - dirY * side * 36;
      const py = s.y + dirY * ahead + dirX * side * 36;
      const stride = Math.sin(time * 14 + side * 2) * 4;
      // Brush head scrubbing the ice in front of the stone.
      const scrub = game.sweeping ? Math.sin(time * 34 + side) * 9 : 0;
      const bx = s.x + dirX * 26 - dirY * (side * 8 + scrub);
      const by = s.y + dirY * 26 + dirX * (side * 8 + scrub);
      ctx.strokeStyle = '#8a6b45'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
      ctx.fillStyle = game.sweeping ? '#ffd166' : '#c8a165';
      ctx.beginPath(); ctx.ellipse(bx, by, 11, 5, Math.atan2(dirY, dirX), 0, Math.PI * 2); ctx.fill();
      // Body: team jacket, head, skating legs.
      ctx.strokeStyle = '#22344d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(px, py + 6); ctx.lineTo(px - 7 + stride, py + 20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px, py + 6); ctx.lineTo(px + 7 - stride, py + 20); ctx.stroke();
      ctx.fillStyle = team.handle;
      ctx.fillStyle = 'rgba(10,30,50,0.3)';
      ctx.beginPath(); ctx.ellipse(px + 2, py + 22, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = team.handle;
      ctx.beginPath(); ctx.roundRect(px - 11, py - 14, 22, 24, 8); ctx.fill();
      ctx.fillStyle = '#f2c49b';
      ctx.beginPath(); ctx.arc(px, py - 19, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = team.handleDark;
      ctx.beginPath(); ctx.arc(px, py - 21, 7, Math.PI, Math.PI * 2); ctx.fill();
    }
    if (game.sweeping) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '900 22px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SWEEP!', s.x + 18, s.y - 66);
    }
  },

  drawParticles(ctx, game) {
    for (const p of game.particles) {
      ctx.fillStyle = `rgba(255,225,150,${p.life})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.6 * p.life + 0.6, 0, Math.PI * 2); ctx.fill();
    }
  },

  panel(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill || 'rgba(10,24,42,0.88)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(140,190,230,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  },

  drawHud(ctx, game, time) {
    const c = FL.Config;
    // Top scoreboard bar.
    this.panel(ctx, 64, 12, 1152, 62);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fd8f0';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('FROSTLINE CURLING', 86, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(`END ${Math.min(game.end, c.ENDS_IN_MATCH)} / ${c.ENDS_IN_MATCH}`, 86, 64);
    // Team scores with hammer marker and stones remaining.
    [0, 1].forEach((t) => {
      const team = c.TEAMS[t];
      const bx = 430 + t * 360;
      ctx.fillStyle = team.handle;
      ctx.beginPath(); ctx.roundRect(bx, 24, 16, 38, 5); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(team.name + (game.hammerTeam === t ? '  🔨 HAMMER' : ''), bx + 26, 40);
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.fillText(String(game.score[t]), bx + 26, 68);
      // Stones remaining as handle-coloured pips.
      const left = c.STONES_PER_END - game.thrownByTeam[t];
      for (let i = 0; i < c.STONES_PER_END; i++) {
        ctx.fillStyle = i < left ? team.handle : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(bx + 96 + i * 19, 58, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      }
    });
    // Whose stone / skip's call.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 16px system-ui, sans-serif';
    const turnText = game.state === 'title' ? 'CLUB CHAMPIONSHIP'
      : game.state === 'matchEnd' ? 'FULL TIME'
      : game.turnTeam === 0 ? 'YOUR STONE' : 'RIVAL STONE';
    ctx.fillText(turnText, 1194, 40);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(game.call || '', 1194, 62);

    // Bottom control bar: message, spin, weight meter, hints.
    this.panel(ctx, 64, 636, 1152, 68);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(game.message || '', 86, 664);
    ctx.fillStyle = '#9fc6de';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('Mouse aim · hold SPACE to charge, release to throw · Q/E turn · hold S to SWEEP · M mute', 86, 690);
    // Spin indicator.
    if (game.state === 'aim' || game.state === 'aiAim') {
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(game.aim.spin > 0 ? 'TURN: IN-TURN ↷' : 'TURN: OUT-TURN ↶', 1194, 664);
      ctx.textAlign = 'left';
    }
    // Weight (power) meter with draw / take-out zones.
    const mx = 700, my = 680, mw = 380, mh = 13;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 7); ctx.fill();
    const drawP = FL.speedToPower(FL.drawSpeedTo(c.TEE_X));
    ctx.fillStyle = 'rgba(94,227,226,0.5)';
    ctx.fillRect(mx + mw * (drawP - 0.045), my, mw * 0.09, mh);
    ctx.fillStyle = 'rgba(215,38,61,0.55)';
    ctx.fillRect(mx + mw * 0.78, my, mw * 0.22, mh);
    const power = game.state === 'aim' || game.state === 'aiAim' ? game.aim.power : 0;
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#5fe3e2'); grad.addColorStop(0.65, '#ffd166'); grad.addColorStop(1, '#d7263d');
    ctx.fillStyle = grad;
    if (power > 0.005) {
      ctx.beginPath(); ctx.roundRect(mx, my, mw * power, mh, 7); ctx.fill();
    }
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('GUARD', mx + 4, my - 5);
    ctx.fillText('DRAW', mx + mw * drawP - 16, my - 4);
    ctx.fillText('TAKE-OUT', mx + mw - 62, my - 4);
    ctx.fillText('WEIGHT', mx + mw + 12, my + 12);
  },

  drawTitle(ctx, game, time) {
    ctx.fillStyle = 'rgba(6,16,30,0.55)';
    ctx.fillRect(0, 0, FL.Config.WIDTH, FL.Config.HEIGHT);
    this.panel(ctx, 340, 150, 600, 400, 'rgba(8,22,40,0.94)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fd8f0';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText('🥌  CLUB CHAMPIONSHIP FINAL', 640, 205);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText('FROSTLINE', 640, 268);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('CURLING', 640, 330);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('4 ends · 8 stones each · hammer throws last', 640, 372);
    ctx.fillText('Aim with the mouse, charge your weight, sweep it home.', 640, 400);
    const pulse = 0.75 + 0.25 * Math.sin(time * 4);
    ctx.fillStyle = `rgba(215,38,61,${pulse})`;
    ctx.beginPath(); ctx.roundRect(490, 440, 300, 56, 14); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('▶  PLAY MATCH', 640, 477);
    ctx.fillStyle = '#8fb8d4';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('or press ENTER', 640, 528);
  },

  scoreboardRows(ctx, game, cx, topY) {
    const c = FL.Config;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fd8f0';
    ctx.fillText('END', cx - 190, topY);
    for (let e = 0; e < c.ENDS_IN_MATCH; e++) ctx.fillText(String(e + 1), cx - 110 + e * 62, topY);
    ctx.fillText('TOTAL', cx + 175, topY);
    [0, 1].forEach((t) => {
      const y = topY + 34 + t * 36;
      ctx.fillStyle = c.TEAMS[t].handle;
      ctx.beginPath(); ctx.roundRect(cx - 228, y - 16, 14, 22, 4); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.fillText(c.TEAMS[t].name, cx - 190, y);
      ctx.font = '700 17px system-ui, sans-serif';
      for (let e = 0; e < c.ENDS_IN_MATCH; e++) {
        const v = game.endScores[e] ? game.endScores[e][t] : null;
        ctx.fillStyle = v ? '#ffd166' : '#7fa6c2';
        ctx.fillText(v === null ? '·' : String(v), cx - 110 + e * 62, y);
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(String(game.score[t]), cx + 175, y);
    });
  },

  drawEndScore(ctx, game) {
    this.panel(ctx, 360, 196, 560, 300, 'rgba(8,22,40,0.94)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(game.endHeadline, 640, 252);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(game.endDetail, 640, 282);
    this.scoreboardRows(ctx, game, 640, 330);
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(game.end >= FL.Config.ENDS_IN_MATCH ? 'Click / ENTER for the final result' : 'Click / ENTER for the next end', 640, 468);
  },

  drawMatchEnd(ctx, game, time) {
    ctx.fillStyle = 'rgba(6,16,30,0.45)';
    ctx.fillRect(0, 0, FL.Config.WIDTH, FL.Config.HEIGHT);
    this.panel(ctx, 330, 170, 620, 360, 'rgba(8,22,40,0.95)');
    ctx.textAlign = 'center';
    const won = game.score[0] > game.score[1];
    const drew = game.score[0] === game.score[1];
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.fillStyle = won ? '#ffd166' : '#ffffff';
    ctx.fillText(drew ? '🤝 HONOURS EVEN' : won ? '🏆 YOU WIN THE CLUB TITLE!' : 'RIVAL TAKES THE TITLE', 640, 245);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`Final score  ${game.score[0]} — ${game.score[1]}`, 640, 288);
    this.scoreboardRows(ctx, game, 640, 340);
    const pulse = 0.75 + 0.25 * Math.sin(time * 4);
    ctx.fillStyle = `rgba(14,149,148,${pulse})`;
    ctx.beginPath(); ctx.roundRect(490, 448, 300, 52, 14); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('↻  PLAY AGAIN', 640, 482);
  },
};
