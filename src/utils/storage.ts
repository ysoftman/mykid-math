import type { Difficulty, PowerUpId, TopicId, UserStats, WrongNoteItem } from '../types/math';
import type { GameAssetKey } from './gameAssets';

export type { PowerUpId };

const STATS_KEY = 'mykid_math_stats';
const WRONG_NOTES_KEY = 'mykid_math_wrong_notes';
const LAST_CHOICE_KEY = 'mykid_math_last_choice';

export const DAILY_MISSION_GOAL = 5;
export const DAILY_MISSION_BONUS = 3;
export const BOSS_CLEAR_STARS = 10;
export const SHOPPING_STARS = 2; // per correct shopping answer
export const POWER_UP_MAX = 9; // max count per power-up in inventory
export const XP_BOOST_PROBLEMS = 5;
export const XP_BOOST_STARS = 2; // extra stars per correct answer while boosted

export interface RewardResult {
  updatedStats: UserStats;
  newBadges: string[];
  leveledUp: boolean;
  bonusStars: number; // extra stars beyond the base reward (combo bonus, mission bonus...)
  missionCompleted: boolean;
}

export type ShopSlot = 'hat' | 'pet' | 'prop' | 'theme' | 'character';

export interface ShopItem {
  id: string;
  name: string;
  slot: ShopSlot;
  price: number;
  gradient?: string; // roadmap banner classes, theme only
  banner?: GameAssetKey; // roadmap banner scenery, theme only
  image: GameAssetKey;
}

const DEFAULT_CHARACTER = 'char_hero';

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'char_hero', name: '수학 히어로', slot: 'character', price: 0, image: 'hero' },
  { id: 'char_solver', name: '문제 해결사', slot: 'character', price: 15, image: 'solver' },
  { id: 'char_wizard', name: '수학 마법사', slot: 'character', price: 30, image: 'wizard' },
  { id: 'char_explorer', name: '탐험가', slot: 'character', price: 30, image: 'explorer' },
  { id: 'hat_cap', name: '야구 모자', slot: 'hat', price: 5, image: 'hatCap' },
  { id: 'hat_beanie', name: '눈꽃 비니', slot: 'hat', price: 8, image: 'hatBeanie' },
  { id: 'hat_captain', name: '선장 모자', slot: 'hat', price: 10, image: 'hatCaptain' },
  { id: 'hat_cat', name: '고양이 모자', slot: 'hat', price: 12, image: 'hatCat' },
  { id: 'hat_headphone', name: '헤드폰 모자', slot: 'hat', price: 12, image: 'hatHeadphone' },
  { id: 'hat_bunny', name: '토끼 모자', slot: 'hat', price: 15, image: 'hatBunny' },
  { id: 'hat_cowboy', name: '카우보이 모자', slot: 'hat', price: 15, image: 'hatCowboy' },
  { id: 'hat_goggles', name: '탐험가 헬멧', slot: 'hat', price: 18, image: 'hatGoggles' },
  { id: 'hat_wizard', name: '마법사 모자', slot: 'hat', price: 20, image: 'hatWizard' },
  { id: 'hat_dino', name: '공룡 모자', slot: 'hat', price: 20, image: 'hatDino' },
  { id: 'hat_viking', name: '바이킹 투구', slot: 'hat', price: 25, image: 'hatViking' },
  { id: 'hat_crown', name: '황금 왕관', slot: 'hat', price: 35, image: 'hatCrown' },
  { id: 'pet_dog', name: '멍멍이', slot: 'pet', price: 8, image: 'petHusky' },
  { id: 'pet_cat', name: '야옹이', slot: 'pet', price: 8, image: 'petCat' },
  { id: 'pet_chick', name: '삐약이', slot: 'pet', price: 8, image: 'petChick' },
  { id: 'pet_slime', name: '말랑 슬라임', slot: 'pet', price: 10, image: 'petSlime' },
  { id: 'pet_cactus', name: '선인장 친구', slot: 'pet', price: 12, image: 'petCactus' },
  { id: 'pet_penguin', name: '꼬마 펭귄', slot: 'pet', price: 15, image: 'petPenguin' },
  { id: 'pet_panda', name: '아기 판다', slot: 'pet', price: 20, image: 'petPanda' },
  { id: 'pet_robot', name: '꼬마 로봇', slot: 'pet', price: 25, image: 'petRobot' },
  { id: 'pet_ghost', name: '물방울 요정', slot: 'pet', price: 25, image: 'petGhost' },
  { id: 'pet_unicorn', name: '아기 유니콘', slot: 'pet', price: 35, image: 'petUnicorn' },
  { id: 'pet_dragon', name: '아기 드래곤', slot: 'pet', price: 40, image: 'petDragon' },
  { id: 'pet_golem', name: '용암 골렘', slot: 'pet', price: 40, image: 'petGolem' },
  { id: 'prop_pencil', name: '별 연필', slot: 'prop', price: 5, image: 'itemPencil' },
  { id: 'prop_book', name: '수학 교재', slot: 'prop', price: 8, image: 'itemBook' },
  { id: 'prop_calculator', name: '계산기', slot: 'prop', price: 10, image: 'itemCalculator' },
  { id: 'prop_clover', name: '네잎클로버', slot: 'prop', price: 10, image: 'itemClover' },
  { id: 'prop_potion', name: '에너지 포션', slot: 'prop', price: 12, image: 'itemPotion' },
  { id: 'prop_magnet', name: '자석', slot: 'prop', price: 12, image: 'itemMagnet' },
  { id: 'prop_rocket', name: '로켓', slot: 'prop', price: 20, image: 'rocket' },
  {
    id: 'theme_forest',
    name: '초록 숲',
    image: 'themeForest',
    banner: 'bannerForest',
    slot: 'theme',
    price: 12,
    gradient: 'from-emerald-700 to-teal-800',
  },
  {
    id: 'theme_ocean',
    name: '푸른 바다',
    image: 'themeSea',
    banner: 'bannerSea',
    slot: 'theme',
    price: 12,
    gradient: 'from-sky-700 to-blue-800',
  },
  {
    id: 'theme_sunset',
    name: '노을 하늘',
    image: 'themeSunset',
    banner: 'bannerSunset',
    slot: 'theme',
    price: 25,
    gradient: 'from-violet-800 via-purple-700 to-fuchsia-800',
  },
];

export interface PowerUp {
  id: PowerUpId;
  name: string;
  desc: string;
  price: number;
  image: GameAssetKey;
}

export const POWER_UPS: PowerUp[] = [
  { id: 'time_charge', name: '시간 충전', desc: '타임어택 시간 +10초', price: 6, image: 'time' },
  { id: 'heart_recover', name: '체력 회복', desc: '보스전 하트 +1', price: 6, image: 'heart' },
  { id: 'shield', name: '보호막', desc: '보스전 오답 1번 막기', price: 8, image: 'shield' },
  {
    id: 'xp_booster',
    name: '경험치 부스터',
    desc: '도전 퀴즈 다음 5문제 별 2배',
    price: 10,
    image: 'xpBooster',
  },
];

const defaultStats: UserStats = {
  totalSolved: 0,
  totalCorrect: 0,
  stars: 0,
  level: 1,
  badges: [],
  topicProgress: {
    bigNumbers: { solvedCount: 0, correctCount: 0, stars: 0 },
    angles: { solvedCount: 0, correctCount: 0, stars: 0 },
    mulDiv: { solvedCount: 0, correctCount: 0, stars: 0 },
    triangles: { solvedCount: 0, correctCount: 0, stars: 0 },
    barGraphs: { solvedCount: 0, correctCount: 0, stars: 0 },
    relations: { solvedCount: 0, correctCount: 0, stars: 0 },
    fractionAdd: { solvedCount: 0, correctCount: 0, stars: 0 },
    quads: { solvedCount: 0, correctCount: 0, stars: 0 },
    decimalAdd: { solvedCount: 0, correctCount: 0, stars: 0 },
    polygons: { solvedCount: 0, correctCount: 0, stars: 0 },
    lineGraphs: { solvedCount: 0, correctCount: 0, stars: 0 },
    moves: { solvedCount: 0, correctCount: 0, stars: 0 },
    mixedOps: { solvedCount: 0, correctCount: 0, stars: 0 },
    factors: { solvedCount: 0, correctCount: 0, stars: 0 },
    patterns: { solvedCount: 0, correctCount: 0, stars: 0 },
    fractions: { solvedCount: 0, correctCount: 0, stars: 0 },
    decimals: { solvedCount: 0, correctCount: 0, stars: 0 },
    geometry: { solvedCount: 0, correctCount: 0, stars: 0 },
    rounding: { solvedCount: 0, correctCount: 0, stars: 0 },
    symmetry: { solvedCount: 0, correctCount: 0, stars: 0 },
    decimalMul: { solvedCount: 0, correctCount: 0, stars: 0 },
    solids: { solvedCount: 0, correctCount: 0, stars: 0 },
    averages: { solvedCount: 0, correctCount: 0, stars: 0 },
    fractionDiv: { solvedCount: 0, correctCount: 0, stars: 0 },
    prisms: { solvedCount: 0, correctCount: 0, stars: 0 },
    decimalDiv: { solvedCount: 0, correctCount: 0, stars: 0 },
    ratios: { solvedCount: 0, correctCount: 0, stars: 0 },
    graphs: { solvedCount: 0, correctCount: 0, stars: 0 },
    volume: { solvedCount: 0, correctCount: 0, stars: 0 },
    blocks: { solvedCount: 0, correctCount: 0, stars: 0 },
    circle: { solvedCount: 0, correctCount: 0, stars: 0 },
    roundSolids: { solvedCount: 0, correctCount: 0, stars: 0 },
  },
  spentStars: 0,
  bestCombo: 0,
  wrongConquered: 0,
  ownedItems: [DEFAULT_CHARACTER],
  equipped: { character: DEFAULT_CHARACTER },
  daily: { date: '', solved: 0 },
  attendance: [],
  timeAttackBest: 0,
  bossCleared: [],
  inventory: {},
  boostRemaining: 0,
};

export const BADGE_DEFINITIONS: {
  id: string;
  name: string;
  desc: string;
  image: GameAssetKey;
}[] = [
  { id: 'first_step', name: '첫 걸음', desc: '첫 문제를 맞혔어요!', image: 'badgeFirstStep' },
  {
    id: 'factor_pro',
    name: '약수 탐정',
    desc: '약수와 배수 문제를 5개 이상 맞혔어요!',
    image: 'topicFactors',
  },
  {
    id: 'fraction_master',
    name: '분수 연금술사',
    desc: '분수의 덧셈·뺄셈·곱셈 문제를 5개 이상 맞혔어요!',
    image: 'topicFractions',
  },
  {
    id: 'decimal_wiz',
    name: '소수 마법사',
    desc: '소수의 기초 문제를 5개 이상 맞혔어요!',
    image: 'topicDecimals',
  },
  {
    id: 'geometry_architect',
    name: '도형 건축가',
    desc: '다각형의 둘레와 넓이 문제를 5개 이상 맞혔어요!',
    image: 'topicGeometry',
  },
  {
    id: 'symmetry_master',
    name: '대칭 탐험가',
    desc: '합동과 대칭 문제를 5개 이상 맞혔어요!',
    image: 'badgeSymmetry',
  },
  {
    id: 'decimal_mul_master',
    name: '소수 곱셈 챔피언',
    desc: '소수의 곱셈 문제를 5개 이상 맞혔어요!',
    image: 'topicDecimalMul',
  },
  {
    id: 'solids_master',
    name: '상자 설계사',
    desc: '직육면체와 정육면체 문제를 5개 이상 맞혔어요!',
    image: 'topicSolids',
  },
  {
    id: 'averages_master',
    name: '평균 예측가',
    desc: '평균과 가능성 문제를 5개 이상 맞혔어요!',
    image: 'topicAverages',
  },
  {
    id: 'mixed_ops_master',
    name: '계산 순서 지휘자',
    desc: '자연수의 혼합 계산 문제를 5개 이상 맞혔어요!',
    image: 'topicMixedOps',
  },
  {
    id: 'patterns_master',
    name: '규칙 발견가',
    desc: '규칙과 대응 문제를 5개 이상 맞혔어요!',
    image: 'topicPatterns',
  },
  {
    id: 'ratio_master',
    name: '비율의 달인',
    desc: '비와 비율 문제를 5개 이상 맞혔어요!',
    image: 'topicRatios',
  },
  {
    id: 'graphs_master',
    name: '그래프 해설가',
    desc: '여러 가지 그래프 문제를 5개 이상 맞혔어요!',
    image: 'topicGraphs',
  },
  {
    id: 'blocks_master',
    name: '쌓기나무 건축가',
    desc: '공간과 입체 문제를 5개 이상 맞혔어요!',
    image: 'topicBlocks',
  },
  {
    id: 'round_solids_master',
    name: '회전체 박사',
    desc: '원기둥, 원뿔, 구 문제를 5개 이상 맞혔어요!',
    image: 'topicRoundSolids',
  },
  {
    id: 'rounding_master',
    name: '어림 명사수',
    desc: '수의 범위와 어림하기 문제를 5개 이상 맞혔어요!',
    image: 'topicRounding',
  },
  {
    id: 'fraction_div_master',
    name: '분수 나눔 요리사',
    desc: '분수의 나눗셈 문제를 5개 이상 맞혔어요!',
    image: 'topicFractionDiv',
  },
  {
    id: 'prisms_master',
    name: '각기둥 조각가',
    desc: '각기둥과 각뿔 문제를 5개 이상 맞혔어요!',
    image: 'topicPrisms',
  },
  {
    id: 'decimal_div_master',
    name: '소수 나눗셈 선수',
    desc: '소수의 나눗셈 문제를 5개 이상 맞혔어요!',
    image: 'topicDecimalDiv',
  },
  {
    id: 'volume_master',
    name: '부피 측정가',
    desc: '직육면체의 부피와 겉넓이 문제를 5개 이상 맞혔어요!',
    image: 'topicVolume',
  },
  {
    id: 'circle_master',
    name: '원주율 연구원',
    desc: '원주와 원의 넓이 문제를 5개 이상 맞혔어요!',
    image: 'topicCircle',
  },
  {
    id: 'big_numbers_master',
    name: '큰 수 은행장',
    desc: '큰 수 문제를 5개 이상 맞혔어요!',
    image: 'topicBigNumbers',
  },
  {
    id: 'angles_master',
    name: '각도 측량사',
    desc: '각도 문제를 5개 이상 맞혔어요!',
    image: 'topicAngles',
  },
  {
    id: 'mul_div_master',
    name: '곱셈 나눗셈 명수',
    desc: '곱셈과 나눗셈 문제를 5개 이상 맞혔어요!',
    image: 'topicMulDiv',
  },
  {
    id: 'triangles_master',
    name: '삼각형 감별사',
    desc: '삼각형 문제를 5개 이상 맞혔어요!',
    image: 'topicTriangles',
  },
  {
    id: 'bar_graphs_master',
    name: '막대그래프 기자',
    desc: '막대그래프 문제를 5개 이상 맞혔어요!',
    image: 'topicBarGraphs',
  },
  {
    id: 'relations_master',
    name: '등호 지킴이',
    desc: '관계와 규칙 문제를 5개 이상 맞혔어요!',
    image: 'topicRelations',
  },
  {
    id: 'fraction_add_master',
    name: '분수 조각 수집가',
    desc: '분수의 덧셈과 뺄셈 문제를 5개 이상 맞혔어요!',
    image: 'topicFractionAdd',
  },
  {
    id: 'quads_master',
    name: '사각형 분류왕',
    desc: '사각형 문제를 5개 이상 맞혔어요!',
    image: 'topicQuads',
  },
  {
    id: 'decimal_add_master',
    name: '소수점 지킴이',
    desc: '소수의 덧셈과 뺄셈 문제를 5개 이상 맞혔어요!',
    image: 'topicDecimalAdd',
  },
  {
    id: 'polygons_master',
    name: '모양 조각 장인',
    desc: '다각형 문제를 5개 이상 맞혔어요!',
    image: 'topicPolygons',
  },
  {
    id: 'line_graphs_master',
    name: '변화 관찰자',
    desc: '꺾은선그래프 문제를 5개 이상 맞혔어요!',
    image: 'topicLineGraphs',
  },
  {
    id: 'moves_master',
    name: '도형 이동 조종사',
    desc: '평면도형의 이동 문제를 5개 이상 맞혔어요!',
    image: 'topicMoves',
  },
  {
    id: 'star_collector',
    name: '별자리 수집가',
    desc: '별을 20개 이상 모았어요!',
    image: 'badgeStar',
  },
  { id: 'math_hero', name: '수학 슈퍼히어로', desc: '레벨 5에 도달했어요!', image: 'badgeHero' },
  { id: 'combo_5', name: '콤보 마스터', desc: '5문제를 연속으로 맞혔어요!', image: 'badgeCombo' },
  {
    id: 'wrong_conqueror',
    name: '오답 정복자',
    desc: '오답 노트 문제를 5개 다시 맞혔어요!',
    image: 'badgeWrong',
  },
  {
    id: 'attendance_7',
    name: '꾸준함 챔피언',
    desc: '7일 연속으로 오늘의 미션을 끝냈어요!',
    image: 'badgeAttendance',
  },
  {
    id: 'time_attack_10',
    name: '번개 계산왕',
    desc: '타임어택에서 10문제 이상 맞혔어요!',
    image: 'badgeSpeed',
  },
  {
    id: 'boss_slayer',
    name: '보스 사냥꾼',
    desc: '보스전을 처음으로 이겼어요!',
    image: 'badgeBoss',
  },
];

const BADGE_CHECKS: Record<string, (s: UserStats) => boolean> = {
  first_step: (s) => s.totalCorrect >= 1,
  factor_pro: (s) => s.topicProgress.factors.correctCount >= 5,
  fraction_master: (s) => s.topicProgress.fractions.correctCount >= 5,
  decimal_wiz: (s) => s.topicProgress.decimals.correctCount >= 5,
  geometry_architect: (s) => s.topicProgress.geometry.correctCount >= 5,
  symmetry_master: (s) => s.topicProgress.symmetry.correctCount >= 5,
  decimal_mul_master: (s) => s.topicProgress.decimalMul.correctCount >= 5,
  solids_master: (s) => s.topicProgress.solids.correctCount >= 5,
  averages_master: (s) => s.topicProgress.averages.correctCount >= 5,
  mixed_ops_master: (s) => s.topicProgress.mixedOps.correctCount >= 5,
  patterns_master: (s) => s.topicProgress.patterns.correctCount >= 5,
  ratio_master: (s) => s.topicProgress.ratios.correctCount >= 5,
  graphs_master: (s) => s.topicProgress.graphs.correctCount >= 5,
  blocks_master: (s) => s.topicProgress.blocks.correctCount >= 5,
  round_solids_master: (s) => s.topicProgress.roundSolids.correctCount >= 5,
  rounding_master: (s) => s.topicProgress.rounding.correctCount >= 5,
  fraction_div_master: (s) => s.topicProgress.fractionDiv.correctCount >= 5,
  prisms_master: (s) => s.topicProgress.prisms.correctCount >= 5,
  decimal_div_master: (s) => s.topicProgress.decimalDiv.correctCount >= 5,
  volume_master: (s) => s.topicProgress.volume.correctCount >= 5,
  circle_master: (s) => s.topicProgress.circle.correctCount >= 5,
  big_numbers_master: (s) => s.topicProgress.bigNumbers.correctCount >= 5,
  angles_master: (s) => s.topicProgress.angles.correctCount >= 5,
  mul_div_master: (s) => s.topicProgress.mulDiv.correctCount >= 5,
  triangles_master: (s) => s.topicProgress.triangles.correctCount >= 5,
  bar_graphs_master: (s) => s.topicProgress.barGraphs.correctCount >= 5,
  relations_master: (s) => s.topicProgress.relations.correctCount >= 5,
  fraction_add_master: (s) => s.topicProgress.fractionAdd.correctCount >= 5,
  quads_master: (s) => s.topicProgress.quads.correctCount >= 5,
  decimal_add_master: (s) => s.topicProgress.decimalAdd.correctCount >= 5,
  polygons_master: (s) => s.topicProgress.polygons.correctCount >= 5,
  line_graphs_master: (s) => s.topicProgress.lineGraphs.correctCount >= 5,
  moves_master: (s) => s.topicProgress.moves.correctCount >= 5,
  star_collector: (s) => s.stars >= 20,
  math_hero: (s) => s.level >= 5,
  combo_5: (s) => s.bestCombo >= 5,
  wrong_conqueror: (s) => s.wrongConquered >= 5,
  attendance_7: (s) => getAttendanceStreak(s) >= 7,
  time_attack_10: (s) => s.timeAttackBest >= 10,
  boss_slayer: (s) => s.bossCleared.length >= 1,
};

export function dateKey(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function getAttendanceStreak(stats: UserStats): number {
  const done = new Set(stats.attendance);
  const day = new Date();
  if (!done.has(dateKey(day))) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (done.has(dateKey(day))) {
    streak += 1;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}

// What could not be written, with what the browser held under that key at the time. Reading it back keeps the
// rest of the visit going as if it had been saved, so a full or blocked storage does not stop a problem from
// being marked or hand out the same badge twice.
type Unsaved = { value: string; savedThen: string | null | undefined };
const unsaved = new Map<string, Unsaved>();

// What the browser holds under a key, or undefined when it will not say
function peek(key: string): string | null | undefined {
  try {
    return localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

function read(key: string): string | null {
  const kept = unsaved.get(key);
  if (!kept) return localStorage.getItem(key);
  const savedNow = peek(key);
  if (savedNow === undefined || savedNow === kept.savedThen) return kept.value;
  // Another tab has saved since. What it saved is the record now: ours was made without it, and saving ours
  // later would write over it. Checked on every read and not on the storage event, which comes a moment
  // after the other tab's save.
  unsaved.delete(key);
  return savedNow;
}

// Throws when the browser refuses
function store(key: string, value: string): void {
  localStorage.setItem(key, value);
  unsaved.delete(key);
}

function write(key: string, value: string): void {
  try {
    store(key, value);
  } catch {
    unsaved.set(key, { value, savedThen: peek(key) });
  }
}

// Undoes a store(). When the browser refuses this too, the old value stays in memory, so the visit goes on
// with it and the next save writes it back.
function putBack(key: string, old: string | null, kept: Unsaved | undefined): void {
  try {
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
    if (kept) unsaved.set(key, kept);
  } catch {
    const value = kept?.value ?? old;
    if (value !== null) unsaved.set(key, { value, savedThen: peek(key) });
  }
}

// Keeps a save that cannot be read under another key, because the next save writes over it.
// Only the first one is kept, so a later one cannot replace it.
function keepUnreadable(key: string): void {
  try {
    const raw = localStorage.getItem(key);
    const copyKey = `${key}_unreadable`;
    if (raw && localStorage.getItem(copyKey) === null) localStorage.setItem(copyKey, raw);
  } catch {
    // No storage or no room for a copy; the app still has to open
  }
}

// The saved value with missing parts and parts of the wrong type filled in from the sample
function mend<T>(value: unknown, sample: T): T {
  if (Array.isArray(sample)) {
    return (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : sample) as T;
  }
  if (!isObject(sample)) return typeof value === typeof sample ? (value as T) : sample;
  if (!isObject(value)) return sample;
  const mended: Record<string, unknown> = { ...sample, ...value };
  for (const key of Object.keys(sample)) mended[key] = mend(value[key], sample[key]);
  return mended as T;
}

export function getStats(): UserStats {
  const base = structuredClone(defaultStats);
  try {
    const raw = read(STATS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!isObject(parsed)) throw new Error('Not a save');
    const stats = mend(parsed, base);
    stats.inventory = Object.fromEntries(
      Object.entries(stats.inventory).filter(([, count]) => typeof count === 'number'),
    );
    if (!stats.ownedItems.includes(DEFAULT_CHARACTER)) stats.ownedItems.unshift(DEFAULT_CHARACTER);
    return stats;
  } catch {
    keepUnreadable(STATS_KEY);
    return base;
  }
}

export function saveStats(stats: UserStats): void {
  write(STATS_KEY, JSON.stringify(stats));
}

// Every star-giving action ends here: recalculates level, awards badges and saves.
function commitReward(stats: UserStats, bonusStars = 0, missionCompleted = false): RewardResult {
  const prevLevel = stats.level;
  // Level calculation: Every 10 stars = 1 level up
  stats.level = Math.max(1, Math.floor(stats.stars / 10) + 1);
  const newBadges = BADGE_DEFINITIONS.map((b) => b.id).filter(
    (id) => !stats.badges.includes(id) && BADGE_CHECKS[id](stats),
  );
  stats.badges.push(...newBadges);
  saveStats(stats);
  return {
    updatedStats: stats,
    newBadges,
    leveledUp: stats.level > prevLevel,
    bonusStars,
    missionCompleted,
  };
}

export function recordProblemResult(topicId: TopicId, isCorrect: boolean, combo = 0): RewardResult {
  const stats = getStats();
  let bonusStars = 0;

  stats.totalSolved += 1;
  const currentTopic = stats.topicProgress[topicId] || {
    solvedCount: 0,
    correctCount: 0,
    stars: 0,
  };
  currentTopic.solvedCount += 1;

  if (isCorrect) {
    stats.totalCorrect += 1;
    stats.stars += 2;
    currentTopic.correctCount += 1;
    currentTopic.stars += 2;
    stats.bestCombo = Math.max(stats.bestCombo, combo);
    if (combo > 0 && combo % 3 === 0) bonusStars += 1;
  }

  stats.topicProgress[topicId] = currentTopic;

  if (stats.boostRemaining > 0) {
    stats.boostRemaining -= 1;
    if (isCorrect) bonusStars += XP_BOOST_STARS;
  }

  const today = todayKey();
  if (stats.daily.date !== today) stats.daily = { date: today, solved: 0 };
  stats.daily.solved += 1;
  const missionCompleted =
    stats.daily.solved === DAILY_MISSION_GOAL && !stats.attendance.includes(today);
  if (missionCompleted) {
    stats.attendance.push(today);
    bonusStars += DAILY_MISSION_BONUS;
  }

  stats.stars += bonusStars;
  return commitReward(stats, bonusStars, missionCompleted);
}

export function recordWrongConquered(): RewardResult {
  const stats = getStats();
  stats.wrongConquered += 1;
  stats.stars += 1;
  return commitReward(stats);
}

export function recordTimeAttack(correctCount: number): RewardResult & { isNewBest: boolean } {
  const stats = getStats();
  const isNewBest = correctCount > stats.timeAttackBest;
  if (isNewBest) stats.timeAttackBest = correctCount;
  stats.stars += correctCount;
  return { ...commitReward(stats), isNewBest };
}

export function recordBossClear(topicId: TopicId): RewardResult {
  const stats = getStats();
  if (!stats.bossCleared.includes(topicId)) stats.bossCleared.push(topicId);
  stats.stars += BOSS_CLEAR_STARS;
  return commitReward(stats);
}

export function recordShopping(correctCount: number): RewardResult {
  const stats = getStats();
  stats.stars += correctCount * SHOPPING_STARS;
  return commitReward(stats);
}

export function buyItem(itemId: string): boolean {
  const stats = getStats();
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item || stats.ownedItems.includes(itemId)) return false;
  if (stats.stars - stats.spentStars < item.price) return false;
  stats.spentStars += item.price;
  stats.ownedItems.push(itemId);
  stats.equipped = { ...stats.equipped, [item.slot]: itemId };
  saveStats(stats);
  return true;
}

export function equipItem(itemId: string | null, slot: ShopSlot): void {
  const stats = getStats();
  if (itemId === null && slot === 'character') return; // character slot cannot be empty
  if (itemId !== null) {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item || item.slot !== slot || !stats.ownedItems.includes(itemId)) return;
  }
  stats.equipped = { ...stats.equipped, [slot]: itemId ?? undefined };
  saveStats(stats);
}

export function getEquippedCharacter(stats: UserStats): ShopItem {
  const characters = SHOP_ITEMS.filter((i) => i.slot === 'character');
  return characters.find((i) => i.id === stats.equipped.character) ?? characters[0];
}

export function buyPowerUp(id: PowerUpId): boolean {
  const stats = getStats();
  const powerUp = POWER_UPS.find((p) => p.id === id);
  const count = stats.inventory[id] ?? 0;
  if (!powerUp || count >= POWER_UP_MAX) return false;
  if (stats.stars - stats.spentStars < powerUp.price) return false;
  stats.spentStars += powerUp.price;
  stats.inventory = { ...stats.inventory, [id]: count + 1 };
  saveStats(stats);
  return true;
}

export function consumePowerUp(id: PowerUpId): boolean {
  const stats = getStats();
  const count = stats.inventory[id] ?? 0;
  if (count <= 0) return false;
  stats.inventory = { ...stats.inventory, [id]: count - 1 };
  if (id === 'xp_booster') stats.boostRemaining += XP_BOOST_PROBLEMS;
  saveStats(stats);
  return true;
}

export function getWrongNotes(): WrongNoteItem[] {
  try {
    const raw = read(WRONG_NOTES_KEY);
    if (!raw) return [];
    // Only an array has filter, so anything else ends in catch
    return JSON.parse(raw).filter(isWrongNote);
  } catch {
    keepUnreadable(WRONG_NOTES_KEY);
    return [];
  }
}

export function addWrongNote(item: WrongNoteItem): void {
  const notes = getWrongNotes();
  // Filter out duplicate problem ID
  const filtered = notes.filter((n) => n.problem.id !== item.problem.id);
  filtered.unshift(item); // Put on top
  write(WRONG_NOTES_KEY, JSON.stringify(filtered.slice(0, 50))); // max 50
}

export function removeWrongNote(problemId: string): void {
  const notes = getWrongNotes();
  const filtered = notes.filter((n) => n.problem.id !== problemId);
  write(WRONG_NOTES_KEY, JSON.stringify(filtered));
}

const isDifficulty = (v: unknown): v is Difficulty =>
  v === 'easy' || v === 'medium' || v === 'hard';

// The unit and the difficulty picked last, so the next visit goes on from there. Each is null when it was
// never picked or cannot be read. It is not part of a backup: it says where this device left off.
export function getLastChoice(): { topicId: TopicId | null; difficulty: Difficulty | null } {
  try {
    const saved: unknown = JSON.parse(read(LAST_CHOICE_KEY) ?? 'null');
    if (!isObject(saved)) throw new Error('Nothing picked yet');
    const { topicId, difficulty } = saved;
    return {
      // Every unit has an entry in the default progress
      topicId:
        typeof topicId === 'string' && Object.hasOwn(defaultStats.topicProgress, topicId)
          ? (topicId as TopicId)
          : null,
      difficulty: isDifficulty(difficulty) ? difficulty : null,
    };
  } catch {
    return { topicId: null, difficulty: null };
  }
}

export function saveLastChoice(choice: { topicId?: TopicId; difficulty?: Difficulty }): void {
  write(LAST_CHOICE_KEY, JSON.stringify({ ...getLastChoice(), ...choice }));
}

export function exportData(): string {
  return JSON.stringify(
    {
      app: 'mykid-math',
      version: 1,
      exportedAt: new Date().toISOString(),
      stats: getStats(),
      wrongNotes: getWrongNotes(),
    },
    null,
    2,
  );
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const allAre = (type: 'string' | 'number', values: unknown[]) =>
  values.every((v) => typeof v === type);

// Same types as the default stats; a missing key is fine because older backups lack newer fields and units
function fitsDefault(value: unknown, sample: unknown): boolean {
  if (Array.isArray(sample)) return Array.isArray(value) && allAre('string', value);
  if (!isObject(sample)) return typeof value === typeof sample;
  return (
    isObject(value) &&
    Object.keys(sample).every((k) => !(k in value) || fitsDefault(value[k], sample[k]))
  );
}

function isStats(stats: unknown): boolean {
  return (
    isObject(stats) &&
    typeof stats.stars === 'number' &&
    isObject(stats.topicProgress) &&
    fitsDefault(stats, defaultStats) &&
    Object.values(stats.topicProgress).every(
      (p) => isObject(p) && allAre('number', [p.solvedCount, p.correctCount, p.stars]),
    ) &&
    allAre('number', Object.values(stats.inventory ?? {}))
  );
}

// Checks what the review screen reads
function isWrongNote(note: unknown): boolean {
  if (!isObject(note) || !isObject(note.problem)) return false;
  const { id, subtopic, question, answerType, correctAnswer, explanations, visual } = note.problem;
  return (
    allAre('string', [note.id, note.userAnswer, note.solvedAt, id, subtopic, question]) &&
    (answerType === 'fraction'
      ? isObject(correctAnswer) && allAre('number', [correctAnswer.num, correctAnswer.den])
      : allAre('number', [correctAnswer]) || allAre('string', [correctAnswer])) &&
    Array.isArray(explanations) &&
    explanations.every((e) => isObject(e) && allAre('string', [e.title, e.content])) &&
    (visual === undefined || isObject(visual))
  );
}

// The backup was a good one, but the browser would not keep it
export class NotSavedError extends Error {}

export function importData(json: string): void {
  const data = JSON.parse(json);
  if (
    data?.app !== 'mykid-math' ||
    data.version !== 1 ||
    !isStats(data.stats) ||
    !Array.isArray(data.wrongNotes) ||
    !data.wrongNotes.every(isWrongNote)
  ) {
    throw new Error('Invalid backup file');
  }
  // Unlike a problem result, a backup that could not be kept must not look restored, so this one throws.
  // Both parts are kept or neither. The notes go first: they are the larger part, so a full storage refuses
  // them while nothing has changed yet, and fewer notes leave room for the records.
  try {
    // Reading first drops notes held in memory that another tab has saved over, so they are not put back
    read(WRONG_NOTES_KEY);
    const keptNotes = unsaved.get(WRONG_NOTES_KEY);
    const oldNotes = localStorage.getItem(WRONG_NOTES_KEY);
    store(WRONG_NOTES_KEY, JSON.stringify(data.wrongNotes.slice(0, 50)));
    try {
      store(STATS_KEY, JSON.stringify(data.stats));
    } catch (error) {
      putBack(WRONG_NOTES_KEY, oldNotes, keptNotes);
      throw error;
    }
  } catch (error) {
    throw new NotSavedError('The backup could not be saved', { cause: error });
  }
}
