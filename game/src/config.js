// Frostline Curling — sheet geometry, teams and tuning constants.
'use strict';
window.FL = window.FL || {};

FL.Config = {
  WIDTH: 1280,
  HEIGHT: 720,

  // The sheet, seen from above. The hack is on the left, the house on the right.
  SHEET: { x: 64, y: 104, w: 1152, h: 496 },
  CENTER_Y: 352,
  HACK_X: 168,
  NEAR_HOG_X: 318,
  FAR_HOG_X: 862,
  TEE_X: 1046,          // centre of the house
  BACK_X: 1172,
  HOUSE_R: 118,         // 12-foot ring
  RING8_R: 79,
  RING4_R: 40,
  BUTTON_R: 13,
  STONE_R: 17,

  STONES_PER_END: 8,
  ENDS_IN_MATCH: 4,

  // Ice physics (pixels and seconds).
  FRICTION: 62,          // base deceleration of a sliding stone
  SWEPT_FRICTION: 0.52,  // friction multiplier while sweeping
  CURL_FORCE: 19,      // peak lateral curl acceleration as the stone dies
  SWEPT_CURL: 0.32,      // curl multiplier while sweeping
  RESTITUTION: 0.93,     // stone-on-stone bounciness
  STOP_SPEED: 4,         // below this a stone is at rest
  MIN_THROW_SPEED: 205,  // softest delivery (a short guard)
  MAX_THROW_SPEED: 585,  // hardest delivery (a heavy take-out)

  TEAMS: [
    {
      id: 'you', name: 'YOU', club: 'Frostline CC',
      handle: '#d7263d', handleDark: '#8f1428', handleLight: '#ff7a8a',
      glow: 'rgba(215,38,61,0.55)',
    },
    {
      id: 'ai', name: 'RIVAL', club: 'Northgate CC',
      handle: '#0e9594', handleDark: '#075e5d', handleLight: '#5fe3e2',
      glow: 'rgba(14,149,148,0.55)',
    },
  ],
};

// Speed needed for a stone to just reach a target x on clean ice (draw weight).
FL.drawSpeedTo = function drawSpeedTo(targetX) {
  const d = Math.max(10, targetX - FL.Config.HACK_X);
  return Math.sqrt(2 * FL.Config.FRICTION * d);
};

// Convert a 0..1 power-meter reading into a delivery speed.
FL.powerToSpeed = function powerToSpeed(power) {
  const c = FL.Config;
  return c.MIN_THROW_SPEED + (c.MAX_THROW_SPEED - c.MIN_THROW_SPEED) * power;
};

// Inverse: where on the meter a given speed sits (for AI / preview defaults).
FL.speedToPower = function speedToPower(speed) {
  const c = FL.Config;
  return Math.max(0, Math.min(1, (speed - c.MIN_THROW_SPEED) / (c.MAX_THROW_SPEED - c.MIN_THROW_SPEED)));
};
