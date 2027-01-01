import { clamp, dist, lerp, norm, rand } from "./math.js";

export const FIELD = {
  mound: 60.5,
  base: 90,
  rubber: { x: 0, y: 60.5 },
  home: { x: 0, y: 0 },
  first: { x: 63.64, y: 63.64 },
  second: { x: 0, y: 127.28 },
  third: { x: -63.64, y: 63.64 },
};

export const PITCHES = {
  fastball: { name: "Fastball", speed: 92, breakX: 0, breakZ: 0.15, time: 0.78 },
  curve: { name: "Curve", speed: 76, breakX: 0.15, breakZ: -1.35, time: 0.98 },
  slider: { name: "Slider", speed: 84, breakX: 1.15, breakZ: -0.35, time: 0.88 },
  change: { name: "Changeup", speed: 79, breakX: -0.2, breakZ: -0.55, time: 1.02 },
};

const BAGS = [FIELD.home, FIELD.first, FIELD.second, FIELD.third, FIELD.home];

function makeFielder(id, role, x, y, team) {
  return {
    id,
    role,
    team,
    x,
    y,
    homeX: x,
    homeY: y,
    speed: role === "P" || role === "C" ? 32 : role === "LF" || role === "CF" || role === "RF" ? 52 : 40,
    hasBall: false,
  };
}

function defaultFielders(team) {
  return [
    makeFielder("P", "P", 0, 60.5, team),
    makeFielder("C", "C", 0, -6, team),
    makeFielder("1B", "1B", 58, 72, team),
    makeFielder("2B", "2B", 28, 108, team),
    makeFielder("SS", "SS", -28, 108, team),
    makeFielder("3B", "3B", -58, 72, team),
    makeFielder("LF", "LF", -130, 275, team),
    makeFielder("CF", "CF", 0, 325, team),
    makeFielder("RF", "RF", 130, 275, team),
  ];
}

function fenceDistance(x, y) {
  const angle = Math.atan2(x, y);
  const t = clamp(Math.abs(angle) / (Math.PI / 4), 0, 1);
  return lerp(398, 328, t);
}

export function isFair(x, y) {
  return y > 8 && Math.abs(x) <= y + 1.5;
}

export function createGame(innings = 3) {
  return {
    innings,
    inning: 1,
    half: "top",
    outs: 0,
    balls: 0,
    strikes: 0,
    score: { away: 0, home: 0 },
    bases: [null, null, null],
    phase: "ready",
    clock: 0,
    banner: "",
    bannerTime: 0,
    message: "",
    pitchType: "fastball",
    aim: { x: 0, z: 2.5 },
    pitch: null,
    swing: null,
    ball: null,
    fielders: defaultFielders("home"),
    holder: null,
    throw: null,
    chaseId: null,
    play: null,
    stats: {
      away: { hits: 0, hr: 0, k: 0, bb: 0 },
      home: { hits: 0, hr: 0, k: 0, bb: 0 },
    },
    winner: null,
    lastCall: "",
    continueAtBat: false,
  };
}

export function battingTeam(game) {
  return game.half === "top" ? "away" : "home";
}

export function fieldingTeam(game) {
  return game.half === "top" ? "home" : "away";
}

export function playerBatting(game) {
  return battingTeam(game) === "home";
}

export function playerFielding(game) {
  return fieldingTeam(game) === "home";
}

function resetCount(game) {
  game.balls = 0;
  game.strikes = 0;
}

function show(game, text, time = 1.15) {
  game.banner = text;
  game.bannerTime = time;
  game.lastCall = text;
}

function nextBatter(game) {
  resetCount(game);
  game.phase = "ready";
  game.pitch = null;
  game.swing = null;
  game.ball = null;
  game.holder = null;
  game.throw = null;
  game.chaseId = null;
  game.play = null;
  game.fielders = defaultFielders(fieldingTeam(game));
  game.clock = playerBatting(game) ? 0.7 : 0;
  game.continueAtBat = false;
  game.message = playerBatting(game) ? "Your at-bat" : "Your pitch";
}

function resumeAtBat(game) {
  game.phase = "ready";
  game.pitch = null;
  game.swing = null;
  game.ball = null;
  game.holder = null;
  game.throw = null;
  game.chaseId = null;
  game.play = null;
  game.continueAtBat = false;
  game.clock = playerBatting(game) ? 0.55 : 0;
  game.message = playerBatting(game) ? "Your at-bat" : "Your pitch";
}

function pausePitch(game, time = 0.85) {
  game.continueAtBat = true;
  game.phase = "between";
  game.clock = time;
}

function scoreRunner(game) {
  const team = battingTeam(game);
  game.score[team] += 1;
}

function forceAdvance(game, walk = false) {
  const runner = { speed: 23, from: 0 };
  if (walk) {
    if (game.bases[0] && game.bases[1] && game.bases[2]) {
      scoreRunner(game);
    }
    if (game.bases[0] && game.bases[1]) game.bases[2] = game.bases[1];
    if (game.bases[0]) game.bases[1] = game.bases[0];
    game.bases[0] = runner;
    return;
  }
}

function clearHalf(game) {
  game.outs = 0;
  resetCount(game);
  game.bases = [null, null, null];
  if (game.half === "top") {
    if (game.inning >= game.innings && game.score.home > game.score.away) {
      endGame(game);
      return;
    }
    game.half = "bottom";
  } else {
    game.half = "top";
    game.inning += 1;
  }
  if (game.inning > game.innings) {
    if (game.score.home !== game.score.away) {
      endGame(game);
      return;
    }
  }
  if (game.half === "bottom" && game.inning >= game.innings && game.score.home > game.score.away) {
    endGame(game);
    return;
  }
  show(game, game.half === "top" ? `Top ${game.inning}` : `Bottom ${game.inning}`, 1.4);
  nextBatter(game);
}

function endGame(game) {
  game.phase = "over";
  if (game.score.home > game.score.away) game.winner = "home";
  else if (game.score.away > game.score.home) game.winner = "away";
  else game.winner = "tie";
}

function recordOut(game, label) {
  game.outs += 1;
  game.continueAtBat = false;
  show(game, label);
  if (game.outs >= 3) {
    game.phase = "between";
    game.clock = 1.5;
    show(game, "Three outs", 1.4);
    return;
  }
  game.phase = "between";
  game.clock = 1.15;
}

function afterLivePlay(game) {
  if (game.phase === "over" || game.outs >= 3) return;
  if (game.half === "bottom" && game.inning >= game.innings && game.score.home > game.score.away) {
    endGame(game);
    return;
  }
  game.continueAtBat = false;
  game.phase = "between";
  game.clock = 1.2;
}

export function setPitchType(game, type) {
  if (PITCHES[type]) game.pitchType = type;
}

export function setAim(game, x, z) {
  game.aim.x = clamp(x, -1.6, 1.6);
  game.aim.z = clamp(z, 1.1, 4.1);
}

export function startPitch(game, options = {}) {
  if (game.phase !== "ready") return false;
  const type = options.type || game.pitchType;
  const spec = PITCHES[type];
  const wild = options.wild ?? (playerFielding(game) ? 0.08 : 0.18);
  const targetX = (options.x ?? game.aim.x) + rand(-wild, wild);
  const targetZ = (options.z ?? game.aim.z) + rand(-wild, wild);
  game.pitch = {
    type,
    spec,
    t: 0,
    duration: spec.time,
    targetX,
    targetZ,
    x: 0,
    y: FIELD.mound,
    z: 4.4,
    released: true,
  };
  game.swing = null;
  game.phase = "pitch";
  game.message = spec.name;
  return true;
}

export function queueSwing(game, input = {}) {
  if (game.phase !== "pitch" || game.swing) return false;
  game.swing = {
    at: game.pitch.t,
    lift: clamp(input.lift ?? 0, -1, 1),
    spray: clamp(input.spray ?? 0, -1, 1),
    power: input.power ?? 0.72,
  };
  return true;
}

function inZone(pitch) {
  return Math.abs(pitch.targetX) <= 0.83 && pitch.targetZ >= 1.55 && pitch.targetZ <= 3.55;
}

function pitchPoint(pitch, t) {
  const u = clamp(t / pitch.duration, 0, 1);
  const ease = u * u * (3 - 2 * u);
  const br = Math.max(0, u - 0.55) / 0.45;
  return {
    x: lerp(0, pitch.targetX, ease) + pitch.spec.breakX * br * br,
    y: lerp(FIELD.mound, 1.2, u),
    z: lerp(4.4, pitch.targetZ, ease) + pitch.spec.breakZ * br * br,
  };
}

function resolvePitchEnd(game) {
  const swung = Boolean(game.swing);
  const zone = inZone(game.pitch);
  if (!swung) {
    if (zone) {
      game.strikes += 1;
      show(game, "Called strike");
      if (game.strikes >= 3) {
        game.stats[battingTeam(game)].k += 1;
        recordOut(game, "Strikeout");
        return;
      }
    } else {
      game.balls += 1;
      show(game, "Ball");
      if (game.balls >= 4) {
        game.stats[battingTeam(game)].bb += 1;
        forceAdvance(game, true);
        show(game, "Walk");
        afterLivePlay(game);
        return;
      }
    }
    pausePitch(game, 0.85);
    return;
  }

  const late = game.swing.at - game.pitch.duration;
  const timing = Math.abs(late);
  const point = pitchPoint(game.pitch, game.pitch.duration);
  const heightMiss = Math.abs((game.swing.lift * 0.7 + 2.5) - point.z);
  const sideMiss = Math.abs(point.x) * 0.35;
  if (timing > 0.2 || heightMiss > 1.45) {
    game.strikes += 1;
    show(game, "Swing and a miss");
    if (game.strikes >= 3) {
      game.stats[battingTeam(game)].k += 1;
      recordOut(game, "Strikeout");
      return;
    }
    pausePitch(game, 0.85);
    return;
  }

  const quality = clamp(1 - timing / 0.2 - heightMiss * 0.18 - sideMiss * 0.12, 0.08, 1);
  const foulChance = quality < 0.38 || Math.abs(late) > 0.11;
  if (foulChance && Math.random() < 0.55) {
    if (game.strikes < 2) game.strikes += 1;
    show(game, "Foul ball");
    pausePitch(game, 0.9);
    return;
  }

  launchBall(game, quality, late, point);
}

function launchBall(game, quality, late, point) {
  const spray = clamp(game.swing.spray * 0.7 + late * 4.2 + point.x * 0.25, -1, 1);
  const lift = clamp(0.18 + game.swing.lift * 0.55 + (2.6 - point.z) * 0.12 + rand(-0.08, 0.08), -0.15, 0.95);
  const exit = 48 + quality * 62 + game.swing.power * 10;
  const angle = spray * 0.72;
  const speed = exit * 1.467;
  const vz = 8 + lift * 78 + quality * 10;
  game.ball = {
    x: point.x * 0.4,
    y: 1.4,
    z: Math.max(1.2, point.z),
    vx: Math.sin(angle) * speed * 0.92,
    vy: Math.cos(angle) * speed * 0.92,
    vz,
    live: true,
    trail: [],
    grounded: false,
    fairKnown: false,
  };
  game.phase = "inplay";
  game.play = {
    quality,
    hang: 0,
    decided: false,
    result: "",
    runnerIntent: [true, true, true],
    batterSafe: false,
  };
  game.message = quality > 0.82 ? "Squared up" : "In play";
  show(game, quality > 0.86 ? "Crushed" : "In play", 0.7);
}

function nearestFielder(game, x, y) {
  let best = game.fielders[0];
  let bestDist = Infinity;
  for (const fielder of game.fielders) {
    const d = dist(fielder.x, fielder.y, x, y);
    if (d < bestDist) {
      best = fielder;
      bestDist = d;
    }
  }
  return best;
}

function moveToward(fielder, x, y, dt) {
  const d = dist(fielder.x, fielder.y, x, y);
  if (d < 0.4) return true;
  const step = Math.min(d, fielder.speed * dt);
  const n = norm(x - fielder.x, y - fielder.y);
  fielder.x += n.x * step;
  fielder.y += n.y * step;
  return d - step < 1.6;
}

function predictLanding(ball) {
  let x = ball.x;
  let y = ball.y;
  let z = ball.z;
  let vx = ball.vx;
  let vy = ball.vy;
  let vz = ball.vz;
  for (let i = 0; i < 240; i += 1) {
    vz -= 32.2 * 0.03;
    x += vx * 0.03;
    y += vy * 0.03;
    z += vz * 0.03;
    vx *= 0.995;
    vy *= 0.995;
    if (z <= 0) return { x, y };
  }
  return { x, y };
}

function updateBall(game, dt) {
  const ball = game.ball;
  if (!ball || !ball.live) return;
  ball.vz -= 32.2 * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vx *= 1 - 0.08 * dt;
  ball.vy *= 1 - 0.08 * dt;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 18) ball.trail.shift();

  const fence = fenceDistance(ball.x, ball.y);
  const range = Math.hypot(ball.x, ball.y);
  if (ball.y > 12 && ball.z < 9 && !isFair(ball.x, ball.y)) {
    ball.live = false;
    if (game.strikes < 2) game.strikes += 1;
    show(game, "Foul ball");
    pausePitch(game, 0.95);
    return;
  }

  if (range >= fence && ball.z > 8 && isFair(ball.x, Math.max(ball.y, 1))) {
    ball.live = false;
    homeRun(game);
    return;
  }
  if (range >= fence + 2) {
    ball.vx *= 0.2;
    ball.vy *= 0.2;
    ball.x *= (fence - 1) / range;
    ball.y *= (fence - 1) / range;
  }

  if (ball.z <= 0) {
    ball.z = 0;
    if (Math.abs(ball.vz) > 8) {
      ball.vz *= -0.38;
      ball.vx *= 0.72;
      ball.vy *= 0.72;
    } else {
      ball.vz = 0;
      ball.vx *= 1 - 1.8 * dt;
      ball.vy *= 1 - 1.8 * dt;
      ball.grounded = true;
    }
  }

  if (game.play) game.play.hang += dt;
}

function homeRun(game) {
  const team = battingTeam(game);
  game.stats[team].hr += 1;
  game.stats[team].hits += 1;
  let runs = 1;
  for (const runner of game.bases) if (runner) runs += 1;
  game.score[team] += runs;
  game.bases = [null, null, null];
  show(game, runs > 1 ? `${runs}-run homer` : "Home run", 1.6);
  afterLivePlay(game);
}

function catchBall(game, fielder) {
  const caughtAir = Boolean(game.ball && !game.ball.grounded && game.play && game.play.hang > 0.4);
  fielder.hasBall = true;
  game.holder = fielder.id;
  game.ball.live = false;
  game.ball.x = fielder.x;
  game.ball.y = fielder.y;
  game.ball.z = 3;
  if (caughtAir && isFair(fielder.x, Math.max(fielder.y, 12))) {
    flyOut(game, fielder);
    return;
  }
  game.chaseId = null;
  game.message = playerFielding(game) ? "Tap a base to throw" : "Fielded";
  game.clock = 0.4;
}

function flyOut(game, fielder) {
  const tag = game.bases[2] && game.outs < 2 && ["LF", "CF", "RF"].includes(fielder.role);
  if (tag) {
    scoreRunner(game);
    game.bases[2] = null;
    show(game, "Sacrifice fly", 1.3);
  }
  recordOut(game, tag ? "Caught, runner scores" : "Fly out");
}

function bagPos(index) {
  if (index === 1) return FIELD.first;
  if (index === 2) return FIELD.second;
  if (index === 3) return FIELD.third;
  return FIELD.home;
}

export function throwToBase(game, base) {
  if (game.phase !== "inplay" || !game.holder || game.throw) return false;
  const fielder = game.fielders.find((item) => item.id === game.holder);
  if (!fielder) return false;
  const target = bagPos(base);
  fielder.hasBall = false;
  game.holder = null;
  game.message = "";
  game.throw = {
    from: fielder.id,
    base,
    t: 0,
    duration: clamp(dist(fielder.x, fielder.y, target.x, target.y) / 115, 0.28, 1.15),
    x: fielder.x,
    y: fielder.y,
    z: 4,
  };
  return true;
}

function chooseThrow(game) {
  if (game.bases[1] && game.outs < 2) return 3;
  if (game.bases[0]) return 2;
  return 1;
}

function resolveThrow(game) {
  const thrown = game.throw;
  game.throw = null;
  const cover = game.fielders.find((fielder) => {
    if (thrown.base === 1) return fielder.role === "1B";
    if (thrown.base === 2) return fielder.role === "2B" || fielder.role === "SS";
    if (thrown.base === 3) return fielder.role === "3B";
    return fielder.role === "C";
  });
  if (cover) {
    cover.hasBall = true;
    game.holder = cover.id;
  }

  if (thrown.base === 1) {
    const quality = game.play?.quality ?? 0.5;
    const beatThrow = (game.play?.hang ?? 9) > 4.15 - quality * 0.35 || quality > 0.84;
    if (beatThrow) {
      awardHit(game, 1);
      return;
    }
    recordOut(game, "Out at first");
    if (game.outs < 3) advanceOnThrow(game, 1);
    return;
  }

  if (thrown.base === 2 && game.bases[0]) {
    game.bases[0] = null;
    recordOut(game, "Force at second");
    if (game.outs < 3) placeBatter(game, 1);
    return;
  }

  if (thrown.base === 3 && game.bases[1]) {
    game.bases[1] = null;
    recordOut(game, "Out at third");
    if (game.outs < 3) advanceOnThrow(game, 3);
    return;
  }

  if (thrown.base === 4 && game.bases[2]) {
    game.bases[2] = null;
    recordOut(game, "Out at home");
    return;
  }

  settleHit(game, thrown.base);
}

function placeBatter(game, bag) {
  if (bag >= 4) {
    scoreRunner(game);
    return;
  }
  game.bases[bag - 1] = { speed: 23 };
}

function advanceOnThrow(game, base) {
  if (base === 1) {
    if (game.bases[2]) {
      scoreRunner(game);
      game.bases[2] = null;
    }
    if (game.bases[1]) {
      game.bases[2] = game.bases[1];
      game.bases[1] = null;
    }
    if (game.bases[0]) {
      game.bases[1] = game.bases[0];
      game.bases[0] = null;
    }
  }
}

function settleHit(game, thrownBase) {
  const quality = game.play?.quality ?? 0.5;
  const deep = Math.hypot(game.ball?.x ?? 0, game.ball?.y ?? 0);
  let bags = 1;
  if (quality > 0.7 && deep > 180) bags = 2;
  if (quality > 0.88 && deep > 250) bags = 3;
  if (thrownBase && thrownBase !== 1 && quality < 0.55) bags = 1;
  awardHit(game, bags);
}

function awardHit(game, bags) {
  const team = battingTeam(game);
  game.stats[team].hits += 1;
  for (let i = 2; i >= 0; i -= 1) {
    if (!game.bases[i]) continue;
    const dest = i + 1 + bags;
    game.bases[i] = null;
    if (dest >= 4) scoreRunner(game);
    else game.bases[dest - 1] = { speed: 23 };
  }
  if (bags >= 4) scoreRunner(game);
  else game.bases[bags - 1] = { speed: 23 };
  const names = ["", "Single", "Double", "Triple"];
  show(game, names[bags] || "Hit", 1.2);
  afterLivePlay(game);
}

export function sendRunners(game) {
  if (!game.play) return;
  game.play.runnerIntent = [true, true, true];
}

export function holdRunners(game) {
  if (!game.play) return;
  game.play.runnerIntent = [false, false, false];
}

function updateFielders(game, dt) {
  if (!game.ball) return;
  if (game.holder || game.throw) {
    for (const fielder of game.fielders) {
      if (fielder.role === "1B") moveToward(fielder, FIELD.first.x, FIELD.first.y, dt);
      if (fielder.role === "C") moveToward(fielder, 0, -2, dt);
    }
    return;
  }

  const target = game.ball.z > 6 || !game.ball.grounded ? predictLanding(game.ball) : game.ball;
  const chaser = nearestFielder(game, target.x, target.y);
  game.chaseId = chaser.id;
  for (const fielder of game.fielders) {
    if (fielder.id === chaser.id) {
      const nearBall = dist(fielder.x, fielder.y, game.ball.x, game.ball.y) < 16;
      const dest = game.ball.grounded || nearBall ? game.ball : target;
      const arrived = moveToward(fielder, dest.x, dest.y, dt);
      const reach = fielder.role === "LF" || fielder.role === "CF" || fielder.role === "RF" ? 10 : 7.2;
      const close = dist(fielder.x, fielder.y, game.ball.x, game.ball.y) < reach;
      const catchable = game.ball.z < 13;
      if ((arrived || close) && catchable) {
        catchBall(game, fielder);
        return;
      }
    } else if (fielder.role === "1B") {
      moveToward(fielder, FIELD.first.x + 4, FIELD.first.y, dt * 0.7);
    }
  }
}

function updateThrow(game, dt) {
  if (!game.throw) return;
  game.throw.t += dt;
  const u = clamp(game.throw.t / game.throw.duration, 0, 1);
  const target = bagPos(game.throw.base);
  const start = game.fielders.find((item) => item.id === game.throw.from);
  game.throw.x = lerp(start.x, target.x, u);
  game.throw.y = lerp(start.y, target.y, u);
  game.throw.z = 4 + Math.sin(u * Math.PI) * 8;
  if (u >= 1) resolveThrow(game);
}

export function updateGame(game, dt) {
  game.clock = Math.max(0, game.clock - dt);
  if (game.bannerTime > 0) {
    game.bannerTime -= dt;
    if (game.bannerTime <= 0) game.banner = "";
  }
  if (game.phase === "over" || game.phase === "menu") return game;

  if (game.phase === "between") {
    if (game.clock <= 0) {
      if (game.outs >= 3) clearHalf(game);
      else if (game.continueAtBat) resumeAtBat(game);
      else nextBatter(game);
    }
    return game;
  }

  if (game.phase === "ready" && !playerFielding(game) && game.clock <= 0) {
    const types = ["fastball", "fastball", "curve", "slider", "change"];
    const type = types[(Math.random() * types.length) | 0];
    const chase = Math.random() < 0.28;
    startPitch(game, {
      type,
      x: chase ? rand(-1.5, 1.5) : rand(-0.7, 0.7),
      z: chase ? rand(1.2, 4) : rand(1.8, 3.4),
      wild: 0.12,
    });
    game.clock = 99;
  }

  if (game.phase === "ready" && playerFielding(game)) {
    game.message = "Pick a pitch and throw";
  }

  if (game.phase === "pitch" && game.pitch) {
    game.pitch.t += dt;
    const point = pitchPoint(game.pitch, game.pitch.t);
    game.pitch.x = point.x;
    game.pitch.y = point.y;
    game.pitch.z = point.z;
    if (!playerBatting(game) && !game.swing && game.pitch.t > game.pitch.duration - 0.05) {
      const zone = inZone(game.pitch);
      if (zone && Math.random() < 0.58) {
        queueSwing(game, { lift: rand(-0.25, 0.4), spray: rand(-0.35, 0.35), power: rand(0.5, 0.9) });
      } else if (!zone && Math.random() < 0.1) {
        queueSwing(game, { lift: rand(-0.6, 0.6), spray: rand(-0.5, 0.5), power: 0.4 });
      }
    }
    if (game.pitch.t >= game.pitch.duration + 0.05) resolvePitchEnd(game);
  }

  if (game.phase === "inplay") {
    updateBall(game, dt);
    if (game.phase !== "inplay") return game;
    updateFielders(game, dt);
    updateThrow(game, dt);
    if (game.holder && !playerFielding(game) && !game.throw && game.clock <= 0) {
      throwToBase(game, chooseThrow(game));
    }
    if (game.holder && playerFielding(game) && !game.throw) {
      game.play.holdTime = (game.play.holdTime || 0) + dt;
      if (game.play.holdTime > 2.4) throwToBase(game, chooseThrow(game));
    }
    if (game.ball && game.ball.live && game.play.hang > 8) {
      game.ball.live = false;
      awardHit(game, 2);
    }
  }

  return game;
}

export function pitchInZone(game) {
  return game.pitch ? inZone(game.pitch) : false;
}

export function snapshotPitch(pitch, t = pitch.t) {
  return pitchPoint(pitch, t);
}
