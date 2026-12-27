import buy from '../assets/sound/buy.mp3';
import combo from '../assets/sound/combo.mp3';
import correct from '../assets/sound/correct.mp3';
import countdown from '../assets/sound/countdown.mp3';
import fanfare from '../assets/sound/fanfare.mp3';
import finish from '../assets/sound/finish.mp3';
import hit from '../assets/sound/hit.mp3';
import item from '../assets/sound/item.mp3';
import notice from '../assets/sound/notice.mp3';
import reward from '../assets/sound/reward.mp3';
import swish from '../assets/sound/swish.mp3';
import wrong from '../assets/sound/wrong.mp3';

type Synth = (ctx: AudioContext, out: AudioNode) => void;

// C5, E5, G5, C6 (bright chord)
const chime: Synth = (ctx, out) => {
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    tone(ctx, out, 'triangle', freq, i * 0.08, 0.35, 0.18);
  });
};

const low: Synth = (ctx, out) => tone(ctx, out, 'sine', 320, 0, 0.3, 0.15, 220, 0.25);

const tap: Synth = (ctx, out) => tone(ctx, out, 'sine', 600, 0, 0.06, 0.08, 800, 0.05);

const melody: Synth = (ctx, out) => {
  let at = 0;
  for (const [freq, length] of [
    [523.25, 0.12],
    [659.25, 0.12],
    [783.99, 0.12],
    [1046.5, 0.25],
    [880, 0.15],
    [1046.5, 0.4],
  ]) {
    tone(ctx, out, 'triangle', freq, at, length, 0.2);
    at += length * 0.9;
  }
};

// Each sound's file, and the synthesized sound that stands in when the file cannot be read
const SOUNDS = {
  correct: [correct, chime],
  wrong: [wrong, low],
  fanfare: [fanfare, melody],
  reward: [reward, chime],
  finish: [finish, tap],
  item: [item, tap],
  buy: [buy, chime],
  notice: [notice, tap],
  combo: [combo, chime],
  hit: [hit, chime],
  countdown: [countdown, tap],
  swish: [swish, tap],
} satisfies Record<string, [string, Synth]>;
type SoundName = keyof typeof SOUNDS;

const STORAGE_KEY = 'mykid_math_sound';

// Tests import components without a browser, where localStorage is missing, and a browser that blocks
// storage throws on reaching for it. Either way the sound starts on, or this file would stop the app from loading.
function savedSetting(): string | null {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export class SoundManager {
  private ctx: AudioContext | null = null;
  // Every sound goes through this one node, so disconnecting it silences them all
  private out: GainNode | null = null;
  private soundEnabled = savedSetting() !== 'false';
  private buffers = new Map<SoundName, AudioBuffer>();
  private loadStarted = false;
  private fanfareEnd = 0;

  constructor() {
    this.load();
  }

  public isEnabled(): boolean {
    return this.soundEnabled;
  }

  public toggleSound(): boolean {
    this.soundEnabled = !this.soundEnabled;
    try {
      localStorage.setItem(STORAGE_KEY, String(this.soundEnabled));
    } catch {
      // Full or blocked storage: the setting still holds until the page is closed
    }
    if (this.soundEnabled) this.load();
    else this.stop();
    return this.soundEnabled;
  }

  public playCorrect() {
    this.play('correct');
  }

  // Gentle 'try again'
  public playWrong() {
    this.play('wrong');
  }

  // Big win
  public playFanfare() {
    this.play('fanfare');
  }

  // Reward window. It often opens right after a win, so it stays quiet under the fanfare.
  public playReward() {
    if (this.ctx && this.ctx.currentTime < this.fanfareEnd) return;
    this.play('reward');
  }

  // Game over without a win
  public playFinish() {
    this.play('finish');
  }

  public playItem() {
    this.play('item');
  }

  public playBuy() {
    this.play('buy');
  }

  // Empty answer, or a fraction that is not in lowest terms
  public playNotice() {
    this.play('notice');
  }

  // Correct answers in a row, instead of playCorrect
  public playCombo() {
    this.play('combo');
  }

  // Hitting the boss, instead of playCorrect
  public playHit() {
    this.play('hit');
  }

  // Each of the last seconds
  public playCountdown() {
    this.play('countdown');
  }

  // Fold, unfold, erase
  public playSwish() {
    this.play('swish');
  }

  // Browsers let audio start only from a tap, so call this in one when the first sound comes from a timer
  public wake() {
    if (!this.soundEnabled || !globalThis.AudioContext) return;
    this.ctx ??= new AudioContext();
    // 'suspended' before the first tap; iOS Safari also uses 'interrupted' after leaving the page
    if (this.ctx.state !== 'running') {
      this.stop(); // or the sounds asked for while it slept would all start together
      this.ctx.resume().catch(() => {});
    }
  }

  // An offline context decodes before the first tap, when a real AudioContext may not start yet
  private load() {
    if (!this.soundEnabled || this.loadStarted || !globalThis.OfflineAudioContext) return;
    this.loadStarted = true;
    const decoder = new OfflineAudioContext(1, 1, 44100);
    for (const name of Object.keys(SOUNDS) as SoundName[]) {
      fetch(SOUNDS[name][0], { priority: 'low' })
        .then((res) => res.arrayBuffer())
        .then((data) => decoder.decodeAudioData(data))
        .then((buffer) => this.buffers.set(name, buffer))
        .catch(() => {}); // play() keeps using the synthesized sound
    }
  }

  private stop() {
    this.out?.disconnect();
    this.out = null;
    this.fanfareEnd = 0;
  }

  private play(name: SoundName) {
    this.wake();
    if (!this.soundEnabled || !this.ctx) return;
    if (!this.out) {
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
    }

    const buffer = this.buffers.get(name);
    if (name === 'fanfare') this.fanfareEnd = this.ctx.currentTime + (buffer?.duration ?? 1.1);
    if (!buffer) {
      SOUNDS[name][1](this.ctx, this.out);
      return;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.out);
    source.start();
  }
}

// One synthesized note that fades out, sliding to slideTo when it is given
function tone(
  ctx: AudioContext,
  out: AudioNode,
  type: OscillatorType,
  freq: number,
  delay: number,
  length: number,
  volume: number,
  slideTo = freq,
  slideTime = length,
) {
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(slideTo, at + slideTime);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

export const sound = new SoundManager();
