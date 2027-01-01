export function createAudio() {
  let ctx = null;
  let crowd = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    return ctx;
  }

  function tone(freq, duration, type, gain, slide) {
    const audio = ensure();
    if (!audio || muted) return;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, audio.currentTime + duration);
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duration);
  }

  function noise(duration, gain, cutoff) {
    const audio = ensure();
    if (!audio || muted) return;
    const buffer = audio.createBuffer(1, audio.sampleRate * duration, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const amp = audio.createGain();
    src.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(audio.destination);
    src.start();
  }

  return {
    unlock() {
      const audio = ensure();
      if (audio && audio.state === "suspended") audio.resume();
      this.startCrowd();
    },
    startCrowd() {
      const audio = ensure();
      if (!audio || crowd || muted) return;
      const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.35;
      const src = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const amp = audio.createGain();
      src.buffer = buffer;
      src.loop = true;
      filter.type = "bandpass";
      filter.frequency.value = 700;
      amp.gain.value = 0.03;
      src.connect(filter);
      filter.connect(amp);
      amp.connect(audio.destination);
      src.start();
      crowd = { src, amp };
    },
    cheer(amount = 0.08) {
      if (!crowd) return;
      crowd.amp.gain.cancelScheduledValues(ctx.currentTime);
      crowd.amp.gain.setValueAtTime(amount, ctx.currentTime);
      crowd.amp.gain.linearRampToValueAtTime(0.03, ctx.currentTime + 1.4);
    },
    pitch() {
      noise(0.12, 0.08, 1800);
    },
    swing() {
      noise(0.08, 0.06, 2400);
    },
    crack() {
      tone(180, 0.09, "square", 0.08, 70);
      noise(0.07, 0.12, 3200);
      this.cheer(0.09);
    },
    catchBall() {
      tone(240, 0.06, "triangle", 0.05, 140);
    },
    call() {
      tone(520, 0.08, "sine", 0.04);
    },
    score() {
      tone(392, 0.12, "triangle", 0.05);
      tone(523, 0.18, "triangle", 0.05);
      this.cheer(0.12);
    },
  };
}
