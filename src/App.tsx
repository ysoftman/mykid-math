import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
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
import { ScratchPadToggle } from './components/ScratchPadToggle';
import { Shop } from './components/Shop';
import { TopicBar } from './components/TopicBar';
import type { TopicId, UserStats } from './types/math';
import { sound } from './utils/audio';
import { DEFAULT_TOPIC_ID } from './utils/problemGenerators';
import {
  getLastChoice,
  getStats,
  getWrongNotes,
  type RewardResult,
  saveLastChoice,
} from './utils/storage';

export const App: React.FC = () => {
  const [currentTab, switchTab] = useState<Tab>('roadmap');
  // Tab views are swapped in place, so reset the scroll the browser would otherwise keep from the previous tab
  const setCurrentTab = (tab: Tab) => {
    switchTab(tab);
    window.scrollTo({ top: 0 });
  };
  // The next visit goes on with the unit picked last
  const [selectedTopicId, setTopicId] = useState<TopicId>(
    () => getLastChoice().topicId ?? DEFAULT_TOPIC_ID,
  );
  const setSelectedTopicId = (topicId: TopicId) => {
    setTopicId(topicId);
    saveLastChoice({ topicId });
  };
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

  // Closing swishes whichever control did it; opening is silent
  const closeScratchPad = useCallback(() => {
    sound.playSwish();
    setIsScratchPadOpen(false);
  }, []);
  const toggleScratchPad = () => {
    if (isScratchPadOpen) closeScratchPad();
    else setIsScratchPadOpen(true);
  };

  // The top of the open pad, where it lies over the lower part of the screen. Nothing for a closed pad, or for
  // one that takes the whole screen, as on a phone. Read from the layout, which its opening animation leaves alone.
  const padRef = useRef<HTMLDivElement>(null);
  const getPadTop = useCallback(() => {
    const pad = padRef.current?.firstElementChild;
    const menuBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    return pad instanceof HTMLElement && pad.offsetHeight > 0 && pad.offsetTop > menuBottom
      ? pad.offsetTop
      : null;
  }, []);

  // How much of the bottom of the screen the open pad covers. Whatever sticks to the bottom of the screen
  // stands on --pad-inset instead, such as the buttons under the solution of a boss battle. Measured before
  // the screen is drawn, so they never show behind the pad first.
  const [padInset, setPadInset] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      const padTop = getPadTop();
      setPadInset(padTop === null ? 0 : window.innerHeight - padTop);
    };
    measure();
    if (!isScratchPadOpen) return;
    // Turning a tablet changes the height of the pad
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isScratchPadOpen, getPadTop]);

  // The y where a box of the page stops showing: the top of the pad, or of the pad button for a box that
  // reaches under its corner
  const padButtonRef = useRef<HTMLButtonElement>(null);
  const getScreenBottom = useCallback(
    (box: DOMRect) => {
      const padTop = getPadTop();
      if (padTop !== null) return padTop;
      const button = padButtonRef.current?.getBoundingClientRect();
      return button && box.right > button.left ? button.top : window.innerHeight;
    },
    [getPadTop],
  );

  // A screen that fails to draw is left behind by moving to another tab or unit
  const screenKey = `${currentTab}:${selectedTopicId}`;

  const handleSelectTopicFromRoadmap = (topicId: TopicId) => {
    setSelectedTopicId(topicId);
    setCurrentTab('lab'); // First guide to interactive lab, or user can jump to quiz
  };

  return (
    <div
      className="min-h-screen bg-slate-50 flex flex-col text-slate-800"
      style={{ '--pad-inset': `${padInset}px` } as React.CSSProperties}
    >
      {/* Navigation Header */}
      <Navbar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        stats={stats}
        isScratchPadOpen={isScratchPadOpen}
        onToggleScratchPad={toggleScratchPad}
        wrongCount={wrongNotesCount}
      />

      {/* Main Content Area */}
      <main
        // Room to scroll the end of the page up from behind the pad button, which is clear of the page from xl
        // up, or the problem up from behind the open pad, which lies over the lower half
        className={`flex-1 max-w-5xl w-full mx-auto px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 space-y-6 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] ${isScratchPadOpen ? 'sm:pb-[480px]' : 'xl:pb-8'}`}
      >
        {/* Outside the screen it sits above, so a unit that fails to draw can still be changed */}
        {(currentTab === 'lab' || currentTab === 'quiz') && (
          <ErrorBoundary resetKey={screenKey}>
            <TopicBar
              view={currentTab}
              topicId={selectedTopicId}
              onSelect={setSelectedTopicId}
              onSwitchView={() => setCurrentTab(currentTab === 'lab' ? 'quiz' : 'lab')}
            />
          </ErrorBoundary>
        )}

        {/* The quiz stays in the page while another tab shows, so a look at the lab does not cost the problem,
            the typed answer or the combo. A new unit starts a new quiz. It comes before the other screens to
            stay clear of the space-y margin, which every child but the last gets. */}
        <div hidden={currentTab !== 'quiz'}>
          <ErrorBoundary resetKey={screenKey}>
            <QuizRunner
              key={selectedTopicId}
              topicId={selectedTopicId}
              onStatsUpdated={refreshStats}
              onReward={setReward}
              isScratchPadOpen={isScratchPadOpen}
              onToggleScratchPad={toggleScratchPad}
              isActive={currentTab === 'quiz'}
              getScreenBottom={getScreenBottom}
            />
          </ErrorBoundary>
        </div>

        {/* View Router */}
        <ErrorBoundary resetKey={screenKey}>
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

          {currentTab === 'review' && (
            <ReviewNote
              onClose={() => setCurrentTab('roadmap')}
              onRefreshStats={refreshStats}
              onReward={setReward}
              getScreenBottom={getScreenBottom}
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
        </ErrorBoundary>
      </main>

      {/* Floating ScratchPad Modal */}
      <div ref={padRef} className="contents">
        <ScratchPad isOpen={isScratchPadOpen} onClose={closeScratchPad} />
      </div>
      <ScratchPadToggle ref={padButtonRef} isOpen={isScratchPadOpen} onToggle={toggleScratchPad} />

      <RewardModal reward={reward} onClose={() => setReward(null)} />
    </div>
  );
};

export default App;
