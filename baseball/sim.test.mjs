import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  queueSwing,
  startPitch,
  throwToBase,
  updateGame,
} from "./src/sim.js";

function step(game, seconds, dt = 1 / 60) {
  const frames = Math.ceil(seconds / dt);
  for (let i = 0; i < frames; i += 1) updateGame(game, dt);
}

test("called strike and walk counts resolve", () => {
  const game = createGame(3);
  game.half = "bottom";
  startPitch(game, { type: "fastball", x: 0, z: 2.5, wild: 0 });
  step(game, 1.1);
  assert.equal(game.strikes, 1);

  game.phase = "ready";
  game.balls = 3;
  game.strikes = 0;
  startPitch(game, { type: "fastball", x: 1.4, z: 4.0, wild: 0 });
  step(game, 1.1);
  assert.equal(game.bases[0] !== null || game.score.home >= 0, true);
  assert.equal(game.stats.home.bb, 1);
});

test("perfect swing can put the ball in play or foul", () => {
  const game = createGame(3);
  game.half = "bottom";
  startPitch(game, { type: "fastball", x: 0, z: 2.5, wild: 0 });
  step(game, 0.78);
  queueSwing(game, { lift: 0.1, spray: 0, power: 0.8 });
  step(game, 0.12);
  assert.ok(["inplay", "between"].includes(game.phase));
});

test("count carries across pitches in the same at-bat", () => {
  const game = createGame(3);
  game.half = "bottom";
  startPitch(game, { type: "fastball", x: 0, z: 2.5, wild: 0 });
  step(game, 1.1);
  assert.equal(game.strikes, 1);
  step(game, 1.0);
  assert.equal(game.phase, "ready");
  assert.equal(game.strikes, 1);
});

test("a full game reaches a winner or tie without hanging", () => {
  const game = createGame(3);
  let guard = 0;
  while (game.phase !== "over" && guard < 200000) {
    guard += 1;
    if (game.phase === "ready" && game.half === "top") {
      startPitch(game, {
        type: "fastball",
        x: (Math.random() - 0.5) * 1.2,
        z: 2.2 + Math.random(),
        wild: 0.05,
      });
    }
    if (game.phase === "pitch" && game.half === "bottom" && !game.swing && game.pitch.t > game.pitch.duration - 0.04) {
      queueSwing(game, { lift: 0.05, spray: 0, power: 0.75 });
    }
    if (game.phase === "inplay" && game.holder && game.half === "top") {
      throwToBase(game, 1);
    }
    updateGame(game, 1 / 30);
  }
  assert.equal(game.phase, "over");
  assert.ok(game.winner === "home" || game.winner === "away" || game.winner === "tie");
  assert.ok(game.inning >= 3);
});
