import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { GameIcon } from './components/GameIcon';
import { GameHub } from './components/Games/GameHub';
import { GradeButtons } from './components/GradeButtons';
import { AnglesLab } from './components/Lab/AnglesLab';
import { AveragesLab } from './components/Lab/AveragesLab';
import { BarGraphsLab } from './components/Lab/BarGraphsLab';
import { BigNumbersLab } from './components/Lab/BigNumbersLab';
import { BlocksLab } from './components/Lab/BlocksLab';
import { CircleLab } from './components/Lab/CircleLab';
import { DecimalAddLab } from './components/Lab/DecimalAddLab';
import { DecimalDivLab } from './components/Lab/DecimalDivLab';
import { DecimalMulLab } from './components/Lab/DecimalMulLab';
import { DecimalsLab } from './components/Lab/DecimalsLab';
// Labs
import { FactorsLab } from './components/Lab/FactorsLab';
import { FractionAddLab } from './components/Lab/FractionAddLab';
import { FractionDivLab } from './components/Lab/FractionDivLab';
import { FractionsLab } from './components/Lab/FractionsLab';
import { GeometryLab } from './components/Lab/GeometryLab';
import { GraphsLab } from './components/Lab/GraphsLab';
import { LineGraphsLab } from './components/Lab/LineGraphsLab';
import { MixedOpsLab } from './components/Lab/MixedOpsLab';
import { MovesLab } from './components/Lab/MovesLab';
import { MulDivLab } from './components/Lab/MulDivLab';
import { PatternsLab } from './components/Lab/PatternsLab';
import { PolygonsLab } from './components/Lab/PolygonsLab';
import { PrismsLab } from './components/Lab/PrismsLab';
import { QuadsLab } from './components/Lab/QuadsLab';
import { RatiosLab } from './components/Lab/RatiosLab';
import { RelationsLab } from './components/Lab/RelationsLab';
import { RoundingLab } from './components/Lab/RoundingLab';
import { RoundSolidsLab } from './components/Lab/RoundSolidsLab';
import { SolidsLab } from './components/Lab/SolidsLab';
import { SymmetryLab } from './components/Lab/SymmetryLab';
import { TrianglesLab } from './components/Lab/TrianglesLab';
import { VolumeLab } from './components/Lab/VolumeLab';
import { Navbar, type Tab } from './components/Navbar';
import { QuizRunner } from './components/Quiz/QuizRunner';
import { ReviewNote } from './components/Review/ReviewNote';
import { RewardModal } from './components/RewardModal';
import { Roadmap } from './components/Roadmap';
import { ScratchPad } from './components/ScratchPad';
import { Shop } from './components/Shop';
import type { TopicId, UserStats } from './types/math';
import { sound } from './utils/audio';
import { DEFAULT_TOPIC_ID, TOPICS, topicGroupOf } from './utils/problemGenerators';
import { getStats, getWrongNotes, type RewardResult } from './utils/storage';

// Shows one grade at a time so 32 units stay short on a phone. The grade always follows the selected unit,
// so changing it moves to that grade's first unit and never leaves another grade's lab or quiz below.
const TopicPicker: React.FC<{ selectedTopicId: TopicId; onSelect: (id: TopicId) => void }> = ({
  selectedTopicId,
  onSelect,
}) => {
  const group = topicGroupOf(selectedTopicId);

  return (
    <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">단원 선택</div>
        <GradeButtons group={group} onChange={(g) => onSelect(g.topics[0].id)} />
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {group.topics.map((topic) => {
          const isSelected = topic.id === selectedTopicId;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => {
                sound.playPop();
                onSelect(topic.id);
              }}
              aria-pressed={isSelected}
              className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-center text-xs font-bold leading-snug transition-all ${
                isSelected
                  ? 'bg-indigo-600 text-white shadow-sm scale-102'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <img
                src={topic.image}
                alt=""
                className="h-10 w-10 object-contain"
                draggable={false}
              />
              <span>{topic.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const [currentTab, switchTab] = useState<Tab>('roadmap');
  // Tab views are swapped in place, so reset the scroll the browser would otherwise keep from the previous tab
  const setCurrentTab = (tab: Tab) => {
    switchTab(tab);
    window.scrollTo({ top: 0 });
  };
  const [selectedTopicId, setSelectedTopicId] = useState<TopicId>(DEFAULT_TOPIC_ID);
  const [stats, setStats] = useState<UserStats>(getStats());
  const [wrongNotesCount, setWrongNotesCount] = useState<number>(getWrongNotes().length);
  const [isScratchPadOpen, setIsScratchPadOpen] = useState<boolean>(false);
  const [reward, setReward] = useState<RewardResult | null>(null);

  const refreshStats = useCallback(() => {
    setStats(getStats());
    setWrongNotesCount(getWrongNotes().length);
  }, []);

  useEffect(() => {
    const handleStorage = () => refreshStats();
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [refreshStats]);

  const handleSelectTopicFromRoadmap = (topicId: TopicId) => {
    setSelectedTopicId(topicId);
    setCurrentTab('lab'); // First guide to interactive lab, or user can jump to quiz
  };

  const currentTopic = TOPICS.find((t) => t.id === selectedTopicId) || TOPICS[0];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      {/* Navigation Header */}
      <Navbar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        stats={stats}
        onOpenScratchPad={() => setIsScratchPadOpen((open) => !open)}
        wrongCount={wrongNotesCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Topic Selector Chips when in Lab or Quiz tab */}
        {(currentTab === 'lab' || currentTab === 'quiz') && (
          <TopicPicker selectedTopicId={selectedTopicId} onSelect={setSelectedTopicId} />
        )}

        {/* View Router */}
        {currentTab === 'roadmap' && (
          <Roadmap
            stats={stats}
            selectedTopicId={selectedTopicId}
            onSelectTopic={handleSelectTopicFromRoadmap}
            onOpenWrongNotes={() => setCurrentTab('review')}
            onStartQuiz={() => setCurrentTab('quiz')}
            onDataImported={refreshStats}
          />
        )}

        {currentTab === 'lab' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 bg-indigo-50/70 border border-indigo-100 p-4 rounded-2xl sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="text-xs font-bold text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200">
                  {currentTopic.grade}
                </span>
                <h2 className="mt-1 flex items-center gap-2 text-lg font-black text-slate-800">
                  <img
                    src={currentTopic.image}
                    alt=""
                    className="h-10 w-10 object-contain"
                    draggable={false}
                  />
                  {currentTopic.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{currentTopic.description}</p>
              </div>

              <button
                onClick={() => {
                  sound.playPop();
                  setCurrentTab('quiz');
                }}
                className="self-start px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow transition-all flex items-center gap-1.5 whitespace-nowrap sm:self-auto"
              >
                <span className="hidden sm:inline">이 개념으로 문제 풀기</span>
                <span className="sm:hidden">퀴즈 풀기</span>
                <GameIcon name="tabQuiz" />
              </button>
            </div>

            {/* Interactive Labs per Topic */}
            {selectedTopicId === 'bigNumbers' && <BigNumbersLab />}
            {selectedTopicId === 'angles' && <AnglesLab />}
            {selectedTopicId === 'mulDiv' && <MulDivLab />}
            {selectedTopicId === 'triangles' && <TrianglesLab />}
            {selectedTopicId === 'barGraphs' && <BarGraphsLab />}
            {selectedTopicId === 'relations' && <RelationsLab />}
            {selectedTopicId === 'fractionAdd' && <FractionAddLab />}
            {selectedTopicId === 'quads' && <QuadsLab />}
            {selectedTopicId === 'decimalAdd' && <DecimalAddLab />}
            {selectedTopicId === 'polygons' && <PolygonsLab />}
            {selectedTopicId === 'lineGraphs' && <LineGraphsLab />}
            {selectedTopicId === 'moves' && <MovesLab />}
            {selectedTopicId === 'mixedOps' && <MixedOpsLab />}
            {selectedTopicId === 'factors' && <FactorsLab />}
            {selectedTopicId === 'patterns' && <PatternsLab />}
            {selectedTopicId === 'fractions' && <FractionsLab />}
            {selectedTopicId === 'decimals' && <DecimalsLab />}
            {selectedTopicId === 'geometry' && <GeometryLab />}
            {selectedTopicId === 'rounding' && <RoundingLab />}
            {selectedTopicId === 'symmetry' && <SymmetryLab />}
            {selectedTopicId === 'decimalMul' && <DecimalMulLab />}
            {selectedTopicId === 'solids' && <SolidsLab />}
            {selectedTopicId === 'averages' && <AveragesLab />}
            {selectedTopicId === 'fractionDiv' && <FractionDivLab />}
            {selectedTopicId === 'prisms' && <PrismsLab />}
            {selectedTopicId === 'decimalDiv' && <DecimalDivLab />}
            {selectedTopicId === 'ratios' && <RatiosLab />}
            {selectedTopicId === 'graphs' && <GraphsLab />}
            {selectedTopicId === 'volume' && <VolumeLab />}
            {selectedTopicId === 'blocks' && <BlocksLab />}
            {selectedTopicId === 'circle' && <CircleLab />}
            {selectedTopicId === 'roundSolids' && <RoundSolidsLab />}
          </div>
        )}

        {currentTab === 'quiz' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 bg-white border border-slate-200 p-4 rounded-2xl sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={currentTopic.image}
                  alt=""
                  className="h-12 w-12 shrink-0 object-contain"
                  draggable={false}
                />
                <div>
                  <h2 className="text-base font-black text-slate-800">
                    {currentTopic.title} 도전 퀴즈
                  </h2>
                  <p className="text-xs text-slate-500">문제를 맞혀 별을 획득하고 레벨업하세요!</p>
                </div>
              </div>

              <button
                onClick={() => {
                  sound.playPop();
                  setCurrentTab('lab');
                }}
                className="self-start text-sm font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-200 transition-colors flex items-center gap-1 sm:self-auto"
              >
                <GameIcon name="tabLab" />
                <span className="hidden sm:inline">원리가 헷갈리면? 실험실 보기</span>
                <span className="sm:hidden">실험실 보기</span>
              </button>
            </div>

            <QuizRunner
              key={selectedTopicId}
              topicId={selectedTopicId}
              onStatsUpdated={refreshStats}
              onReward={setReward}
              onOpenScratchPad={() => setIsScratchPadOpen((open) => !open)}
            />
          </div>
        )}

        {currentTab === 'review' && (
          <ReviewNote
            onClose={() => setCurrentTab('roadmap')}
            onRefreshStats={refreshStats}
            onReward={setReward}
          />
        )}

        {currentTab === 'shop' && <Shop stats={stats} onStatsChanged={refreshStats} />}

        {currentTab === 'games' && (
          <GameHub
            onReward={(r) => {
              refreshStats();
              setReward(r);
            }}
            onStatsChanged={refreshStats}
          />
        )}
      </main>

      {/* Floating ScratchPad Modal */}
      <ScratchPad isOpen={isScratchPadOpen} onClose={() => setIsScratchPadOpen(false)} />

      <RewardModal reward={reward} onClose={() => setReward(null)} />
    </div>
  );
};

export default App;
