import { createAudio } from "./audio.js";
import { drawGame, plateAimFromPoint } from "./render.js";
import {
  createGame,
  holdRunners,
  playerBatting,
  playerFielding,
  queueSwing,
  sendRunners,
  setAim,
  setPitchType,
  startPitch,
  throwToBase,
  updateGame,
} from "./sim.js";

const canvas = document.getElementById("field");
const ctx = canvas.getContext("2d");
const audio = createAudio();

const ui = {
  scoreboard: document.getElementById("scoreboard"),
  banner: document.getElementById("banner"),
  hint: document.getElementById("hint"),
  pitchLabel: document.getElementById("pitch-label"),
  pitchPad: document.getElementById("pitch-pad"),
  swingPad: document.getElementById("swing-pad"),
  fieldPad: document.getElementById("field-pad"),
  runPad: document.getElementById("run-pad"),
  menu: document.getElementById("menu"),
  howto: document.getElementById("howto"),
  pause: document.getElementById("pause"),
  gameover: document.getElementById("gameover"),
  scoreAway: document.getElementById("score-away"),
  scoreHome: document.getElementById("score-home"),
  inning: document.getElementById("inning-label"),
  balls: document.getElementById("balls"),
  strikes: document.getElementById("strikes"),
  outs: document.getElementById("outs"),
  diamonds: document.getElementById("base-diamonds"),
};

let game = createGame(3);
let mode = "menu";
let paused = false;
let last = performance.now();
let time = 0;
let view = { w: 1, h: 1, shake: 0 };
let pointer = null;
let lastBanner = "";

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.floor(view.w * dpr);
  canvas.height = Math.floor(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function show(el, on) {
  el.hidden = !on;
}

function syncHud() {
  const playing = mode === "play" || mode === "pause";
  show(ui.scoreboard, playing || mode === "over");
  show(ui.menu, mode === "menu");
  show(ui.howto, mode === "howto");
  show(ui.pause, mode === "pause");
  show(ui.gameover, mode === "over");

  ui.scoreAway.textContent = String(game.score.away);
  ui.scoreHome.textContent = String(game.score.home);
  ui.inning.textContent = `${game.half === "top" ? "TOP" : "BOT"} ${game.inning}`;
  ui.balls.textContent = String(game.balls);
  ui.strikes.textContent = String(game.strikes);
  ui.outs.textContent = String(game.outs);
  ui.diamonds.querySelectorAll("span").forEach((node) => {
    const base = Number(node.dataset.base);
    node.classList.toggle("on", Boolean(game.bases[base - 1]));
  });

  const live = mode === "play";
  const pitching = live && playerFielding(game) && game.phase === "ready";
  const batting = live && playerBatting(game) && (game.phase === "ready" || game.phase === "pitch");
  const fielding = live && playerFielding(game) && game.phase === "inplay" && game.holder;
  const running = live && playerBatting(game) && game.phase === "inplay";
  show(ui.pitchPad, pitching);
  show(ui.swingPad, batting);
  show(ui.fieldPad, fielding);
  show(ui.runPad, running);

  const padOpen = pitching || batting || fielding || running;
  ui.hint.hidden = mode !== "play" || !game.message || padOpen || game.phase === "pitch" || game.phase === "between";
  ui.hint.textContent = game.message || "";
  ui.banner.hidden = mode !== "play" || !game.banner;
  ui.banner.textContent = game.banner || "";
  const showPitch = mode === "play" && game.phase === "pitch" && game.pitch && !game.banner;
  ui.pitchLabel.hidden = !showPitch;
  ui.pitchLabel.textContent = showPitch ? game.pitch.spec.name : "";

  if (game.banner && game.banner !== lastBanner) {
    lastBanner = game.banner;
    audio.call();
    if (/homer|single|double|triple|score|walk/i.test(game.banner)) audio.score();
    if (/crushed|in play/i.test(game.banner)) {
      audio.crack();
      view.shake = 0.18;
    }
  }
  if (!game.banner) lastBanner = "";

  if (game.phase === "over") {
    mode = "over";
    const home = game.score.home;
    const away = game.score.away;
    document.getElementById("result-title").textContent =
      game.winner === "home" ? "Harbor wins" : game.winner === "away" ? "Ridge wins" : "Tie game";
    document.getElementById("result-line").textContent = `Harbor ${home}  ·  Ridge ${away}`;
    document.getElementById("result-stats").textContent =
      `Harbor ${game.stats.home.hits} hits, ${game.stats.home.hr} HR · Ridge ${game.stats.away.hits} hits, ${game.stats.away.hr} HR`;
    show(ui.gameover, true);
    show(ui.scoreboard, true);
  }
}

function startGame() {
  const innings = Number(document.getElementById("innings-select").value) || 3;
  game = createGame(innings);
  game.clock = 0.8;
  mode = "play";
  paused = false;
  audio.unlock();
  syncHud();
}

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  if (mode === "play" && !paused) updateGame(game, dt);
  if (mode === "menu") {
    game.phase = "ready";
    game.half = "bottom";
  }
  ctx.clearRect(0, 0, view.w, view.h);
  drawGame(ctx, game, view, time);
  if (mode === "play" || mode === "pause") syncHud();
  requestAnimationFrame(frame);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

canvas.addEventListener("pointerdown", (event) => {
  if (mode !== "play") return;
  canvas.setPointerCapture(event.pointerId);
  const point = canvasPoint(event);
  pointer = { ...point, x0: point.x, y0: point.y, t: performance.now() };
  if (playerFielding(game) && game.phase === "ready") {
    const aim = plateAimFromPoint(point.x, point.y, view.w, view.h);
    setAim(game, aim.x, aim.z);
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (!pointer || mode !== "play") return;
  const point = canvasPoint(event);
  pointer.x = point.x;
  pointer.y = point.y;
  if (playerFielding(game) && game.phase === "ready") {
    const aim = plateAimFromPoint(point.x, point.y, view.w, view.h);
    setAim(game, aim.x, aim.z);
  }
});

canvas.addEventListener("pointerup", (event) => {
  if (!pointer || mode !== "play") return;
  const point = canvasPoint(event);
  const dx = point.x - pointer.x0;
  const dy = point.y - pointer.y0;
  const dist = Math.hypot(dx, dy);
  if (playerBatting(game) && (game.phase === "pitch" || game.phase === "ready")) {
    if (game.phase === "ready") {
      pointer = null;
      return;
    }
    queueSwing(game, {
      lift: dist > 24 ? clampLift(-dy / 80) : 0,
      spray: dist > 24 ? dx / 90 : 0,
      power: dist > 40 ? 0.9 : 0.7,
    });
    audio.swing();
  }
  pointer = null;
});

function clampLift(value) {
  return Math.max(-1, Math.min(1, value));
}

document.getElementById("play-btn").addEventListener("click", startGame);
document.getElementById("again-btn").addEventListener("click", startGame);
document.getElementById("howto-btn").addEventListener("click", () => {
  mode = "howto";
  syncHud();
});
document.getElementById("howto-close").addEventListener("click", () => {
  mode = "menu";
  syncHud();
});
document.getElementById("pause-btn").addEventListener("click", () => {
  paused = true;
  mode = "pause";
  syncHud();
});
document.getElementById("resume-btn").addEventListener("click", () => {
  paused = false;
  mode = "play";
  syncHud();
});
document.getElementById("quit-btn").addEventListener("click", () => {
  mode = "menu";
  paused = false;
  syncHud();
});
document.getElementById("menu-btn").addEventListener("click", () => {
  mode = "menu";
  syncHud();
});
document.getElementById("throw-btn").addEventListener("click", () => {
  if (startPitch(game)) audio.pitch();
});
document.getElementById("swing-btn").addEventListener("click", () => {
  if (queueSwing(game, { lift: 0.1, spray: 0, power: 0.75 })) audio.swing();
});
document.getElementById("hold-btn").addEventListener("click", () => holdRunners(game));
document.getElementById("send-btn").addEventListener("click", () => sendRunners(game));

document.querySelectorAll("[data-pitch]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-pitch]").forEach((node) => node.classList.remove("active"));
    button.classList.add("active");
    setPitchType(game, button.dataset.pitch);
  });
});

document.querySelectorAll("[data-throw]").forEach((button) => {
  button.addEventListener("click", () => {
    throwToBase(game, Number(button.dataset.throw));
  });
});

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  if (mode !== "play") return;
  if (event.code === "Space") {
    event.preventDefault();
    if (playerBatting(game)) queueSwing(game, { lift: 0.05, spray: 0, power: 0.75 });
    if (playerFielding(game) && game.phase === "ready") startPitch(game);
  }
});

resize();
syncHud();
requestAnimationFrame(frame);
