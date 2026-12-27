import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Problem, TopicId } from '../../types/math';
import { formatAnswer } from '../../utils/answer';
import { sound } from '../../utils/audio';
import confetti from '../../utils/confetti';
import { GAME_ASSETS, type GameAssetKey } from '../../utils/gameAssets';
import { DEFAULT_TOPIC_ID, generateProblem, topicGroupOf } from '../../utils/problemGenerators';
// Aliased: biome treats a `use`-prefixed call as a React hook (useHookAtTopLevel).
import {
  BOSS_CLEAR_STARS,
  consumePowerUp,
  type RewardResult,
  recordBossClear,
} from '../../utils/storage';
import { GameIcon } from '../GameIcon';
import { GradeButtons } from '../GradeButtons';
import { MathText } from '../MathText';
import { ProblemDiagram } from '../Quiz/ProblemDiagram';
import { GameProblem } from './GameProblem';
import { PowerUpButton } from './PowerUpButton';

const BOSS_HP = 5;
const START_HEARTS = 3;
const MAX_HEARTS = 5;

// The way on from a solution. It stays at the bottom of the screen while a long solution scrolls under it,
// or on top of the open pad, which App measures into --pad-inset (0 while the pad is closed).
// Its buttons start at the left, which on a narrow screen keeps them clear of the pad button that floats
// at the bottom right.
const ACTION_BAR =
  'sticky bottom-[var(--pad-inset,0px)] z-10 flex flex-wrap gap-2 sm:gap-3 bg-linear-to-t from-white from-80% to-white/0 pt-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]';

const BOSSES: Record<TopicId, { image: GameAssetKey; name: string }> = {
  bigNumbers: { image: 'bossTreasure', name: '억만 보물 드래곤' },
  angles: { image: 'bossDino', name: '입 벌린 각도 공룡' },
  mulDiv: { image: 'bossGoblin', name: '뚝딱 곱셈 도깨비' },
  triangles: { image: 'bossTriangle', name: '뾰족뾰족 삼각형 로봇' },
  barGraphs: { image: 'bossBlocks', name: '막대 쌓기 골렘' },
  relations: { image: 'bossKnight', name: '등호 방패 기사' },
  fractionAdd: { image: 'bossChocolate', name: '분수 조각 초콜릿 괴물' },
  quads: { image: 'bossBox', name: '네모네모 상자 괴물' },
  decimalAdd: { image: 'bossGlutton', name: '소수점 먹보 괴물' },
  polygons: { image: 'bossShapes', name: '다각형 조립 로봇' },
  lineGraphs: { image: 'bossBolt', name: '꺾은선 드래곤' },
  moves: { image: 'bossWheel', name: '빙글빙글 바퀴 괴물' },
  mixedOps: { image: 'bossOni', name: '뒤죽박죽 계산 도깨비' },
  factors: { image: 'bossDragon', name: '약수 드래곤' },
  patterns: { image: 'bossRobot', name: '규칙 로봇' },
  fractions: { image: 'bossOni', name: '분수 도깨비' },
  decimals: { image: 'bossZombie', name: '소수점 좀비' },
  geometry: { image: 'bossRobot', name: '도형 로봇' },
  rounding: { image: 'bossZombie', name: '어림 좀비' },
  symmetry: { image: 'bossKnight', name: '대칭 거울 기사' },
  decimalMul: { image: 'bossZombie', name: '소수 곱셈 좀비' },
  solids: { image: 'bossBox', name: '상자 괴물' },
  averages: { image: 'bossDino', name: '가능성 공룡' },
  fractionDiv: { image: 'bossOni', name: '분수 나눗셈 도깨비' },
  prisms: { image: 'bossDragon', name: '각기둥 드래곤' },
  decimalDiv: { image: 'bossZombie', name: '소수 나눗셈 좀비' },
  ratios: { image: 'bossDino', name: '비율 공룡' },
  graphs: { image: 'bossDragon', name: '그래프 드래곤' },
  volume: { image: 'bossBox', name: '부피 상자 괴물' },
  blocks: { image: 'bossBlocks', name: '쌓기나무 골렘' },
  circle: { image: 'bossWheel', name: '동글동글 바퀴 괴물' },
  roundSolids: { image: 'bossBarrel', name: '데굴데굴 도깨비' },
};

interface BossBattleProps {
  bossCleared: TopicId[];
  heartRecovers: number;
  shields: number;
  onReward: (r: RewardResult) => void;
  onStatsChanged: () => void;
}

type Phase = 'select' | 'battle' | 'win' | 'lose';

interface MissedPanelProps {
  problem: Problem;
  blocked: boolean;
  // The answer line, for the battle to bring in sight
  headRef?: React.Ref<HTMLDivElement>;
}

// What a missed problem leaves behind: its answer and every step of the way to it. The problem is gone
// from the screen by then, so it is shown again for the steps to make sense.
export const MissedPanel: React.FC<MissedPanelProps> = ({ problem, blocked, headRef }) => (
  <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-3 text-left">
    <div
      ref={headRef}
      role="status"
      className="scroll-mt-36 font-extrabold text-rose-900 lg:scroll-mt-20"
    >
      <GameIcon name={blocked ? 'iconBlock' : 'iconCounter'} />{' '}
      {blocked ? '보호막이 막아 줘서 하트는 그대로예요!' : '앗, 보스의 반격!'} 정답은{' '}
      <strong>
        <MathText text={formatAnswer(problem)} />
      </strong>
    </div>
    <div className="bg-white p-3 rounded-xl border border-rose-100 space-y-2">
      <div className="text-xs font-bold text-slate-500">방금 푼 문제</div>
      <div className="font-bold text-slate-800 leading-relaxed">
        <MathText text={problem.question} />
      </div>
      {problem.visual && <ProblemDiagram visual={problem.visual} />}
    </div>
    <ol className="space-y-2">
      {problem.explanations.map((step, i) => (
        <li key={i} className="bg-white p-3 rounded-xl border border-rose-100 text-sm space-y-1">
          <div className="font-bold text-indigo-700">{step.title}</div>
          <div className="text-slate-700 leading-relaxed">
            <MathText text={step.content} />
          </div>
        </li>
      ))}
    </ol>
  </div>
);

export const BossBattle: React.FC<BossBattleProps> = ({
  bossCleared,
  heartRecovers,
  shields,
  onReward,
  onStatsChanged,
}) => {
  const [phase, setPhase] = useState<Phase>('select');
  const [group, setGroup] = useState(() => topicGroupOf(DEFAULT_TOPIC_ID));
  const [topicId, setTopicId] = useState<TopicId>('factors');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [hits, setHits] = useState(0);
  const [hearts, setHearts] = useState(START_HEARTS);
  const [missed, setMissed] = useState<Problem | null>(null);
  const [lastHit, setLastHit] = useState(false);
  // An unused shield stays on for the next battle. It is taken from the items only when it blocks,
  // so leaving the game with one on does not lose it.
  const [shieldOn, setShieldOn] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const problemBoxRef = useRef<HTMLDivElement>(null);
  const bossPanelRef = useRef<HTMLDivElement>(null);
  const missTopRef = useRef<HTMLDivElement>(null);

  const boss = BOSSES[topicId];

  // GameProblem focuses its answer box, which scrolls a phone past the boss. This runs after that focus,
  // and only when a battle starts, so the next problems still scroll to their answer box.
  useEffect(() => {
    if (phase === 'battle') bossPanelRef.current?.scrollIntoView({ block: 'nearest' });
  }, [phase]);

  // A solution takes the place of the problem, and a lost battle that of the whole screen, either of
  // which can leave its first lines above the screen
  useEffect(() => {
    if (missed) missTopRef.current?.scrollIntoView({ block: 'nearest' });
  }, [missed]);

  const startBattle = (id: TopicId) => {
    setTopicId(id);
    setProblem(generateProblem(id, 'hard'));
    setHits(0);
    setHearts(START_HEARTS);
    setMissed(null);
    setLastHit(false);
    setPhase('battle');
  };

  const afterPowerUp = () => {
    onStatsChanged();
    problemBoxRef.current?.querySelector('input')?.focus();
  };

  const handleHeartRecover = () => {
    if (hearts >= MAX_HEARTS || !consumePowerUp('heart_recover')) return;
    sound.playItem();
    setHearts((h) => Math.min(MAX_HEARTS, h + 1));
    afterPowerUp();
  };

  const handleShield = () => {
    if (shieldOn || shields <= 0) return;
    sound.playItem();
    setShieldOn(true);
    afterPowerUp();
  };

  const handleAnswered = (correct: boolean) => {
    if (!problem) return;
    if (correct) {
      const nextHits = hits + 1;
      setHits(nextHits);
      setLastHit(true);
      if (nextHits >= BOSS_HP) {
        const r = recordBossClear(topicId);
        onReward(r);
        sound.playFanfare();
        confetti({ particleCount: 250, spread: 120, origin: { y: 0.6 } });
        setPhase('win');
        return;
      }
      sound.playHit();
      setProblem(generateProblem(topicId, 'hard'));
      return;
    }
    setLastHit(false);
    setMissed(problem);
    const isBlocked = shieldOn && consumePowerUp('shield');
    setBlocked(isBlocked);
    if (shieldOn) {
      setShieldOn(false);
      onStatsChanged();
    }
    if (isBlocked) {
      sound.playWrong();
      return;
    }
    setHearts(hearts - 1);
    if (hearts - 1 <= 0) {
      sound.playFinish();
      setPhase('lose');
      return;
    }
    sound.playWrong();
  };

  const nextAfterMiss = () => {
    setMissed(null);
    setProblem(generateProblem(topicId, 'hard'));
  };

  if (phase === 'select') {
    return (
      <div className="bg-white rounded-2xl p-5 sm:p-8 shadow-sm border border-slate-200 space-y-4">
        <div className="text-center space-y-1">
          <img
            src={GAME_ASSETS.gameBoss}
            alt=""
            className="mx-auto h-20 w-20 object-contain"
            draggable={false}
          />
          <h3 className="text-2xl font-black text-slate-800">단원 보스전</h3>
          <p className="text-sm text-slate-600">
            어려운(상) 문제 {BOSS_HP}개를 맞혀 보스를 물리치세요! 하트는 {START_HEARTS}개예요.
            <br />
            승리하면 <GameIcon name="uiStar" className="h-4 w-4" /> {BOSS_CLEAR_STARS}개!
          </p>
        </div>
        <GradeButtons group={group} onChange={setGroup} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {group.topics.map((t) => {
            const cleared = bossCleared.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => startBattle(t.id)}
                className={`flex items-center gap-3 p-4 rounded-2xl border text-left transition-all hover:shadow-md active:scale-95 ${
                  cleared ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <GameIcon name={BOSSES[t.id].image} className="h-14 w-14" />
                <span className="flex-1 min-w-0">
                  <span className="block font-extrabold text-slate-800">{BOSSES[t.id].name}</span>
                  <span className="flex items-center gap-1 text-xs text-slate-500">
                    <img
                      src={t.image}
                      alt=""
                      className="h-5 w-5 shrink-0 object-contain"
                      draggable={false}
                    />
                    <span className="truncate">{t.title}</span>
                  </span>
                </span>
                {cleared && <GameIcon name="iconCrown" className="h-8 w-8" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (phase === 'win') {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-center space-y-4">
        <GameIcon name="resultBossWin" className="h-28 w-28" />
        <h3 className="text-2xl font-black text-slate-800">{boss.name} 격파!</h3>
        <p className="text-sm text-slate-600">
          어려운 문제 {BOSS_HP}개를 모두 맞혀 보스를 물리쳤어요!
        </p>
        <p className="text-lg font-bold text-amber-700">
          +{BOSS_CLEAR_STARS} <GameIcon name="uiStar" /> 획득!
        </p>
        <button
          type="button"
          onClick={() => setPhase('select')}
          className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl shadow-sm active:scale-95 transition-all"
        >
          다른 보스 도전하기
        </button>
      </div>
    );
  }

  if (phase === 'lose') {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-center space-y-4">
        <div ref={missTopRef} className="scroll-mt-36 space-y-4 lg:scroll-mt-20">
          <GameIcon name={boss.image} className="h-28 w-28" />
          <h3 className="text-2xl font-black text-slate-800">아쉽게 졌어요...</h3>
          <p className="text-sm text-slate-600">
            보스 체력을 {hits}/{BOSS_HP} 깎았어요. 풀이를 보고 다시 도전해 봐요!
          </p>
        </div>
        <div>
          {missed && <MissedPanel problem={missed} blocked={blocked} />}
          <div className={`${ACTION_BAR} sm:justify-center`}>
            <button
              type="button"
              onClick={() => startBattle(topicId)}
              className="px-5 sm:px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl shadow-sm active:scale-95 transition-all"
            >
              다시 도전 <GameIcon name="uiFire" />
            </button>
            <button
              type="button"
              onClick={() => setPhase('select')}
              className="px-5 sm:px-6 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl border border-slate-200 hover:bg-slate-200 active:scale-95 transition-all"
            >
              보스 고르기
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hpPercent = ((BOSS_HP - hits) / BOSS_HP) * 100;
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-8 shadow-sm border border-slate-200 space-y-5">
      {/* The scroll margin keeps the panel clear of the sticky header */}
      <div
        ref={bossPanelRef}
        className="scroll-mt-36 bg-slate-800 rounded-2xl p-4 text-white space-y-3 lg:scroll-mt-20 tablet:lg:grid tablet:lg:grid-cols-[auto_minmax(0,1fr)] tablet:lg:items-center tablet:lg:gap-x-5 tablet:lg:space-y-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 tablet:lg:col-start-2">
          <span className="font-extrabold">{boss.name}</span>
          <span className="flex items-center gap-2">
            {shieldOn && (
              <span className="flex items-center gap-1 bg-sky-100 text-sky-900 pl-1 pr-2.5 py-0.5 rounded-full text-xs font-bold">
                <img
                  src={GAME_ASSETS.shield}
                  alt=""
                  className="w-5 h-5 object-contain"
                  draggable={false}
                />
                보호막 ON
              </span>
            )}
            <span className="flex items-center" role="img" aria-label={`남은 하트 ${hearts}개`}>
              {Array.from({ length: Math.max(START_HEARTS, hearts) }).map((_, i) => (
                <img
                  key={i}
                  src={GAME_ASSETS.heart}
                  alt=""
                  className={`w-7 h-7 object-contain ${i < hearts ? '' : 'opacity-30 grayscale'}`}
                  draggable={false}
                />
              ))}
            </span>
          </span>
        </div>
        <div className="text-center tablet:lg:col-start-1 tablet:lg:row-span-2 tablet:lg:row-start-1">
          <span key={hits} className={`inline-block ${lastHit ? 'animate-bounce' : ''}`}>
            <GameIcon
              name={boss.image}
              className="h-32 w-32 sm:h-40 sm:w-40 tablet:lg:h-24 tablet:lg:w-24"
            />
          </span>
          {lastHit && !missed && (
            // Keyed so that every hit is a new message to a screen reader
            <div key={`hit${hits}`} role="status" className="text-sm font-bold text-amber-300">
              <GameIcon name="iconHit" /> 공격 성공!
            </div>
          )}
        </div>
        <div className="space-y-1 tablet:lg:col-start-2">
          <div className="flex justify-between text-xs font-bold">
            <span>보스 HP</span>
            <span>
              {BOSS_HP - hits} / {BOSS_HP}
            </span>
          </div>
          <div className="h-3 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-500 rounded-full transition-all duration-500"
              style={{ width: `${hpPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <PowerUpButton
          id="heart_recover"
          count={heartRecovers}
          onUse={handleHeartRecover}
          disabled={hearts >= MAX_HEARTS}
        />
        {/* The one that is on no longer counts as left */}
        <PowerUpButton
          id="shield"
          count={Math.max(0, shields - (shieldOn ? 1 : 0))}
          onUse={handleShield}
          disabled={shieldOn}
        />
      </div>

      {missed ? (
        <div>
          <MissedPanel problem={missed} blocked={blocked} headRef={missTopRef} />
          <div className={ACTION_BAR}>
            <button
              type="button"
              onClick={nextAfterMiss}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm active:scale-95 transition-all"
            >
              다음 문제로 공격! <GameIcon name="arrowRight" />
            </button>
          </div>
        </div>
      ) : (
        problem && (
          <div ref={problemBoxRef}>
            <GameProblem key={problem.id} problem={problem} onAnswered={handleAnswered} />
          </div>
        )
      )}
    </div>
  );
};
