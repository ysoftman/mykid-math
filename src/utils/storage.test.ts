import { afterEach, beforeEach, expect, setSystemTime, spyOn, test } from 'bun:test';
import type { TopicId } from '../types/math';
import { unlockEverything } from './devUnlock';
import { GAME_ASSETS } from './gameAssets';
import { DEFAULT_TOPIC_ID, TOPIC_GROUPS, TOPICS, topicGroupOf } from './problemGenerators';
import {
  addWrongNote,
  BADGE_DEFINITIONS,
  BOSS_CLEAR_STARS,
  buyItem,
  buyPowerUp,
  consumePowerUp,
  DAILY_MISSION_BONUS,
  DAILY_MISSION_GOAL,
  equipItem,
  exportData,
  getAttendanceStreak,
  getEquippedCharacter,
  getLastChoice,
  getStats,
  getWrongNotes,
  importData,
  NotSavedError,
  POWER_UP_MAX,
  POWER_UPS,
  recordBossClear,
  recordProblemResult,
  recordShopping,
  recordTimeAttack,
  recordWrongConquered,
  removeWrongNote,
  SHOP_ITEMS,
  SHOPPING_STARS,
  saveLastChoice,
  saveStats,
  todayKey,
} from './storage';

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  get length() {
    return store.size;
  },
} as Storage;

// Local noon avoids any timezone edge around midnight.
const day = (d: number) => new Date(2026, 9, d, 12);

beforeEach(() => {
  store.clear();
  setSystemTime(day(10));
});
afterEach(() => setSystemTime());

test('todayKey uses local YYYY-MM-DD', () => {
  expect(todayKey()).toBe('2026-10-10');
  setSystemTime(new Date(2026, 0, 5, 0, 30));
  expect(todayKey()).toBe('2026-01-05');
});

test('fresh stats are not shared between calls', () => {
  getStats().badges.push('x');
  expect(getStats().badges).toEqual([]);
});

test('combo bonus every 3rd consecutive correct answer', () => {
  expect(recordProblemResult('factors', true, 1).bonusStars).toBe(0);
  expect(recordProblemResult('factors', true, 2).bonusStars).toBe(0);
  const r = recordProblemResult('factors', true, 3);
  expect(r.bonusStars).toBe(1);
  expect(r.updatedStats.stars).toBe(7);
  expect(r.updatedStats.bestCombo).toBe(3);
  expect(recordProblemResult('factors', false, 0).bonusStars).toBe(0);
});

test('combo_5 badge from bestCombo', () => {
  saveStats({ ...getStats(), daily: { date: todayKey(), solved: 99 } });
  const r = recordProblemResult('fractions', true, 5);
  expect(r.newBadges).toContain('combo_5');
});

test('daily mission completes once and gives bonus once', () => {
  let completed = 0;
  let bonus = 0;
  for (let i = 0; i < DAILY_MISSION_GOAL + 3; i++) {
    const r = recordProblemResult('decimals', false);
    if (r.missionCompleted) completed += 1;
    bonus += r.bonusStars;
  }
  const s = getStats();
  expect(completed).toBe(1);
  expect(bonus).toBe(DAILY_MISSION_BONUS);
  expect(s.stars).toBe(DAILY_MISSION_BONUS);
  expect(s.attendance).toEqual(['2026-10-10']);
  expect(s.daily).toEqual({ date: '2026-10-10', solved: DAILY_MISSION_GOAL + 3 });
});

test('daily progress resets on a new day', () => {
  recordProblemResult('ratios', true, 1);
  recordProblemResult('ratios', true, 2);
  setSystemTime(day(11));
  const r = recordProblemResult('ratios', true, 3);
  expect(r.updatedStats.daily).toEqual({ date: '2026-10-11', solved: 1 });
});

test('attendance streak counts back from today or yesterday', () => {
  const s = getStats();
  s.attendance = ['2026-10-05', '2026-10-07', '2026-10-08', '2026-10-09'];
  expect(getAttendanceStreak(s)).toBe(3); // today not done yet
  s.attendance.push('2026-10-10');
  expect(getAttendanceStreak(s)).toBe(4);
  setSystemTime(day(12));
  expect(getAttendanceStreak(s)).toBe(0);
});

test('streak crosses month boundary and earns attendance_7', () => {
  setSystemTime(new Date(2026, 10, 2, 12)); // Nov 2
  saveStats({
    ...getStats(),
    attendance: [
      '2026-10-27',
      '2026-10-28',
      '2026-10-29',
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
    ],
  });
  for (let i = 0; i < DAILY_MISSION_GOAL - 1; i++) recordProblemResult('geometry', false);
  const r = recordProblemResult('geometry', false);
  expect(r.missionCompleted).toBe(true);
  expect(getAttendanceStreak(r.updatedStats)).toBe(7);
  expect(r.newBadges).toContain('attendance_7');
});

test('level up and badges are reported once', () => {
  saveStats({ ...getStats(), stars: 9, daily: { date: todayKey(), solved: 99 } });
  const r = recordProblemResult('factors', true, 1);
  expect(r.leveledUp).toBe(true);
  expect(r.updatedStats.level).toBe(2);
  expect(r.newBadges).toEqual(['first_step']);
  expect(recordProblemResult('factors', true, 2).newBadges).toEqual([]);
});

test('wrong conquered, time attack and boss rewards', () => {
  for (let i = 0; i < 4; i++) recordWrongConquered();
  const w = recordWrongConquered();
  expect(w.updatedStats.wrongConquered).toBe(5);
  expect(w.newBadges).toContain('wrong_conqueror');

  const t1 = recordTimeAttack(10);
  expect(t1.isNewBest).toBe(true);
  expect(t1.newBadges).toContain('time_attack_10');
  const t2 = recordTimeAttack(4);
  expect(t2.isNewBest).toBe(false);
  expect(t2.updatedStats.timeAttackBest).toBe(10);

  const before = getStats().stars;
  const b1 = recordBossClear('fractions');
  expect(b1.updatedStats.stars).toBe(before + BOSS_CLEAR_STARS);
  expect(b1.newBadges).toContain('boss_slayer');
  expect(recordBossClear('fractions').updatedStats.bossCleared).toEqual(['fractions']);

  const beforeShop = getStats().stars;
  expect(recordShopping(3).updatedStats.stars).toBe(beforeShop + 3 * SHOPPING_STARS);
});

test('buyItem rejects unknown, poor and duplicate purchases', () => {
  expect(buyItem('nope')).toBe(false);
  saveStats({ ...getStats(), stars: 12 });
  expect(buyItem('hat_captain')).toBe(true); // 10
  let s = getStats();
  expect(s.spentStars).toBe(10);
  expect(s.ownedItems).toEqual(['char_hero', 'hat_captain']);
  expect(s.equipped.hat).toBe('hat_captain');
  expect(buyItem('hat_captain')).toBe(false); // already owned
  expect(buyItem('hat_cap')).toBe(false); // 5 > 2 spendable
  s = getStats();
  expect(s.stars).toBe(12);
  expect(s.level).toBe(1);
});

test('equipItem only equips owned items into the right slot', () => {
  saveStats({ ...getStats(), stars: 40 });
  buyItem('pet_dog');
  buyItem('pet_cat');
  expect(getStats().equipped.pet).toBe('pet_cat');
  equipItem('pet_dog', 'pet');
  expect(getStats().equipped.pet).toBe('pet_dog');
  equipItem('pet_penguin', 'pet'); // not owned
  equipItem('pet_cat', 'hat'); // wrong slot
  expect(getStats().equipped).toEqual({ character: 'char_hero', pet: 'pet_dog' });
  equipItem(null, 'pet');
  expect(getStats().equipped.pet).toBeUndefined();
});

test('old saves without new fields still work', () => {
  store.set(
    'mykid_math_stats',
    JSON.stringify({
      totalSolved: 3,
      totalCorrect: 2,
      stars: 4,
      level: 1,
      badges: ['first_step'],
      topicProgress: { factors: { solvedCount: 3, correctCount: 2, stars: 4 } },
    }),
  );
  const s = getStats();
  expect(s.spentStars).toBe(0);
  expect(s.ownedItems).toEqual(['char_hero']);
  expect(s.equipped.character).toBe('char_hero');
  expect(s.inventory).toEqual({});
  expect(s.boostRemaining).toBe(0);
  expect(s.topicProgress.ratios.solvedCount).toBe(0);
  const r = recordProblemResult('factors', true, 3);
  expect(r.updatedStats.stars).toBe(7);
  expect(r.updatedStats.daily.solved).toBe(1);
  expect(getAttendanceStreak(r.updatedStats)).toBe(0);
  expect(buyItem('hat_cap')).toBe(true);
});

const GRADE4_BADGES: [TopicId, string][] = [
  ['bigNumbers', 'big_numbers_master'],
  ['angles', 'angles_master'],
  ['mulDiv', 'mul_div_master'],
  ['triangles', 'triangles_master'],
  ['barGraphs', 'bar_graphs_master'],
  ['relations', 'relations_master'],
  ['fractionAdd', 'fraction_add_master'],
  ['quads', 'quads_master'],
  ['decimalAdd', 'decimal_add_master'],
  ['polygons', 'polygons_master'],
  ['lineGraphs', 'line_graphs_master'],
  ['moves', 'moves_master'],
];
const NEW_UNIT_BADGES: [TopicId, string][] = [
  ...GRADE4_BADGES,
  ['rounding', 'rounding_master'],
  ['fractionDiv', 'fraction_div_master'],
  ['prisms', 'prisms_master'],
  ['decimalDiv', 'decimal_div_master'],
  ['volume', 'volume_master'],
  ['circle', 'circle_master'],
];

test.each(NEW_UNIT_BADGES)(
  'a save from before %s existed still loads and earns %s',
  (id, badge) => {
    // The 14 units that existed before the 5~6학년 units were split
    const oldTopics = Object.fromEntries(
      Object.keys(getStats().topicProgress)
        .filter((key) => !NEW_UNIT_BADGES.some(([unit]) => unit === key))
        .map((key) => [key, { solvedCount: 6, correctCount: 5, stars: 10 }]),
    );
    expect(Object.keys(oldTopics)).toHaveLength(14);
    store.set(
      'mykid_math_stats',
      JSON.stringify({
        stars: 140,
        level: 15,
        badges: ['fraction_master'],
        topicProgress: oldTopics,
      }),
    );

    const before = getStats();
    expect(before.topicProgress[id]).toEqual({ solvedCount: 0, correctCount: 0, stars: 0 });
    expect(before.topicProgress.fractions.correctCount).toBe(5);

    for (let i = 0; i < 4; i++) {
      expect(recordProblemResult(id, true).newBadges).not.toContain(badge);
    }
    const r = recordProblemResult(id, true);
    expect(r.newBadges).toContain(badge);
    expect(r.updatedStats.badges).toContain('fraction_master');
    expect(getStats().topicProgress[id]).toEqual({ solvedCount: 5, correctCount: 5, stars: 10 });
  },
);

test('every unit has progress, one grade group, its own image and its own badge', () => {
  expect(Object.keys(getStats().topicProgress)).toEqual(TOPICS.map((t) => t.id));
  expect(TOPIC_GROUPS.map((g) => [g.title, g.topics.length])).toEqual([
    ['4학년', 12],
    ['5학년', 11],
    ['6학년', 9],
  ]);
  // The app opens on grade 5 although grade 4 is listed first
  expect(topicGroupOf(DEFAULT_TOPIC_ID).title).toBe('5학년');
  expect(TOPIC_GROUPS.flatMap((g) => g.topics)).toEqual(TOPICS);
  expect(new Set(TOPICS.map((t) => t.image)).size).toBe(TOPICS.length);
  expect(new Set(TOPICS.map((t) => t.color)).size).toBe(TOPICS.length);
  for (const topic of TOPICS) {
    const badge = BADGE_DEFINITIONS.find((b) => b.name === topic.badge);
    // 합동과 대칭 has a separate badge picture
    const image = topic.id === 'symmetry' ? GAME_ASSETS.badgeSymmetry : topic.image;
    expect(badge && GAME_ASSETS[badge.image], topic.id).toBe(image);
  }
});

test('old saves with equipped items still get the default character', () => {
  store.set(
    'mykid_math_stats',
    JSON.stringify({ stars: 30, ownedItems: ['pet_dog'], equipped: { pet: 'pet_dog' } }),
  );
  const s = getStats();
  expect(s.ownedItems).toEqual(['char_hero', 'pet_dog']);
  expect(s.equipped).toEqual({ character: 'char_hero', pet: 'pet_dog' });
  expect(getEquippedCharacter(s).id).toBe('char_hero');
  expect(getEquippedCharacter(s).image).toBe('hero');
});

test('characters can be bought and equipped, but the slot cannot be emptied', () => {
  expect(buyItem('char_hero')).toBe(false); // owned by default
  saveStats({ ...getStats(), stars: 50 });
  expect(buyItem('char_wizard')).toBe(true);
  expect(getEquippedCharacter(getStats()).id).toBe('char_wizard');
  expect(buyItem('char_explorer')).toBe(false); // 30 > 20 spendable
  equipItem('char_hero', 'character');
  expect(getStats().equipped.character).toBe('char_hero');
  equipItem('char_explorer', 'character'); // not owned
  equipItem(null, 'character'); // ignored
  expect(getStats().equipped.character).toBe('char_hero');
});

test('buyPowerUp checks spendable stars and the max count', () => {
  expect(buyPowerUp('shield')).toBe(false); // 0 stars
  saveStats({ ...getStats(), stars: 100 });
  for (let i = 0; i < POWER_UP_MAX; i++) expect(buyPowerUp('time_charge')).toBe(true);
  expect(buyPowerUp('time_charge')).toBe(false); // max reached
  const s = getStats();
  expect(s.inventory.time_charge).toBe(POWER_UP_MAX);
  expect(s.spentStars).toBe(6 * POWER_UP_MAX);
  saveStats({ ...getStats(), stars: 6 * POWER_UP_MAX + 6 }); // 6 spendable
  expect(buyPowerUp('xp_booster')).toBe(false); // costs 10
  expect(buyPowerUp('heart_recover')).toBe(true); // costs 6
  expect(buyPowerUp('heart_recover')).toBe(false); // 0 spendable
  expect(getStats().inventory).toEqual({ time_charge: POWER_UP_MAX, heart_recover: 1 });
});

test('consumePowerUp decrements and fails at zero', () => {
  expect(consumePowerUp('shield')).toBe(false);
  saveStats({ ...getStats(), inventory: { shield: 1 } });
  expect(consumePowerUp('shield')).toBe(true);
  expect(getStats().inventory.shield).toBe(0);
  expect(getStats().boostRemaining).toBe(0);
  expect(consumePowerUp('shield')).toBe(false);
});

test('xp booster gives +2 per correct answer for 5 recorded answers', () => {
  saveStats({
    ...getStats(),
    inventory: { xp_booster: 1 },
    daily: { date: todayKey(), solved: 99 },
  });
  expect(consumePowerUp('xp_booster')).toBe(true);
  expect(getStats().boostRemaining).toBe(5);

  expect(recordProblemResult('factors', true, 1).bonusStars).toBe(2);
  expect(recordProblemResult('factors', false, 0).bonusStars).toBe(0); // still uses one
  expect(recordProblemResult('factors', true, 1).bonusStars).toBe(2);
  expect(recordProblemResult('factors', true, 2).bonusStars).toBe(2);
  const last = recordProblemResult('factors', true, 3);
  expect(last.bonusStars).toBe(3); // boost + combo
  expect(last.updatedStats.boostRemaining).toBe(0);
  expect(last.updatedStats.stars).toBe(4 * 2 + 4 * 2 + 1);

  const after = recordProblemResult('factors', true, 4);
  expect(after.bonusStars).toBe(0);
  expect(after.updatedStats.boostRemaining).toBe(0);
});

test('dev unlock opens everything and leaves today one problem short', () => {
  unlockEverything();
  const s = getStats();
  expect(s.badges).toHaveLength(BADGE_DEFINITIONS.length);
  expect(s.ownedItems).toHaveLength(SHOP_ITEMS.length);
  expect(Object.values(s.inventory)).toEqual(POWER_UPS.map(() => POWER_UP_MAX));
  expect(getAttendanceStreak(s)).toBe(7);
  expect(getWrongNotes()).toHaveLength(Object.keys(s.topicProgress).length);
  const r = recordProblemResult('factors', false);
  expect(r.missionCompleted).toBe(true);
  expect(getAttendanceStreak(r.updatedStats)).toBe(8);
});

test('importData accepts a backup from exportData', () => {
  recordProblemResult('factors', true);
  const backup = exportData();
  store.clear();
  importData(backup);
  expect(getStats().totalSolved).toBe(1);
});

test('importData rejects wrong version, app and shape', () => {
  const good = JSON.parse(exportData());
  const cases = [
    { ...good, version: 2 },
    { ...good, version: undefined },
    { ...good, app: 'other-app' },
    { ...good, stats: { ...good.stats, stars: '10' } },
    { ...good, wrongNotes: {} },
  ];
  for (const bad of cases) {
    expect(() => importData(JSON.stringify(bad))).toThrow('Invalid backup file');
  }
  expect(() => importData('not json')).toThrow();
});

const NOTE = {
  id: 'wrong_1',
  problem: {
    id: 'fractions_1',
    topicId: 'fractions',
    subtopic: '분수의 덧셈',
    difficulty: 'easy',
    question: '1/5 + 2/5는 얼마인가요?',
    hint: '분모가 같으면 분자끼리 더해요.',
    answerType: 'fraction',
    correctAnswer: { num: 3, den: 5 },
    explanations: [{ title: '1단계', content: '1 + 2 = 3이므로 3/5이에요.' }],
  },
  userAnswer: '3/10',
  solvedAt: '2026. 10. 7.',
};

test('importData rejects damaged fields and keeps the current records', () => {
  recordProblemResult('factors', true);
  const good = JSON.parse(exportData());
  const before = [...store];
  const withStats = (stats: object) => ({ ...good, stats: { ...good.stats, ...stats } });
  const withProblem = (problem: object) => ({
    ...good,
    wrongNotes: [NOTE, { ...NOTE, problem: { ...NOTE.problem, ...problem } }],
  });
  const cases = {
    'badges null': withStats({ badges: null }),
    'badges of objects': withStats({ badges: [{}] }),
    'topicProgress null': withStats({ topicProgress: null }),
    'topicProgress list': withStats({ topicProgress: [] }),
    'one unit null': withStats({ topicProgress: { ...good.stats.topicProgress, fractions: null } }),
    'one unit without counts': withStats({ topicProgress: { fractions: {} } }),
    'attendance null': withStats({ attendance: null }),
    'daily null': withStats({ daily: null }),
    'level text': withStats({ level: '3' }),
    'inventory count object': withStats({ inventory: { shield: {} } }),
    'note null': { ...good, wrongNotes: [null] },
    'note without a problem': { ...good, wrongNotes: [{ foo: 1 }] },
    'note answer number': { ...good, wrongNotes: [{ ...NOTE, userAnswer: 3 }] },
    'question number': withProblem({ question: 3 }),
    'fraction answer null': withProblem({ correctAnswer: null }),
    'explanations null': withProblem({ explanations: null }),
    'explanation null': withProblem({ explanations: [null] }),
    'visual null': withProblem({ visual: null }),
  };
  for (const [name, bad] of Object.entries(cases)) {
    expect(() => importData(JSON.stringify(bad)), name).toThrow('Invalid backup file');
    expect([...store], name).toEqual(before);
  }
});

const FIRST_UNITS: TopicId[] = ['factors', 'fractions', 'decimals', 'geometry', 'ratios'];
const FOURTEEN_UNITS = TOPICS.map((t) => t.id).filter(
  (id) => !NEW_UNIT_BADGES.some(([unit]) => unit === id),
);
const TWENTY_UNITS = TOPICS.filter((t) => !t.grade.startsWith('4학년')).map((t) => t.id);

test.each([
  ['the first 5 units', FIRST_UNITS, {}],
  ['14 units', FOURTEEN_UNITS, { spentStars: 5, equipped: { hat: 'hat_cap' }, inventory: {} }],
  [
    'the 20 units from before grade 4',
    TWENTY_UNITS,
    { badges: ['first_step', 'circle_master'], bossCleared: ['circle'], ownedItems: ['char_hero'] },
  ],
])('importData accepts an old backup with %s', (_, units, extra) => {
  const progress = { solvedCount: 6, correctCount: 5, stars: 10 };
  const stats = {
    totalSolved: 30,
    totalCorrect: 25,
    stars: 50,
    level: 6,
    badges: ['first_step'],
    topicProgress: Object.fromEntries(units.map((id) => [id, progress])),
    ...extra,
  };
  importData(JSON.stringify({ app: 'mykid-math', version: 1, stats, wrongNotes: [NOTE] }));
  const s = getStats();
  expect(s).toMatchObject(stats);
  for (const { id } of TOPICS) {
    const none = { solvedCount: 0, correctCount: 0, stars: 0 };
    expect(s.topicProgress[id], id).toEqual(units.includes(id) ? progress : none);
  }
  expect(Object.keys(s.topicProgress)).toEqual(TOPICS.map((t) => t.id));
  expect(getWrongNotes()).toEqual([NOTE] as ReturnType<typeof getWrongNotes>);
});

const STATS_KEY = 'mykid_math_stats';
const NOTES_KEY = 'mykid_math_wrong_notes';
const PROGRESS = { solvedCount: 6, correctCount: 5, stars: 10 };

test.each([
  ['the first 5 units', FIRST_UNITS, {}],
  ['14 units', FOURTEEN_UNITS, { spentStars: 5, equipped: { hat: 'hat_cap' }, inventory: {} }],
  ['the 20 units from before grade 4', TWENTY_UNITS, { ownedItems: ['char_hero', 'pet_dog'] }],
])('reading an old save with %s only adds what is new', (_, units, extra) => {
  const old = {
    totalSolved: 30,
    totalCorrect: 25,
    stars: 50,
    level: 6,
    badges: ['first_step'],
    topicProgress: Object.fromEntries(units.map((id) => [id, PROGRESS])),
    ...extra,
  };
  const fresh = getStats();
  store.set(STATS_KEY, JSON.stringify(old));
  saveStats(getStats());
  const expected = {
    ...fresh,
    ...old,
    topicProgress: { ...fresh.topicProgress, ...old.topicProgress },
    equipped: { ...fresh.equipped, ...('equipped' in old ? old.equipped : {}) },
  };
  // As text, so a changed order counts too
  expect(store.get(STATS_KEY)).toBe(JSON.stringify(expected));
  expect([...store.keys()]).toEqual([STATS_KEY]);
});

test('reading and saving a current save changes nothing', () => {
  saveStats({ ...getStats(), stars: 200 });
  for (const { id } of TOPICS) recordProblemResult(id, true, 1);
  recordTimeAttack(7);
  recordBossClear('circle');
  recordWrongConquered();
  for (const id of ['hat_cap', 'pet_dog', 'theme_ocean', 'char_solver']) buyItem(id);
  equipItem(null, 'hat');
  for (const { id } of POWER_UPS) buyPowerUp(id);
  consumePowerUp('xp_booster');
  // A unit and a field of a newer version are kept as well
  const newer = JSON.parse(store.get(STATS_KEY) ?? '');
  newer.topicProgress.later = PROGRESS;
  newer.later = [1, null];
  store.set(STATS_KEY, JSON.stringify(newer));
  store.set(NOTES_KEY, JSON.stringify([NOTE, { ...NOTE, id: 'wrong_2', later: 1 }]));
  const before = [...store];

  saveStats(getStats());
  removeWrongNote('not there');
  expect([...store]).toEqual(before);
});

test('a damaged part of a save goes back to its default and the rest stays', () => {
  saveStats({ ...getStats(), stars: 90, attendance: ['2026-10-09'], inventory: { shield: 2 } });
  recordProblemResult('fractions', true, 1);
  const good = getStats();
  const unit = good.topicProgress.fractions;
  const withUnit = (fractions: unknown) => ({
    topicProgress: { ...good.topicProgress, fractions },
  });
  const none = { solvedCount: 0, correctCount: 0, stars: 0 };
  const cases: [damaged: object, read: object][] = [
    [{ badges: null }, { badges: [] }],
    [{ badges: ['first_step', null, {}] }, { badges: ['first_step'] }],
    [{ ownedItems: null }, { ownedItems: ['char_hero'] }],
    [{ equipped: null }, { equipped: { character: 'char_hero' } }],
    [{ attendance: null }, { attendance: [] }],
    [{ bossCleared: 3 }, { bossCleared: [] }],
    [{ daily: null }, { daily: { date: '', solved: 0 } }],
    [{ daily: { ...good.daily, solved: null } }, { daily: { ...good.daily, solved: 0 } }],
    [{ stars: '91' }, { stars: 0 }],
    [{ timeAttackBest: null }, { timeAttackBest: 0 }],
    [{ inventory: null }, { inventory: {} }],
    [{ inventory: { shield: 2, time_charge: {} } }, { inventory: { shield: 2 } }],
    [{ topicProgress: null }, withUnit(none)],
    [withUnit(null), withUnit(none)],
    [withUnit({ ...unit, stars: null }), withUnit({ ...unit, stars: 0 })],
  ];
  for (const [damaged, read] of cases) {
    const name = JSON.stringify(damaged).slice(0, 80);
    store.set(STATS_KEY, JSON.stringify({ ...good, ...damaged }));
    expect(getStats(), name).toEqual({ ...good, ...read } as typeof good);
    expect(recordProblemResult('factors', true, 1).updatedStats.totalSolved, name).toBe(2);
  }
  expect([...store.keys()]).toEqual([STATS_KEY]);
});

test('damaged wrong notes are left out and the others stay', () => {
  const other = { ...NOTE, id: 'wrong_2', problem: { ...NOTE.problem, id: 'fractions_2' } };
  const damaged = [null, { foo: 1 }, { ...NOTE, problem: null }, { ...NOTE, userAnswer: 3 }];
  store.set(NOTES_KEY, JSON.stringify([NOTE, ...damaged, other]));
  expect(getWrongNotes()).toEqual([NOTE, other] as ReturnType<typeof getWrongNotes>);
  removeWrongNote('fractions_1');
  expect(getWrongNotes()).toEqual([other] as ReturnType<typeof getWrongNotes>);
});

test('a save that cannot be read is kept once under another key', () => {
  const copyKey = (key: string) => `${key}_unreadable`;
  const fresh = getStats();
  for (const raw of ['{"stars": 1', 'null', '5', '[]', '"text"']) {
    store.clear();
    store.set(STATS_KEY, raw);
    expect(getStats(), raw).toEqual(fresh);
    expect(store.get(copyKey(STATS_KEY)), raw).toBe(raw);
    expect(recordProblemResult('factors', true, 1).updatedStats.totalSolved, raw).toBe(1);
    expect(getStats().totalSolved, raw).toBe(1);
    expect(store.get(copyKey(STATS_KEY)), raw).toBe(raw);
  }
  store.set(STATS_KEY, 'broken again');
  expect(getStats()).toEqual(fresh);
  expect(store.get(copyKey(STATS_KEY))).toBe('"text"');

  for (const raw of ['[{', 'null', '{}', '5']) {
    store.clear();
    store.set(NOTES_KEY, raw);
    expect(getWrongNotes(), raw).toEqual([]);
    removeWrongNote('any');
    expect(store.get(copyKey(NOTES_KEY)), raw).toBe(raw);
  }
});

test('an unreadable save still opens when there is no room for a copy', () => {
  store.set(STATS_KEY, '{');
  const setItem = spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });
  try {
    expect(getStats().stars).toBe(0);
  } finally {
    setItem.mockRestore();
  }
});

const CHOICE_KEY = 'mykid_math_last_choice';

test('the unit and the difficulty picked last come back, each on its own', () => {
  expect(getLastChoice()).toEqual({ topicId: null, difficulty: null });
  saveLastChoice({ topicId: 'decimalDiv' });
  expect(getLastChoice()).toEqual({ topicId: 'decimalDiv', difficulty: null });
  saveLastChoice({ difficulty: 'easy' });
  expect(getLastChoice()).toEqual({ topicId: 'decimalDiv', difficulty: 'easy' });
  saveLastChoice({ topicId: 'angles' });
  expect(getLastChoice()).toEqual({ topicId: 'angles', difficulty: 'easy' });
  for (const topic of TOPICS) {
    saveLastChoice({ topicId: topic.id });
    expect(getLastChoice().topicId).toBe(topic.id);
  }
});

test('a last choice that is damaged or names no unit is left out', () => {
  const nothing = { topicId: null, difficulty: null };
  for (const raw of ['{"topicId": "angles"', 'null', '5', '[]', '"angles"', '{}']) {
    store.set(CHOICE_KEY, raw);
    expect(getLastChoice(), raw).toEqual(nothing);
  }
  const cases: [object, object][] = [
    [
      { topicId: 'removedUnit', difficulty: 'hard' },
      { topicId: null, difficulty: 'hard' },
    ],
    [
      { topicId: 'toString', difficulty: 'hard' },
      { topicId: null, difficulty: 'hard' },
    ],
    [
      { topicId: 7, difficulty: 'easy' },
      { topicId: null, difficulty: 'easy' },
    ],
    [
      { topicId: 'angles', difficulty: 'impossible' },
      { topicId: 'angles', difficulty: null },
    ],
    [
      { topicId: 'angles', difficulty: 2 },
      { topicId: 'angles', difficulty: null },
    ],
  ];
  for (const [saved, read] of cases) {
    store.set(CHOICE_KEY, JSON.stringify(saved));
    expect(getLastChoice(), JSON.stringify(saved)).toEqual(
      read as ReturnType<typeof getLastChoice>,
    );
  }
  // Saving over a damaged one keeps only what can be read
  saveLastChoice({ difficulty: 'medium' });
  expect(JSON.parse(store.get(CHOICE_KEY) ?? '')).toEqual({
    topicId: 'angles',
    difficulty: 'medium',
  });
});

test('the last choice stays out of the backup and the records stay as they were', () => {
  recordProblemResult('factors', true, 1);
  const stats = store.get(STATS_KEY);
  saveLastChoice({ topicId: 'circle', difficulty: 'hard' });
  expect(store.get(STATS_KEY)).toBe(stats);
  const backup = exportData();
  expect(Object.keys(JSON.parse(backup))).toEqual([
    'app',
    'version',
    'exportedAt',
    'stats',
    'wrongNotes',
  ]);
  expect(backup).not.toContain('topicId');

  saveLastChoice({ topicId: 'angles', difficulty: 'easy' });
  importData(backup);
  expect(getLastChoice()).toEqual({ topicId: 'angles', difficulty: 'easy' });
});

// A full storage, or Safari with storage blocked. With a test, only the writes it picks are refused.
const refuseSaving = (refused: (key: string) => boolean = () => true) =>
  spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
    if (refused(key)) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    store.set(key, value);
  });

test('a problem is still marked when nothing can be saved, and the visit goes on from there', () => {
  recordProblemResult('factors', false);
  const saved = store.get(STATS_KEY);
  const setItem = refuseSaving();
  try {
    const first = recordProblemResult('factors', true, 1);
    expect(first.newBadges).toEqual(['first_step']);
    expect(first.updatedStats.stars).toBe(2);
    expect(getStats().stars).toBe(2);
    // The badge is not handed out again
    const second = recordProblemResult('factors', true, 2);
    expect(second.newBadges).toEqual([]);
    expect(getStats()).toMatchObject({ totalSolved: 3, totalCorrect: 2, stars: 4 });

    addWrongNote(NOTE as Parameters<typeof addWrongNote>[0]);
    expect(getWrongNotes()).toHaveLength(1);
    removeWrongNote(NOTE.problem.id);
    expect(getWrongNotes()).toEqual([]);

    // 4 stars so far, and a shield costs 8
    expect(buyPowerUp('shield')).toBe(false);
    recordProblemResult('factors', true, 3);
    recordProblemResult('factors', true, 4);
    expect(buyPowerUp('shield')).toBe(true);
    expect(getStats().inventory.shield).toBe(1);
    saveLastChoice({ topicId: 'circle', difficulty: 'hard' });
    expect(getLastChoice()).toEqual({ topicId: 'circle', difficulty: 'hard' });
    expect(store.get(STATS_KEY)).toBe(saved);
    expect(store.has(CHOICE_KEY)).toBe(false);
  } finally {
    setItem.mockRestore();
  }

  // Once saving works again, the next save holds everything from the visit
  recordProblemResult('factors', true, 5);
  expect(JSON.parse(store.get(STATS_KEY) ?? '')).toMatchObject({
    totalSolved: 6,
    inventory: { shield: 1 },
  });
  store.set(STATS_KEY, saved ?? '');
  expect(getStats().totalSolved).toBe(1);
  removeWrongNote('none');
  saveLastChoice({});
  expect(JSON.parse(store.get(CHOICE_KEY) ?? '')).toEqual({
    topicId: 'circle',
    difficulty: 'hard',
  });
});

test('a backup that cannot be saved is refused and the records stay as they were', () => {
  recordProblemResult('factors', true, 1);
  const backup = exportData();
  recordProblemResult('factors', true, 2);
  const setItem = refuseSaving();
  try {
    expect(() => importData(backup)).toThrow();
    expect(getStats().totalSolved).toBe(2);
  } finally {
    setItem.mockRestore();
  }
  expect(getStats().totalSolved).toBe(2);
  importData(backup);
  expect(getStats().totalSolved).toBe(1);
});

// Another browser tab: its own copy of this module over the same storage
const OTHER_TAB = './storage?otherTab';
const OTHER_NOTE = { ...NOTE, id: 'wrong_2', problem: { ...NOTE.problem, id: 'fractions_2' } };
const noteIds = (notes: { problem: { id: string } }[]) => notes.map((n) => n.problem.id);

test('what one tab could not save gives way to what another tab has saved since', async () => {
  const otherTab: typeof import('./storage') = await import(OTHER_TAB);
  const setItem = refuseSaving();
  try {
    recordProblemResult('factors', true, 1);
    addWrongNote(NOTE as Parameters<typeof addWrongNote>[0]);
    saveLastChoice({ topicId: 'circle' });
  } finally {
    setItem.mockRestore();
  }
  // Nothing else has been saved, so this tab goes on from what it holds
  expect(getStats().totalSolved).toBe(1);
  expect(noteIds(getWrongNotes())).toEqual([NOTE.problem.id]);
  expect(getLastChoice().topicId).toBe('circle');
  expect(store.size).toBe(0);

  for (let combo = 1; combo <= 4; combo++) otherTab.recordProblemResult('decimals', true, combo);
  otherTab.addWrongNote(OTHER_NOTE as Parameters<typeof addWrongNote>[0]);
  otherTab.saveLastChoice({ difficulty: 'easy' });
  const saved = otherTab.getStats();
  expect(saved).toMatchObject({ totalSolved: 4, totalCorrect: 4 });

  // This tab now reads what is saved, so its screen cannot show records that are nowhere
  expect(getStats()).toEqual(saved);
  expect(noteIds(getWrongNotes())).toEqual([OTHER_NOTE.problem.id]);
  expect(getLastChoice()).toEqual({ topicId: null, difficulty: 'easy' });

  // and its next answers are added to the other tab's instead of replacing them
  const { updatedStats } = recordProblemResult('factors', true, 1);
  expect(updatedStats).toMatchObject({ totalSolved: 5, totalCorrect: 5 });
  expect(updatedStats.stars).toBeGreaterThan(saved.stars);
  expect(updatedStats.topicProgress.decimals.solvedCount).toBe(4);
  expect(otherTab.getStats()).toEqual(updatedStats);
  addWrongNote(NOTE as Parameters<typeof addWrongNote>[0]);
  expect(noteIds(otherTab.getWrongNotes())).toEqual([NOTE.problem.id, OTHER_NOTE.problem.id]);
  saveLastChoice({ topicId: 'angles' });
  expect(otherTab.getLastChoice()).toEqual({ topicId: 'angles', difficulty: 'easy' });
});

test('records another tab removed are gone for the tab that could not save too', () => {
  recordProblemResult('factors', true, 1);
  const setItem = refuseSaving();
  try {
    recordProblemResult('factors', true, 2);
  } finally {
    setItem.mockRestore();
  }
  expect(getStats().totalSolved).toBe(2);
  store.clear();
  expect(getStats().totalSolved).toBe(0);
  expect(recordProblemResult('factors', true, 1).updatedStats.totalSolved).toBe(1);
});

test('a backup of which only one part can be saved changes neither part', () => {
  recordProblemResult('factors', true, 1);
  addWrongNote(NOTE as Parameters<typeof addWrongNote>[0]);
  const backup = exportData();

  const refuseEachPart = (check: () => void) => {
    for (const part of [STATS_KEY, NOTES_KEY]) {
      const setItem = refuseSaving((key) => key === part);
      try {
        expect(() => importData(backup), part).toThrow(NotSavedError);
        check();
      } finally {
        setItem.mockRestore();
      }
    }
  };

  // Nothing was saved before: nothing is left behind
  store.clear();
  refuseEachPart(() => expect([...store]).toEqual([]));

  // Other records were saved before: both parts are still those
  recordProblemResult('decimals', true, 1);
  recordProblemResult('decimals', true, 2);
  addWrongNote(OTHER_NOTE as Parameters<typeof addWrongNote>[0]);
  const before = [...store];
  expect(before).toHaveLength(2);
  refuseEachPart(() => {
    expect([...store]).toEqual(before);
    expect(getStats().totalSolved).toBe(2);
    expect(noteIds(getWrongNotes())).toEqual([OTHER_NOTE.problem.id]);
  });

  importData(backup);
  expect(getStats().totalSolved).toBe(1);
  expect(noteIds(getWrongNotes())).toEqual([NOTE.problem.id]);
});

test('when even putting the old records back is refused, the visit goes on with them', () => {
  recordProblemResult('factors', true, 1);
  addWrongNote(NOTE as Parameters<typeof addWrongNote>[0]);
  const backup = exportData();
  recordProblemResult('decimals', true, 1);
  addWrongNote(OTHER_NOTE as Parameters<typeof addWrongNote>[0]);

  // Only the first write gets through
  let writes = 0;
  const setItem = refuseSaving(() => ++writes > 1);
  try {
    expect(() => importData(backup)).toThrow();
    expect(getStats().totalSolved).toBe(2);
    expect(noteIds(getWrongNotes())).toEqual([OTHER_NOTE.problem.id, NOTE.problem.id]);
  } finally {
    setItem.mockRestore();
  }

  // The next saves write them back
  recordProblemResult('decimals', true, 2);
  removeWrongNote(NOTE.problem.id);
  expect(JSON.parse(store.get(STATS_KEY) ?? '').totalSolved).toBe(3);
  expect(noteIds(JSON.parse(store.get(NOTES_KEY) ?? ''))).toEqual([OTHER_NOTE.problem.id]);
});

test('a wrong file and a refused save fail in ways that can be told apart', () => {
  const backup = exportData();
  const wrongFiles = ['not json', '{}', JSON.stringify({ ...JSON.parse(backup), version: 2 })];
  const failure = (json: string): unknown => {
    try {
      importData(json);
    } catch (error) {
      return error;
    }
    return null;
  };
  for (const json of wrongFiles) {
    expect(failure(json), json).toBeInstanceOf(Error);
    expect(failure(json), json).not.toBeInstanceOf(NotSavedError);
  }
  const setItem = refuseSaving();
  try {
    expect(failure(backup)).toBeInstanceOf(NotSavedError);
    // A wrong file is still a wrong file when nothing can be saved
    for (const json of wrongFiles) expect(failure(json), json).not.toBeInstanceOf(NotSavedError);
  } finally {
    setItem.mockRestore();
  }
  expect(failure(backup)).toBeNull();
});

test('notes held only in memory are still there after a backup that could not be saved', () => {
  recordProblemResult('factors', true, 1);
  const backup = exportData();
  let setItem = refuseSaving();
  try {
    addWrongNote(NOTE as Parameters<typeof addWrongNote>[0]);
  } finally {
    setItem.mockRestore();
  }
  // The notes of the backup get through, its records do not
  setItem = refuseSaving((key) => key === STATS_KEY);
  try {
    expect(() => importData(backup)).toThrow(NotSavedError);
    expect(noteIds(getWrongNotes())).toEqual([NOTE.problem.id]);
  } finally {
    setItem.mockRestore();
  }
  expect(store.has(NOTES_KEY)).toBe(false);
  addWrongNote(OTHER_NOTE as Parameters<typeof addWrongNote>[0]);
  expect(noteIds(JSON.parse(store.get(NOTES_KEY) ?? ''))).toEqual([
    OTHER_NOTE.problem.id,
    NOTE.problem.id,
  ]);
});
