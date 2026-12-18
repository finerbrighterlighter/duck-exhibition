// Sound: on by default (owner, 2026-12-09); the Mute button turns it off (owner, 2026-12-18). When on, a short chime plays on each act change and a quack on a duck tap
// (the quack file comes from the optional private-assets/ folder).

const CHAPTER_FREQS = [523.25, 392.0, 587.33, 440.0]; // C5, G4, D5, A4

export class MonographAudio {
  private ctx: AudioContext | null = null;
  private quackEl: HTMLAudioElement | null = null;
  muted = false;

  /** Browsers start audio only after a tap, click or key. main.ts calls this on the first one, so the
   * chimes that scrolling plays later can sound. */
  unlock(): boolean {
    if (this.muted) return false;
    const ctx = this.ensureContext();
    if (!ctx) return true; // no Web Audio: nothing to unlock
    if (ctx.state === 'running') return true;
    ctx.resume().catch(() => {});
    // iOS Safari: a sound started inside the gesture opens the output (one silent sample).
    try {
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }
    return (ctx.state as string) === 'running';
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    return this.ctx;
  }

  private withRunning(fn: (ctx: AudioContext) => void): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => fn(ctx)).catch(() => {});
    } else {
      fn(ctx);
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    // playChapterChime resumes a suspended context itself (withRunning).
    if (!this.muted) this.playChapterChime(0);
    return this.muted;
  }

  playChapterChime(chapterIdx: number): void {
    const f0 = CHAPTER_FREQS[Math.max(0, Math.min(CHAPTER_FREQS.length - 1, chapterIdx))];
    this.withRunning((ctx) => {
      const now = ctx.currentTime;

      // Soft wooden/glass fundamental + subtle octave harmonic
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(f0, now);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(f0 * 1.5, now);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.14, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.68);
      osc2.stop(now + 0.68);
    });
  }

  playQuack(): void {
    if (this.muted) return;
    try {
      if (!this.quackEl) {
        this.quackEl = new Audio('/sounds/duck_quack.mp3');
        this.quackEl.preload = 'auto';
      }
      this.quackEl.currentTime = 0;
      this.quackEl.volume = 0.72;
      this.quackEl.play().catch(() => {});
    } catch {
      // Ignore autoplay restrictions
    }
  }
}
