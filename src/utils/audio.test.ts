import { afterAll, beforeEach, expect, test } from 'bun:test';
import { SoundManager } from './audio';

const NAMES = [
  'Correct',
  'Wrong',
  'Fanfare',
  'Reward',
  'Finish',
  'Item',
  'Buy',
  'Notice',
  'Combo',
  'Hit',
  'Countdown',
  'Swish',
] as const;
const FILES = NAMES.map((name) => `${name.toLowerCase()}.mp3`);

class FakeNode {
  to: FakeNode | null = null;
  buffer: { file: string } | null = null;
  frequency = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  gain = this.frequency;
  connect(to: FakeNode) {
    this.to = to;
    return to;
  }
  disconnect() {
    this.to = null;
  }
  start() {
    started.push(this);
  }
  stop() {}
}

class FakeContext {
  state = 'running';
  currentTime = 0;
  destination = speakers;
  resumed = 0;
  constructor() {
    ctx = this;
  }
  createGain = () => new FakeNode();
  createOscillator = () => new FakeNode();
  createBufferSource = () => new FakeNode();
  async resume() {
    this.resumed++;
  }
}

const speakers = new FakeNode();
let ctx: FakeContext;
let started: FakeNode[];
let fetched: string[];
let online: boolean;
let saved: string | null;

// Started sounds that still reach the speakers: a file name, or 'synth'
const heard = () =>
  started
    .filter((node) => {
      let end: FakeNode | null = node;
      while (end && end !== speakers) end = end.to;
      return end;
    })
    .map((node) => node.buffer?.file ?? 'synth');

const save = (_: string, value: string) => {
  saved = value;
};

const fakes = {
  AudioContext: FakeContext,
  OfflineAudioContext: class {
    decodeAudioData = async (file: string) => ({ file, duration: 1.15 });
  },
  fetch: async (url: string) => {
    const file = url.split('/').pop() as string;
    fetched.push(file);
    if (!online) throw new Error('offline');
    return { arrayBuffer: async () => file };
  },
  localStorage: { getItem: () => saved, setItem: save },
};
// Other test files share these globals
const before = Object.keys(fakes).map(
  (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
);
afterAll(() => {
  for (const [key, descriptor] of before) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

beforeEach(() => {
  for (const [key, value] of Object.entries(fakes)) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  started = [];
  fetched = [];
  online = true;
  saved = null;
});

async function loadedSound() {
  const sound = new SoundManager();
  await Bun.sleep(0);
  return sound;
}

test('each method plays its own file', async () => {
  const sound = await loadedSound();
  expect(fetched.toSorted()).toEqual(FILES.toSorted());
  for (const [i, name] of NAMES.entries()) {
    started = [];
    if (ctx) ctx.currentTime += 10; // past the fanfare
    sound[`play${name}`]();
    expect(heard()).toEqual([FILES[i]]);
  }
});

test('every sound is synthesized when the files cannot be read', async () => {
  online = false;
  const sound = await loadedSound();
  for (const name of NAMES) {
    started = [];
    if (ctx) ctx.currentTime += 10;
    sound[`play${name}`]();
    expect(new Set(heard())).toEqual(new Set(['synth']));
  }
});

test('a saved off setting downloads and plays nothing until it is turned on', async () => {
  saved = 'false';
  const sound = await loadedSound();
  expect(sound.isEnabled()).toBe(false);
  sound.playCorrect();
  expect(fetched).toEqual([]);
  expect(started).toEqual([]);

  expect(sound.toggleSound()).toBe(true);
  expect(saved).toBe('true');
  sound.playItem(); // before the files arrive
  expect(heard()).toEqual(['synth']);
  await Bun.sleep(0);
  sound.playItem();
  expect(heard()).toEqual(['synth', 'item.mp3']);
});

test('turning the sound off cuts what is playing, and turning it on does not bring it back', async () => {
  const sound = await loadedSound();
  sound.playFanfare();
  expect(heard()).toEqual(['fanfare.mp3']);
  expect(sound.toggleSound()).toBe(false);
  expect(saved).toBe('false');
  expect(heard()).toEqual([]);
  sound.toggleSound();
  sound.playItem();
  expect(heard()).toEqual(['item.mp3']);
});

test('the reward sound stays quiet until the fanfare ends', async () => {
  const sound = await loadedSound();
  sound.playFanfare();
  ctx.currentTime = 1;
  sound.playReward();
  expect(heard()).toEqual(['fanfare.mp3']);
  ctx.currentTime = 1.2;
  sound.playReward();
  expect(heard()).toEqual(['fanfare.mp3', 'reward.mp3']);
});

test('a sleeping context is resumed and keeps only the latest sound', async () => {
  const sound = await loadedSound();
  sound.playItem();
  started = [];
  for (const state of ['suspended', 'interrupted']) {
    ctx.state = state;
    ctx.resumed = 0;
    sound.playCountdown();
    sound.playCorrect();
    expect(ctx.resumed).toBe(2);
    expect(heard()).toEqual(['correct.mp3']);
  }
});

test('waking the context makes no sound', async () => {
  const sound = await loadedSound();
  sound.playItem();
  started = [];
  ctx.state = 'suspended';
  sound.wake();
  expect(ctx.resumed).toBe(1);
  expect(started).toEqual([]);
});

test('the sound still turns off and on when the setting cannot be saved', async () => {
  fakes.localStorage.setItem = () => {
    throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
  };
  try {
    const sound = await loadedSound();
    sound.playFanfare();
    expect(sound.toggleSound()).toBe(false);
    expect(sound.isEnabled()).toBe(false);
    expect(heard()).toEqual([]);
    sound.playCorrect();
    expect(heard()).toEqual([]);

    expect(sound.toggleSound()).toBe(true);
    sound.playItem();
    expect(heard()).toEqual(['item.mp3']);
    expect(saved).toBeNull();
  } finally {
    fakes.localStorage.setItem = save;
  }
});

test('a browser that will not hand out localStorage starts with the sound on and can turn it off', async () => {
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
    configurable: true,
  });
  const sound = await loadedSound();
  expect(sound.isEnabled()).toBe(true);
  sound.playItem();
  expect(heard()).toEqual(['item.mp3']);
  expect(sound.toggleSound()).toBe(false);
  sound.playItem();
  expect(heard()).toEqual([]);
});

test('without Web Audio or localStorage nothing throws', () => {
  for (const key of Object.keys(fakes)) Reflect.deleteProperty(globalThis, key);
  const sound = new SoundManager();
  expect(sound.isEnabled()).toBe(true);
  sound.playCorrect();
  sound.playReward();
  expect(started).toEqual([]);
});
