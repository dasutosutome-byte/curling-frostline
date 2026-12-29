// Frostline Curling — mouse + keyboard input: aim, charge weight, sweep.
'use strict';
window.FL = window.FL || {};

FL.attachInput = function attachInput(canvas, game) {
  const toGame = (evt) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left) * (FL.Config.WIDTH / rect.width),
      y: (evt.clientY - rect.top) * (FL.Config.HEIGHT / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (evt) => {
    const p = toGame(evt);
    game.mouse.x = p.x; game.mouse.y = p.y;
    if (game.state === 'aim' && !game.charging) {
      // Aim line follows the cursor; clamp to sane delivery angles.
      const raw = Math.atan2(p.y - FL.Config.CENTER_Y, Math.max(60, p.x - FL.Config.HACK_X));
      game.aim.angle = Math.max(-0.16, Math.min(0.16, raw));
    }
  });

  canvas.addEventListener('mousedown', (evt) => {
    FL.Audio.init();
    const p = toGame(evt);
    game.mouse.down = true;
    if (game.state === 'title') { game.startMatch(); return; }
    if (game.state === 'endScore') { game.nextEnd(); return; }
    if (game.state === 'matchEnd') { game.startMatch(); return; }
    if (game.state === 'aim') game.beginCharge();
    void p;
  });
  window.addEventListener('mouseup', () => {
    game.mouse.down = false;
    if (game.state === 'aim' && game.charging) game.releaseThrow();
  });

  window.addEventListener('keydown', (evt) => {
    FL.Audio.init();
    const key = evt.key.toLowerCase();
    game.keys[key] = true;
    if (key === 'enter') {
      if (game.state === 'title' || game.state === 'matchEnd') game.startMatch();
      else if (game.state === 'endScore') game.nextEnd();
    }
    if (key === 'm') game.message = FL.Audio.toggleMute() ? 'Sound muted.' : 'Sound on.';
    if (game.state === 'aim') {
      if (key === 'q') game.aim.spin = -1;
      if (key === 'e') game.aim.spin = 1;
      if (key === ' ' && !game.charging) { evt.preventDefault(); game.beginCharge(); }
      if (key === 'arrowleft') game.aim.angle = Math.max(-0.16, game.aim.angle - 0.004);
      if (key === 'arrowright') game.aim.angle = Math.min(0.16, game.aim.angle + 0.004);
      if (key === 'arrowup') game.aim.power = Math.min(1, game.aim.power + 0.02);
      if (key === 'arrowdown') game.aim.power = Math.max(0.05, game.aim.power - 0.02);
    }
    if (key === ' ') evt.preventDefault();
  });
  window.addEventListener('keyup', (evt) => {
    const key = evt.key.toLowerCase();
    game.keys[key] = false;
    if (key === ' ' && game.state === 'aim' && game.charging) game.releaseThrow();
  });
};

// Sweeping input: hold S, SPACE or the mouse while your stone slides.
FL.playerWantsSweep = function playerWantsSweep(game) {
  return !!(game.keys['s'] || game.keys[' '] || game.mouse.down);
};
