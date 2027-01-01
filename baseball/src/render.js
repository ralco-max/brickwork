import { FIELD } from "./sim.js";
import { clamp, lerp } from "./math.js";

function projectField(x, y, w, h) {
  const depth = clamp((y + 16) / 420, 0, 1.12);
  const scale = lerp(1.2, 0.34, depth);
  return {
    x: w * 0.5 + x * scale * (w / 250),
    y: h * 0.8 - depth * h * 0.52,
    s: scale,
  };
}

function projectPlate(x, y, z, w, h) {
  const depth = clamp((y + 8) / 78, 0, 1);
  const scale = lerp(1.7, 0.5, depth);
  return {
    x: w * 0.5 + x * scale * (w / 15),
    y: h * 0.68 - depth * h * 0.34 - z * scale * (h / 88),
    s: scale,
  };
}

function strikeZone(w, h) {
  return {
    x: w * 0.5,
    y: h * 0.46,
    w: Math.min(w * 0.28, 150),
    h: Math.min(h * 0.2, 168),
  };
}

function drawSky(ctx, w, h, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.55);
  sky.addColorStop(0, "#06101f");
  sky.addColorStop(0.55, "#14345c");
  sky.addColorStop(1, "#1d4d3c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#f4f1e6";
  for (let i = 0; i < 36; i += 1) {
    const x = (i * 89) % w;
    const y = 14 + ((i * 47) % Math.floor(h * 0.22));
    ctx.globalAlpha = 0.2 + (i % 4) * 0.12;
    ctx.fillRect(x, y + Math.sin(time + i) * 0.4, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
}

function drawLights(ctx, w, h) {
  for (const spot of [0.14, 0.36, 0.64, 0.86]) {
    const x = w * spot;
    const glow = ctx.createRadialGradient(x, h * 0.12, 6, x, h * 0.24, h * 0.3);
    glow.addColorStop(0, "rgba(255, 236, 186, 0.34)");
    glow.addColorStop(1, "rgba(255, 236, 186, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h * 0.55);
    ctx.fillStyle = "#efe0b0";
    ctx.fillRect(x - 12, h * 0.1, 24, 7);
    ctx.fillStyle = "#2a3340";
    ctx.fillRect(x - 2, h * 0.1, 4, h * 0.08);
  }
}

function drawCrowd(ctx, w, h, time, cheer) {
  ctx.fillStyle = "#0b1726";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.3);
  ctx.quadraticCurveTo(w * 0.5, h * 0.2, w, h * 0.3);
  ctx.lineTo(w, h * 0.4);
  ctx.quadraticCurveTo(w * 0.5, h * 0.28, 0, h * 0.4);
  ctx.fill();

  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 48; i += 1) {
      const x = (i / 48) * w + (row % 2) * 4;
      const y = h * (0.3 + row * 0.018) + Math.sin(i + row) * 3 + (cheer ? Math.sin(time * 11 + i) * 2.2 : 0);
      ctx.fillStyle = (i + row) % 3 === 0 ? "#e0c56a" : (i + row) % 3 === 1 ? "#c45345" : "#d5dee8";
      ctx.fillRect(x, y, 3.2, 4.4);
    }
  }
}

function drawPerson(ctx, x, y, scale, colors, pose = "stand") {
  const s = 13 * scale;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.95, s * 0.72, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = colors.pants;
  ctx.lineWidth = Math.max(2.2, s * 0.22);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - s * 0.16, y + s * 0.18);
  ctx.lineTo(x - s * 0.22, y + s * 0.88);
  ctx.moveTo(x + s * 0.16, y + s * 0.18);
  ctx.lineTo(x + s * 0.24, y + s * 0.88);
  ctx.stroke();

  ctx.fillStyle = colors.jersey;
  ctx.fillRect(x - s * 0.4, y - s * 0.42, s * 0.8, s * 0.68);

  ctx.strokeStyle = colors.jersey;
  ctx.lineWidth = Math.max(2, s * 0.18);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.34, y - s * 0.18);
  ctx.lineTo(x - s * 0.62, y + s * 0.12);
  ctx.moveTo(x + s * 0.34, y - s * 0.18);
  ctx.lineTo(x + (pose === "bat" ? s * 0.2 : s * 0.62), y + (pose === "bat" ? -s * 0.05 : s * 0.12));
  ctx.stroke();

  ctx.fillStyle = colors.skin;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.68, s * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.cap;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.78, s * 0.3, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(x - s * 0.02, y - s * 0.82, s * 0.48, s * 0.1);

  if (pose === "bat") {
    ctx.strokeStyle = "#e0bc84";
    ctx.lineWidth = Math.max(2.4, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.18, y - s * 0.08);
    ctx.lineTo(x + s * 1.15, y - s * 1.05);
    ctx.stroke();
  }
}

function teamColors(team) {
  if (team === "home") {
    return { jersey: "#e7f1f8", pants: "#e7f1f8", cap: "#123a6b", skin: "#d2a078" };
  }
  return { jersey: "#9d2433", pants: "#efe8db", cap: "#9d2433", skin: "#c48a62" };
}

function drawBall(ctx, x, y, r) {
  ctx.fillStyle = "#fbf7ef";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c4452d";
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.beginPath();
  ctx.arc(x - r * 0.15, y, r * 0.72, -0.9, 0.9);
  ctx.stroke();
}

function drawDiamond(ctx, w, h) {
  const home = projectField(0, 0, w, h);
  const first = projectField(FIELD.first.x, FIELD.first.y, w, h);
  const second = projectField(FIELD.second.x, FIELD.second.y, w, h);
  const third = projectField(FIELD.third.x, FIELD.third.y, w, h);
  const lf = projectField(-250, 250, w, h);
  const cf = projectField(0, 400, w, h);
  const rf = projectField(250, 250, w, h);

  const grass = ctx.createLinearGradient(0, h * 0.34, 0, h);
  grass.addColorStop(0, "#1d7a42");
  grass.addColorStop(1, "#145c32");
  ctx.fillStyle = grass;
  ctx.fillRect(0, h * 0.34, w, h * 0.66);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lf.x, lf.y);
  ctx.quadraticCurveTo(cf.x, cf.y, rf.x, rf.y);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 14; i += 1) {
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
    ctx.fillRect(0, h * 0.34 + i * 26, w, 26);
  }
  ctx.restore();

  ctx.fillStyle = "#c08a52";
  ctx.beginPath();
  ctx.moveTo(home.x, home.y + 12);
  ctx.lineTo(first.x + 22, first.y + 4);
  ctx.lineTo(second.x, second.y - 18);
  ctx.lineTo(third.x - 22, third.y + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1f7d44";
  ctx.beginPath();
  ctx.moveTo(home.x, home.y - 6);
  ctx.lineTo(first.x - 12, first.y + 6);
  ctx.lineTo(second.x, second.y + 16);
  ctx.lineTo(third.x + 12, third.y + 6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(248,244,234,0.9)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(home.x, home.y);
  ctx.lineTo(first.x, first.y);
  ctx.lineTo(second.x, second.y);
  ctx.lineTo(third.x, third.y);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(home.x, home.y);
  ctx.lineTo(lf.x, lf.y);
  ctx.moveTo(home.x, home.y);
  ctx.lineTo(rf.x, rf.y);
  ctx.stroke();

  for (const bag of [first, second, third]) {
    ctx.fillStyle = "#f7f2e8";
    ctx.fillRect(bag.x - 6, bag.y - 6, 12, 12);
  }

  const mound = projectField(0, 60.5, w, h);
  ctx.fillStyle = "#c9965c";
  ctx.beginPath();
  ctx.ellipse(mound.x, mound.y, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#d8c49a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(lf.x, lf.y);
  ctx.quadraticCurveTo(cf.x, cf.y - 10, rf.x, rf.y);
  ctx.stroke();
}

function drawPlateView(ctx, game, w, h) {
  const grass = ctx.createLinearGradient(0, h * 0.34, 0, h);
  grass.addColorStop(0, "#1c7840");
  grass.addColorStop(1, "#146338");
  ctx.fillStyle = grass;
  ctx.fillRect(0, h * 0.34, w, h * 0.66);

  const dirt = projectPlate(0, 2, 0, w, h);
  ctx.fillStyle = "#c08a52";
  ctx.beginPath();
  ctx.ellipse(dirt.x, dirt.y + 10, Math.min(w * 0.34, 160), Math.min(h * 0.07, 42), 0, 0, Math.PI * 2);
  ctx.fill();

  const mound = projectPlate(0, 60.5, 0, w, h);
  ctx.fillStyle = "#c9965c";
  ctx.beginPath();
  ctx.ellipse(mound.x, mound.y + 10, 40, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  const fielding = game.half === "top" ? "home" : "away";
  const batting = game.half === "top" ? "away" : "home";
  const pitcher = projectPlate(0, 60.5, 0, w, h);
  drawPerson(ctx, pitcher.x, pitcher.y, pitcher.s * 1.15, teamColors(fielding));

  const batter = projectPlate(-1.8, 1.2, 0, w, h);
  drawPerson(ctx, batter.x, batter.y, 1.85, teamColors(batting), "bat");

  const catcher = projectPlate(0.15, -3.2, 0, w, h);
  drawPerson(ctx, catcher.x, catcher.y + 8, 1.35, teamColors(fielding));

  const zone = strikeZone(w, h);
  ctx.fillStyle = "rgba(7, 18, 14, 0.18)";
  ctx.fillRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h);
  ctx.strokeStyle = "rgba(244,239,228,0.8)";
  ctx.lineWidth = 2;
  ctx.strokeRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h);
  ctx.strokeStyle = "rgba(244,239,228,0.28)";
  ctx.beginPath();
  ctx.moveTo(zone.x, zone.y - zone.h / 2);
  ctx.lineTo(zone.x, zone.y + zone.h / 2);
  ctx.moveTo(zone.x - zone.w / 2, zone.y);
  ctx.lineTo(zone.x + zone.w / 2, zone.y);
  ctx.stroke();

  if (game.phase === "ready" && game.half === "top") {
    const aimX = zone.x + game.aim.x * (zone.w / 2.1);
    const aimY = zone.y + (2.5 - game.aim.z) * (zone.h / 2.5);
    ctx.strokeStyle = "#e2b657";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(aimX, aimY, 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (game.pitch) {
    const p = projectPlate(game.pitch.x, game.pitch.y, game.pitch.z, w, h);
    const size = 6 + (1 - game.pitch.y / 62) * 10;
    ctx.globalAlpha = 0.28;
    drawBall(ctx, p.x, p.y + 8, size * 0.7);
    ctx.globalAlpha = 1;
    drawBall(ctx, p.x, p.y, size);
  }
}

function drawFieldActors(ctx, game, w, h) {
  const batting = game.half === "top" ? "away" : "home";
  const fielding = game.half === "top" ? "home" : "away";

  for (const fielder of game.fielders) {
    const p = projectField(fielder.x, fielder.y, w, h);
    drawPerson(ctx, p.x, p.y, p.s * 1.35, teamColors(fielding));
    if (game.chaseId === fielder.id) {
      ctx.strokeStyle = "#e2b657";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 6, 14 * p.s, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const bags = [FIELD.first, FIELD.second, FIELD.third];
  game.bases.forEach((runner, index) => {
    if (!runner) return;
    const bag = bags[index];
    const p = projectField(bag.x, bag.y, w, h);
    drawPerson(ctx, p.x + 10, p.y, p.s * 1.3, teamColors(batting));
  });

  if (game.ball) {
    for (let i = 0; i < game.ball.trail.length; i += 1) {
      const t = game.ball.trail[i];
      const p = projectField(t.x, t.y, w, h);
      ctx.globalAlpha = (i / game.ball.trail.length) * 0.45;
      drawBall(ctx, p.x, p.y - t.z * p.s * 0.42, 3.2);
    }
    ctx.globalAlpha = 1;
    const p = projectField(game.ball.x, game.ball.y, w, h);
    drawBall(ctx, p.x, p.y - game.ball.z * p.s * 0.42, 6 + p.s * 2);
  }

  if (game.throw) {
    const p = projectField(game.throw.x, game.throw.y, w, h);
    drawBall(ctx, p.x, p.y - game.throw.z * p.s * 0.34, 5.5);
  }
}

export function drawGame(ctx, game, view, time) {
  const w = view.w;
  const h = view.h;
  const cheer = Boolean(game.banner && /homer|single|double|triple|score/i.test(game.banner));
  drawSky(ctx, w, h, time);
  drawLights(ctx, w, h);
  drawCrowd(ctx, w, h, time, cheer);

  const plateView = game.phase === "ready" || game.phase === "pitch" || (game.phase === "between" && !game.ball);
  if (plateView) drawPlateView(ctx, game, w, h);
  else {
    drawDiamond(ctx, w, h);
    drawFieldActors(ctx, game, w, h);
  }
}

export function plateAimFromPoint(x, y, w, h) {
  const zone = strikeZone(w, h);
  return {
    x: (x - zone.x) / (zone.w / 2.1),
    z: 2.5 - (y - zone.y) / (zone.h / 2.5),
  };
}
