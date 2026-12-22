import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { GameHub } from './components/Games/GameHub';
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
import { TopicBar } from './components/TopicBar';
import type { TopicId, UserStats } from './types/math';
import { DEFAULT_TOPIC_ID } from './utils/problemGenerators';
import { getStats, getWrongNotes, type RewardResult } from './utils/storage';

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
      <main
        // Room to scroll the problem up from behind the pad, which lies over the lower half
        className={`flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 ${isScratchPadOpen ? 'sm:pb-[480px] lg:pb-[480px]' : ''}`}
      >
        {(currentTab === 'lab' || currentTab === 'quiz') && (
          <TopicBar
            view={currentTab}
            topicId={selectedTopicId}
            onSelect={setSelectedTopicId}
            onSwitchView={() => setCurrentTab(currentTab === 'lab' ? 'quiz' : 'lab')}
          />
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
          <QuizRunner
            key={selectedTopicId}
            topicId={selectedTopicId}
            onStatsUpdated={refreshStats}
            onReward={setReward}
            onOpenScratchPad={() => setIsScratchPadOpen((open) => !open)}
          />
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
