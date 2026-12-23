// Images cut from "Math Heroes Game Asset Sheet.png", "Korean-Style Hats and Pet Icons.png",
// "Chibi Game Achievement Icons.png", "Colorful Korean Math Unit Badge Set.png",
// "Colorful Korean Game UI Asset Sheet.png", "Colorful Chibi Sticker Icon Collection.png"
// and "Glossy Cartoon Game Icon Sticker Set.png" (transparent WebP);
// shop/bill-1000 and shop/coin-* come from "Glossy Chibi Game Icon Sticker Sheet.png"
// banner-* are opaque crops of "Colorful Cartoon Game Banner Collection.png"
// topic-symmetry, badge-symmetry, lab-symmetry and sym-* come from "Colorful Geometry Sticker Sheet.png"
// topic-graphs, topic-round-solids, gr-*, bl-* and rs-* come from the grade 6 unit icon sheet
// topic-mixed-ops, topic-patterns, mx-* and pt-* come from "Colorful Math Learning Icon Sheet.png"
// topic-decimal-mul, topic-solids, topic-averages, dm-*, so-* and av-* come from "Cute Math Learning Sticker Sheet.png"
// The topic-* images of grade 4 come from the grade 4 unit icon sheet, except topic-fraction-add, which is drawn
// with code because its six slices have to be equal
// boss-dragon, boss-dino, boss-oni, boss-robot, boss-zombie and the bosses of grade 4 (boss-treasure, boss-goblin,
// boss-triangle, boss-chocolate, boss-glutton, boss-shapes, boss-bolt) come from the boss sheet
// result-duel-draw, result-review-empty, result-boss-win, gem-chest, level-up, stamp, game-shopping, icon-water,
// obj-* and topic-patterns (its beads put in a ring to fill a square) come from the extra icon sheet

import appLogo from '../assets/game/app-logo.webp';
import arrowLeft from '../assets/game/arrow-left.webp';
import arrowRight from '../assets/game/arrow-right.webp';
import avDice from '../assets/game/av-dice.webp';
import avMean from '../assets/game/av-mean.webp';
import avSpinner from '../assets/game/av-spinner.webp';
import badgeAttendance from '../assets/game/badge-attendance.webp';
import badgeBoss from '../assets/game/badge-boss.webp';
import badgeCombo from '../assets/game/badge-combo.webp';
import badgeFirstStep from '../assets/game/badge-first-step.webp';
import badgeHero from '../assets/game/badge-hero.webp';
import badgeLocked from '../assets/game/badge-locked.webp';
import badgeSpeed from '../assets/game/badge-speed.webp';
import badgeStar from '../assets/game/badge-star.webp';
import badgeSymmetry from '../assets/game/badge-symmetry.webp';
import badgeWrong from '../assets/game/badge-wrong.webp';
import bannerForest from '../assets/game/banner-forest.webp';
import bannerSea from '../assets/game/banner-sea.webp';
import bannerSunset from '../assets/game/banner-sunset.webp';
import blFloor from '../assets/game/bl-floor.webp';
import blStack from '../assets/game/bl-stack.webp';
import blViews from '../assets/game/bl-views.webp';
import bossBarrel from '../assets/game/boss-barrel.webp';
import bossBlocks from '../assets/game/boss-blocks.webp';
import bossBolt from '../assets/game/boss-bolt.webp';
import bossBox from '../assets/game/boss-box.webp';
import bossChocolate from '../assets/game/boss-chocolate.webp';
import bossDino from '../assets/game/boss-dino.webp';
import bossDragon from '../assets/game/boss-dragon.webp';
import bossGlutton from '../assets/game/boss-glutton.webp';
import bossGoblin from '../assets/game/boss-goblin.webp';
import bossKnight from '../assets/game/boss-knight.webp';
import bossOni from '../assets/game/boss-oni.webp';
import bossRobot from '../assets/game/boss-robot.webp';
import bossShapes from '../assets/game/boss-shapes.webp';
import bossTreasure from '../assets/game/boss-treasure.webp';
import bossTriangle from '../assets/game/boss-triangle.webp';
import bossWheel from '../assets/game/boss-wheel.webp';
import bossZombie from '../assets/game/boss-zombie.webp';
import coinChest from '../assets/game/coin-chest.webp';
import dmBoard from '../assets/game/dm-board.webp';
import dmCubes from '../assets/game/dm-cubes.webp';
import dmExpression from '../assets/game/dm-expression.webp';
import explorer from '../assets/game/explorer.webp';
import gameBoss from '../assets/game/game-boss.webp';
import gameShopping from '../assets/game/game-shopping.webp';
import gameTime from '../assets/game/game-time.webp';
import gemChest from '../assets/game/gem-chest.webp';
import gift from '../assets/game/gift.webp';
import grBand from '../assets/game/gr-band.webp';
import grPie from '../assets/game/gr-pie.webp';
import grSurvey from '../assets/game/gr-survey.webp';
import hatBeanie from '../assets/game/hat-beanie.webp';
import hatBunny from '../assets/game/hat-bunny.webp';
import hatCap from '../assets/game/hat-cap.webp';
import hatCaptain from '../assets/game/hat-captain.webp';
import hatCat from '../assets/game/hat-cat.webp';
import hatCowboy from '../assets/game/hat-cowboy.webp';
import hatCrown from '../assets/game/hat-crown.webp';
import hatDino from '../assets/game/hat-dino.webp';
import hatGoggles from '../assets/game/hat-goggles.webp';
import hatHeadphone from '../assets/game/hat-headphone.webp';
import hatViking from '../assets/game/hat-viking.webp';
import hatWizard from '../assets/game/hat-wizard.webp';
import heart from '../assets/game/heart.webp';
import hero from '../assets/game/hero.webp';
import iconBest from '../assets/game/icon-best.webp';
import iconBlock from '../assets/game/icon-block.webp';
import iconComboN from '../assets/game/icon-combo-n.webp';
import iconContext from '../assets/game/icon-context.webp';
import iconCorrect from '../assets/game/icon-correct.webp';
import iconCounter from '../assets/game/icon-counter.webp';
import iconCrown from '../assets/game/icon-crown.webp';
import iconExport from '../assets/game/icon-export.webp';
import iconHit from '../assets/game/icon-hit.webp';
import iconImport from '../assets/game/icon-import.webp';
import iconMission from '../assets/game/icon-mission.webp';
import iconRocket from '../assets/game/icon-rocket.webp';
import iconStreak from '../assets/game/icon-streak.webp';
import iconSyrup from '../assets/game/icon-syrup.webp';
import iconTimer from '../assets/game/icon-timer.webp';
import iconTrophy from '../assets/game/icon-trophy.webp';
import iconWater from '../assets/game/icon-water.webp';
import itemBook from '../assets/game/item-book.webp';
import itemCalculator from '../assets/game/item-calculator.webp';
import itemClover from '../assets/game/item-clover.webp';
import itemMagnet from '../assets/game/item-magnet.webp';
import itemPencil from '../assets/game/item-pencil.webp';
import itemPotion from '../assets/game/item-potion.webp';
import labCircle from '../assets/game/lab-circle.webp';
import labFractionAdd from '../assets/game/lab-fraction-add.webp';
import labFractionMul from '../assets/game/lab-fraction-mul.webp';
import labGcdLcm from '../assets/game/lab-gcd-lcm.webp';
import labSymmetry from '../assets/game/lab-symmetry.webp';
import labTiles from '../assets/game/lab-tiles.webp';
import labTrapezoid from '../assets/game/lab-trapezoid.webp';
import labTriangle from '../assets/game/lab-triangle.webp';
import levelUp from '../assets/game/level-up.webp';
import mxBrackets from '../assets/game/mx-brackets.webp';
import mxExpression from '../assets/game/mx-expression.webp';
import mxOrder from '../assets/game/mx-order.webp';
import objBall from '../assets/game/obj-ball.webp';
import objCan from '../assets/game/obj-can.webp';
import objPartyHat from '../assets/game/obj-party-hat.webp';
import petCactus from '../assets/game/pet-cactus.webp';
import petCat from '../assets/game/pet-cat.webp';
import petChick from '../assets/game/pet-chick.webp';
import petDragon from '../assets/game/pet-dragon.webp';
import petGhost from '../assets/game/pet-ghost.webp';
import petGolem from '../assets/game/pet-golem.webp';
import petHusky from '../assets/game/pet-husky.webp';
import petPanda from '../assets/game/pet-panda.webp';
import petPenguin from '../assets/game/pet-penguin.webp';
import petRobot from '../assets/game/pet-robot.webp';
import petSlime from '../assets/game/pet-slime.webp';
import petUnicorn from '../assets/game/pet-unicorn.webp';
import ptMachine from '../assets/game/pt-machine.webp';
import ptRule from '../assets/game/pt-rule.webp';
import ptTable from '../assets/game/pt-table.webp';
import quizCombo from '../assets/game/quiz-combo.webp';
import quizCorrect from '../assets/game/quiz-correct.webp';
import quizHint from '../assets/game/quiz-hint.webp';
import quizProblem from '../assets/game/quiz-problem.webp';
import quizSolution from '../assets/game/quiz-solution.webp';
import resultBest from '../assets/game/result-best.webp';
import resultBossWin from '../assets/game/result-boss-win.webp';
import resultDuelDraw from '../assets/game/result-duel-draw.webp';
import resultDuelWin from '../assets/game/result-duel-win.webp';
import resultReviewEmpty from '../assets/game/result-review-empty.webp';
import resultTimeout from '../assets/game/result-timeout.webp';
import rocket from '../assets/game/rocket.webp';
import rsCone from '../assets/game/rs-cone.webp';
import rsCylinder from '../assets/game/rs-cylinder.webp';
import rsSphere from '../assets/game/rs-sphere.webp';
import shield from '../assets/game/shield.webp';
import shopItems from '../assets/game/shop-items.webp';
import shopTitle from '../assets/game/shop-title.webp';
import slotCharacter from '../assets/game/slot-character.webp';
import slotHat from '../assets/game/slot-hat.webp';
import slotPet from '../assets/game/slot-pet.webp';
import slotProp from '../assets/game/slot-prop.webp';
import slotTheme from '../assets/game/slot-theme.webp';
import soCube from '../assets/game/so-cube.webp';
import soLabeled from '../assets/game/so-labeled.webp';
import soNet from '../assets/game/so-net.webp';
import soNetAlt from '../assets/game/so-net-alt.webp';
import soPrism from '../assets/game/so-prism.webp';
import soWire from '../assets/game/so-wire.webp';
import solver from '../assets/game/solver.webp';
import stamp from '../assets/game/stamp.webp';
import star from '../assets/game/star.webp';
import symEqual from '../assets/game/sym-equal.webp';
import symFlip from '../assets/game/sym-flip.webp';
import symSuccess from '../assets/game/sym-success.webp';
import symTurn from '../assets/game/sym-turn.webp';
import tabGames from '../assets/game/tab-games.webp';
import tabLab from '../assets/game/tab-lab.webp';
import tabQuiz from '../assets/game/tab-quiz.webp';
import tabReview from '../assets/game/tab-review.webp';
import tabRoadmap from '../assets/game/tab-roadmap.webp';
import tabShop from '../assets/game/tab-shop.webp';
import themeForest from '../assets/game/theme-forest.webp';
import themeSea from '../assets/game/theme-sea.webp';
import themeSunset from '../assets/game/theme-sunset.webp';
import time from '../assets/game/time.webp';
import topicAngles from '../assets/game/topic-angles.webp';
import topicAverages from '../assets/game/topic-averages.webp';
import topicBarGraphs from '../assets/game/topic-bar-graphs.webp';
import topicBigNumbers from '../assets/game/topic-big-numbers.webp';
import topicCircle from '../assets/game/topic-circle.webp';
import topicDecimalAdd from '../assets/game/topic-decimal-add.webp';
import topicDecimalDiv from '../assets/game/topic-decimal-div.webp';
import topicDecimalMul from '../assets/game/topic-decimal-mul.webp';
import topicDecimals from '../assets/game/topic-decimals.webp';
import topicFactors from '../assets/game/topic-factors.webp';
import topicFractionAdd from '../assets/game/topic-fraction-add.webp';
import topicFractionDiv from '../assets/game/topic-fraction-div.webp';
import topicFractions from '../assets/game/topic-fractions.webp';
import topicGeometry from '../assets/game/topic-geometry.webp';
import topicGraphs from '../assets/game/topic-graphs.webp';
import topicLineGraphs from '../assets/game/topic-line-graphs.webp';
import topicMixedOps from '../assets/game/topic-mixed-ops.webp';
import topicMoves from '../assets/game/topic-moves.webp';
import topicMulDiv from '../assets/game/topic-mul-div.webp';
import topicPatterns from '../assets/game/topic-patterns.webp';
import topicPolygons from '../assets/game/topic-polygons.webp';
import topicPrisms from '../assets/game/topic-prisms.webp';
import topicQuads from '../assets/game/topic-quads.webp';
import topicRatios from '../assets/game/topic-ratios.webp';
import topicRelations from '../assets/game/topic-relations.webp';
import topicRoundSolids from '../assets/game/topic-round-solids.webp';
import topicRounding from '../assets/game/topic-rounding.webp';
import topicSolids from '../assets/game/topic-solids.webp';
import topicSymmetry from '../assets/game/topic-symmetry.webp';
import topicTriangles from '../assets/game/topic-triangles.webp';
import topicVolume from '../assets/game/topic-volume.webp';
import uiBolt from '../assets/game/ui-bolt.webp';
import uiBulb from '../assets/game/ui-bulb.webp';
import uiCheer from '../assets/game/ui-cheer.webp';
import uiCorrect from '../assets/game/ui-correct.webp';
import uiCross from '../assets/game/ui-cross.webp';
import uiCrown from '../assets/game/ui-crown.webp';
import uiFinish from '../assets/game/ui-finish.webp';
import uiFire from '../assets/game/ui-fire.webp';
import uiParty from '../assets/game/ui-party.webp';
import uiPencil from '../assets/game/ui-pencil.webp';
import uiRedo from '../assets/game/ui-redo.webp';
import uiRocket from '../assets/game/ui-rocket.webp';
import uiSetSquare from '../assets/game/ui-set-square.webp';
import uiSoundOff from '../assets/game/ui-sound-off.webp';
import uiSoundOn from '../assets/game/ui-sound-on.webp';
import uiSparkle from '../assets/game/ui-sparkle.webp';
import uiStar from '../assets/game/ui-star.webp';
import uiSwords from '../assets/game/ui-swords.webp';
import uiTarget from '../assets/game/ui-target.webp';
import uiUndo from '../assets/game/ui-undo.webp';
import wizard from '../assets/game/wizard.webp';
import xpBooster from '../assets/game/xp-booster.webp';

export const GAME_ASSETS = {
  hero,
  solver,
  wizard,
  explorer,
  star,
  coinChest,
  gemChest,
  gift,
  rocket,
  shield,
  heart,
  time,
  xpBooster,
  gameTime,
  gameBoss,
  gameShopping,
  topicBigNumbers,
  topicAngles,
  topicMulDiv,
  topicTriangles,
  topicBarGraphs,
  topicRelations,
  topicFractionAdd,
  topicQuads,
  topicDecimalAdd,
  topicPolygons,
  topicLineGraphs,
  topicMoves,
  topicFactors,
  topicFractions,
  topicDecimals,
  topicGeometry,
  topicRatios,
  topicSymmetry,
  topicDecimalMul,
  topicSolids,
  topicAverages,
  topicMixedOps,
  mxOrder,
  mxBrackets,
  mxExpression,
  topicPatterns,
  ptTable,
  ptMachine,
  ptRule,
  topicGraphs,
  grBand,
  grPie,
  grSurvey,
  topicBlocks: blStack,
  blStack,
  blViews,
  blFloor,
  topicRoundSolids,
  topicRounding,
  topicFractionDiv,
  topicPrisms,
  topicDecimalDiv,
  topicVolume,
  topicCircle,
  rsCylinder,
  rsCone,
  rsSphere,
  objCan,
  objPartyHat,
  objBall,
  appLogo,
  tabRoadmap,
  tabLab,
  tabQuiz,
  tabReview,
  tabGames,
  tabShop,
  uiPencil,
  uiSoundOn,
  uiSoundOff,
  arrowLeft,
  arrowRight,
  uiStar,
  uiBulb,
  uiParty,
  uiSparkle,
  uiTarget,
  uiRedo,
  uiUndo,
  uiFinish,
  uiCross,
  uiBolt,
  uiCrown,
  uiRocket,
  uiFire,
  uiSwords,
  uiCheer,
  uiSetSquare,
  uiCorrect,
  bossDragon,
  bossOni,
  bossZombie,
  bossRobot,
  bossDino,
  bossKnight,
  bossBlocks,
  bossBox,
  bossWheel,
  bossBarrel,
  bossTreasure,
  bossGoblin,
  bossTriangle,
  bossChocolate,
  bossGlutton,
  bossShapes,
  bossBolt,
  badgeFirstStep,
  badgeStar,
  badgeHero,
  badgeCombo,
  badgeWrong,
  badgeAttendance,
  badgeSpeed,
  badgeBoss,
  badgeLocked,
  badgeSymmetry,
  slotCharacter,
  slotHat,
  slotPet,
  slotProp,
  slotTheme,
  themeForest,
  themeSea,
  themeSunset,
  bannerForest,
  bannerSea,
  bannerSunset,
  shopTitle,
  shopItems,
  resultBest,
  resultTimeout,
  resultBossWin,
  resultDuelWin,
  resultDuelDraw,
  resultReviewEmpty,
  levelUp,
  stamp,
  iconRocket,
  iconTrophy,
  iconMission,
  iconStreak,
  iconExport,
  iconImport,
  iconContext,
  iconComboN,
  iconBest,
  iconCrown,
  iconTimer,
  iconCorrect,
  iconWater,
  iconHit,
  iconCounter,
  iconBlock,
  iconSyrup,
  labTiles,
  labGcdLcm,
  labFractionAdd,
  labFractionMul,
  labTriangle,
  labTrapezoid,
  labCircle,
  labSymmetry,
  symEqual,
  symFlip,
  symTurn,
  symSuccess,
  dmExpression,
  dmBoard,
  dmCubes,
  soPrism,
  soCube,
  soLabeled,
  soNet,
  soNetAlt,
  soWire,
  avMean,
  avDice,
  avSpinner,
  quizProblem,
  quizCombo,
  quizCorrect,
  quizHint,
  quizSolution,
  hatCap,
  hatCaptain,
  hatWizard,
  hatCrown,
  hatBeanie,
  hatBunny,
  hatCat,
  hatCowboy,
  hatDino,
  hatGoggles,
  hatHeadphone,
  hatViking,
  petHusky,
  petCat,
  petPenguin,
  petDragon,
  petCactus,
  petChick,
  petGhost,
  petGolem,
  petPanda,
  petRobot,
  petSlime,
  petUnicorn,
  itemBook,
  itemCalculator,
  itemClover,
  itemMagnet,
  itemPencil,
  itemPotion,
} as const;

export type GameAssetKey = keyof typeof GAME_ASSETS;
