import type React from 'react';
import { useState } from 'react';
import type { TopicId, UserStats } from '../types/math';
import { unlockEverything } from '../utils/devUnlock';
import { GAME_ASSETS } from '../utils/gameAssets';
import { topicGroupOf } from '../utils/problemGenerators';
import {
  BADGE_DEFINITIONS,
  exportData,
  getAttendanceStreak,
  importData,
  NotSavedError,
  SHOP_ITEMS,
  todayKey,
} from '../utils/storage';
import { DailyMission } from './DailyMission';
import { GameIcon } from './GameIcon';
import { GradeButtons } from './GradeButtons';
import { CharacterAvatar } from './Shop';

interface RoadmapProps {
  stats: UserStats;
  selectedTopicId: TopicId;
  onSelectTopic: (topicId: TopicId) => void;
  onOpenWrongNotes: () => void;
  onDataImported: () => void;
  onStartQuiz: () => void;
}

// A rate over fewer answers than this says too little about a unit
export const PRACTICE_MIN_SOLVED = 5;
// A unit whose rate is under this gets the "practice more" label
export const PRACTICE_BELOW_PERCENT = 60;

type TopicCounts = { solvedCount: number; correctCount: number };

// Right answers as a whole percent, or null for a unit with nothing solved
export function accuracyPercent({ solvedCount, correctCount }: TopicCounts): number | null {
  if (!(solvedCount > 0)) return null;
  const correct = Math.min(Math.max(correctCount, 0), solvedCount);
  return Math.round((correct / solvedCount) * 100);
}

// Judged on the percent the card shows, so the label never disagrees with the number beside it
export function needsMorePractice(progress: TopicCounts): boolean {
  const percent = accuracyPercent(progress);
  return (
    percent !== null &&
    progress.solvedCount >= PRACTICE_MIN_SOLVED &&
    percent < PRACTICE_BELOW_PERCENT
  );
}

// Safari starts a download after the click has returned, and cancels it if the address is gone by then
export const REVOKE_DELAY_MS = 40_000;

export function saveTextFile(name: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

// [current, goal] per badge, mirroring the unlock conditions in storage.ts
function badgeProgress(id: string, s: UserStats): [number, number] | null {
  switch (id) {
    case 'first_step':
      return [s.totalCorrect, 1];
    case 'factor_pro':
      return [s.topicProgress.factors.correctCount, 5];
    case 'fraction_master':
      return [s.topicProgress.fractions.correctCount, 5];
    case 'decimal_wiz':
      return [s.topicProgress.decimals.correctCount, 5];
    case 'geometry_architect':
      return [s.topicProgress.geometry.correctCount, 5];
    case 'symmetry_master':
      return [s.topicProgress.symmetry.correctCount, 5];
    case 'decimal_mul_master':
      return [s.topicProgress.decimalMul.correctCount, 5];
    case 'solids_master':
      return [s.topicProgress.solids.correctCount, 5];
    case 'averages_master':
      return [s.topicProgress.averages.correctCount, 5];
    case 'mixed_ops_master':
      return [s.topicProgress.mixedOps.correctCount, 5];
    case 'patterns_master':
      return [s.topicProgress.patterns.correctCount, 5];
    case 'ratio_master':
      return [s.topicProgress.ratios.correctCount, 5];
    case 'graphs_master':
      return [s.topicProgress.graphs.correctCount, 5];
    case 'blocks_master':
      return [s.topicProgress.blocks.correctCount, 5];
    case 'round_solids_master':
      return [s.topicProgress.roundSolids.correctCount, 5];
    case 'rounding_master':
      return [s.topicProgress.rounding.correctCount, 5];
    case 'fraction_div_master':
      return [s.topicProgress.fractionDiv.correctCount, 5];
    case 'prisms_master':
      return [s.topicProgress.prisms.correctCount, 5];
    case 'decimal_div_master':
      return [s.topicProgress.decimalDiv.correctCount, 5];
    case 'volume_master':
      return [s.topicProgress.volume.correctCount, 5];
    case 'circle_master':
      return [s.topicProgress.circle.correctCount, 5];
    case 'big_numbers_master':
      return [s.topicProgress.bigNumbers.correctCount, 5];
    case 'angles_master':
      return [s.topicProgress.angles.correctCount, 5];
    case 'mul_div_master':
      return [s.topicProgress.mulDiv.correctCount, 5];
    case 'triangles_master':
      return [s.topicProgress.triangles.correctCount, 5];
    case 'bar_graphs_master':
      return [s.topicProgress.barGraphs.correctCount, 5];
    case 'relations_master':
      return [s.topicProgress.relations.correctCount, 5];
    case 'fraction_add_master':
      return [s.topicProgress.fractionAdd.correctCount, 5];
    case 'quads_master':
      return [s.topicProgress.quads.correctCount, 5];
    case 'decimal_add_master':
      return [s.topicProgress.decimalAdd.correctCount, 5];
    case 'polygons_master':
      return [s.topicProgress.polygons.correctCount, 5];
    case 'line_graphs_master':
      return [s.topicProgress.lineGraphs.correctCount, 5];
    case 'moves_master':
      return [s.topicProgress.moves.correctCount, 5];
    case 'star_collector':
      return [s.stars, 20];
    case 'math_hero':
      return [s.level, 5];
    case 'combo_5':
      return [s.bestCombo, 5];
    case 'wrong_conqueror':
      return [s.wrongConquered, 5];
    case 'attendance_7':
      return [getAttendanceStreak(s), 7];
    case 'time_attack_10':
      return [s.timeAttackBest, 10];
    case 'boss_slayer':
      return [s.bossCleared.length, 1];
    default:
      return null;
  }
}

// A good file that the browser would not keep gets its own words, so nobody looks for a fault in the file
export const importFailureMessage = (error: unknown): string =>
  error instanceof NotSavedError
    ? '기록을 저장하지 못했어요. 지금 기록은 그대로 있어요.'
    : '올바른 기록 파일이 아니에요.';

export const Roadmap: React.FC<RoadmapProps> = ({
  stats,
  selectedTopicId,
  onSelectTopic,
  onOpenWrongNotes,
  onDataImported,
  onStartQuiz,
}) => {
  // Only the grade on show: looking at another grade leaves the chosen unit alone
  const [group, setGroup] = useState(() => topicGroupOf(selectedTopicId));
  const currentLevel = stats.level;
  const currentStars = stats.stars;
  const nextLevelStars = currentLevel * 10;
  const currentLevelBaseStars = (currentLevel - 1) * 10;
  const progressPercent = Math.min(
    100,
    Math.max(0, ((currentStars - currentLevelBaseStars) / 10) * 100),
  );
  const theme = SHOP_ITEMS.find((item) => item.id === stats.equipped.theme);
  const bannerGradient = theme?.gradient ?? 'from-indigo-700 via-indigo-600 to-violet-700';

  const handleExport = () => saveTextFile(`mykid-math-${todayKey()}.json`, exportData());

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !window.confirm('지금 기록을 불러온 파일로 바꿀까요?')) return;
    try {
      importData(await file.text());
      onDataImported();
      alert('기록을 불러왔어요!');
    } catch (error) {
      alert(importFailureMessage(error));
    }
  };

  return (
    <div className="space-y-6">
      {/* User Progress Banner */}
      <div
        className={`bg-gradient-to-r ${bannerGradient} rounded-2xl p-6 sm:p-8 ${theme?.banner ? 'pt-34 sm:pt-44' : ''} text-white shadow-lg relative overflow-hidden`}
      >
        {/* Theme scenery strip; the top padding above reserves its height */}
        {theme?.banner && (
          <img
            src={GAME_ASSETS[theme.banner]}
            alt=""
            className="absolute inset-x-0 top-0 w-full h-28 sm:h-36 object-cover mask-b-from-70%"
            draggable={false}
          />
        )}
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full text-xs font-bold tracking-wide">
              <GameIcon name="iconRocket" /> 초등 4~6학년 수학 마스터 로드맵
            </div>
            <div className="flex items-center gap-3 pt-2">
              <CharacterAvatar stats={stats} size="sm" />
              {/* Subtitle sits beside the avatar so it adds no row height */}
              <div className="space-y-1">
                <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                  Lv. {currentLevel} 수학 탐험가
                </h2>
                <p className="text-white/90 text-xs sm:text-sm break-keep">
                  문제를 맞히면 별(
                  <GameIcon name="uiStar" className="h-4 w-4" />
                  )을 모아 레벨업해요!
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {/* Inverted primary: an indigo-600 button would disappear on the indigo banner */}
              <button
                type="button"
                onClick={() => onStartQuiz()}
                className="px-6 py-3 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 text-base font-black shadow-md transition-colors"
              >
                오늘의 퀴즈 풀기 <GameIcon name="arrowRight" />
              </button>
              {/* Quick Stats Summary */}
              <div className="grid grid-cols-3 gap-4 text-center whitespace-nowrap">
                <div>
                  <div className="text-xl font-black">{stats.totalSolved}</div>
                  <div className="text-xs text-white/90">총 푼 문제</div>
                </div>
                <div>
                  <div className="text-xl font-black">{stats.totalCorrect}</div>
                  <div className="text-xs text-white/90">맞힌 문제</div>
                </div>
                <div>
                  <div className="text-xl font-black">
                    {stats.totalSolved > 0
                      ? `${Math.round((stats.totalCorrect / stats.totalSolved) * 100)}%`
                      : '0%'}
                  </div>
                  <div className="text-xs text-white/90">정답률</div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white/10 p-4 rounded-2xl border border-white/20 flex flex-col items-center min-w-[200px]">
            <div className="flex items-center gap-2">
              <img
                src={GAME_ASSETS.star}
                alt=""
                className="w-9 h-9 object-contain"
                draggable={false}
              />
              <div>
                <div className="text-xs text-white/90">지금까지 모은 별</div>
                <div className="text-3xl font-black">{currentStars}</div>
              </div>
            </div>
            <div
              role="progressbar"
              aria-label="다음 레벨까지"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressPercent)}
              className="w-full bg-black/20 h-2.5 rounded-full mt-3 overflow-hidden"
            >
              <div
                className="bg-amber-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="text-xs text-white/90 mt-1 font-semibold">
              다음 레벨까지 별 {Math.max(0, nextLevelStars - currentStars)}개 남음
            </div>
          </div>
        </div>
      </div>

      <DailyMission stats={stats} />

      {/* Topics Roadmap List */}
      <div className="space-y-4">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-lg font-bold text-slate-800">단원별 학습 코스</h3>
          <button
            type="button"
            onClick={() => onOpenWrongNotes()}
            className="self-start text-sm font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 sm:self-auto"
          >
            <GameIcon name="tabReview" />
            <span>오답 노트 보러가기</span>
          </button>
        </div>

        <GradeButtons group={group} onChange={setGroup} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {group.topics.map((topic, index) => {
            const progress = stats.topicProgress[topic.id] || {
              solvedCount: 0,
              correctCount: 0,
              stars: 0,
            };
            const percent = accuracyPercent(progress);
            const practiceMore = needsMorePractice(progress);

            return (
              <button
                type="button"
                key={topic.id}
                onClick={() => onSelectTopic(topic.id)}
                className="relative bg-white rounded-2xl p-5 border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all text-left group flex flex-col justify-between"
              >
                {/* Sits on the top edge, so the card keeps its height */}
                {practiceMore && (
                  <span className="absolute -top-3 left-4 px-2.5 py-0.5 rounded-full bg-sky-100 border border-sky-300 text-sky-800 text-xs font-bold">
                    더 연습해요
                  </span>
                )}
                <div className="space-y-3 w-full">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <img
                        src={topic.image}
                        alt=""
                        className="h-14 w-14 shrink-0 object-contain group-hover:scale-110 transition-transform"
                        draggable={false}
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-500">
                          단원 {index + 1} · {topic.grade}
                        </span>
                        <h4 className="font-extrabold text-slate-800 text-base group-hover:text-indigo-700 transition-colors">
                          {topic.title}
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 text-amber-700 text-xs font-bold">
                      <GameIcon name="star" className="h-4 w-4" />
                      <span>{progress.stars}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">{topic.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 w-full flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                  <span className="text-slate-500">
                    푼 문제: <strong className="text-slate-700">{progress.solvedCount}개</strong>{' '}
                    (정답 {progress.correctCount}개
                    {percent !== null && (
                      <>
                        {' · '}
                        <span className="sr-only">정답률 </span>
                        <strong className={practiceMore ? 'text-sky-800' : 'text-slate-700'}>
                          {percent}%
                        </strong>
                      </>
                    )}
                    )
                  </span>
                  <span className="ml-auto font-bold text-indigo-700 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    학습 시작 ➔
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Badges Earned */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
          <GameIcon name="iconTrophy" /> 획득한 업적 뱃지 ({stats.badges.length}/
          {BADGE_DEFINITIONS.length})
        </h3>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
          {BADGE_DEFINITIONS.map((badge) => {
            const unlocked = stats.badges.includes(badge.id);
            const progress = unlocked ? null : badgeProgress(badge.id, stats);
            const current = progress ? Math.min(progress[0], progress[1]) : 0;
            return (
              <div
                key={badge.id}
                className={`p-3 rounded-xl border flex items-start gap-3 ${
                  unlocked
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <GameIcon name={unlocked ? badge.image : 'badgeLocked'} className="h-9 w-9" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold">{badge.name}</div>
                  <div className={`text-xs ${unlocked ? 'text-amber-800' : 'text-slate-500'}`}>
                    {badge.desc}
                  </div>
                  {progress && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full"
                          style={{ width: `${(current / progress[1]) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-700">
                        {current}/{progress[1]}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Backup */}
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-bold">
        <span className="text-slate-500 mr-auto">기록 백업 (다른 기기로 옮기기)</span>
        {import.meta.env.DEV && (
          <button
            type="button"
            onClick={() => {
              if (!window.confirm('테스트용으로 모든 뱃지·아이템·파워업을 해제할까요?')) return;
              unlockEverything();
              onDataImported();
            }}
            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700"
          >
            테스트용 전체 해제
          </button>
        )}
        <button
          type="button"
          onClick={handleExport}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700"
        >
          <GameIcon name="iconExport" className="h-4 w-4" /> 내보내기
        </button>
        <label className="tablet:inline-flex tablet:min-h-11 tablet:items-center tablet:gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 cursor-pointer focus-within:ring-2 focus-within:ring-indigo-500">
          <GameIcon name="iconImport" className="h-4 w-4" /> 불러오기
          <input
            type="file"
            accept="application/json,.json"
            onChange={handleImport}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
};
