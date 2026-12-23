export type TopicId =
  | 'bigNumbers'
  | 'angles'
  | 'mulDiv'
  | 'triangles'
  | 'barGraphs'
  | 'relations'
  | 'fractionAdd'
  | 'quads'
  | 'decimalAdd'
  | 'polygons'
  | 'lineGraphs'
  | 'moves'
  | 'mixedOps'
  | 'factors'
  | 'patterns'
  | 'fractions'
  | 'decimals'
  | 'geometry'
  | 'rounding'
  | 'symmetry'
  | 'decimalMul'
  | 'solids'
  | 'averages'
  | 'fractionDiv'
  | 'prisms'
  | 'decimalDiv'
  | 'ratios'
  | 'graphs'
  | 'volume'
  | 'blocks'
  | 'circle'
  | 'roundSolids';

export interface TopicInfo {
  id: TopicId;
  title: string;
  grade: string;
  image: string; // unit image
  badge: string;
  description: string;
  color: string;
  accentColor: string;
}

export type PowerUpId = 'time_charge' | 'heart_recover' | 'shield' | 'xp_booster';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type SymmetryFigureId =
  | 'square'
  | 'rectangle'
  | 'equilateral-triangle'
  | 'isosceles-triangle'
  | 'rhombus'
  | 'parallelogram'
  | 'hexagon'
  | 'trapezoid';

// Positions in the drawing, not the names shown to the child: see names in congruent-triangles
export type TriangleSideId = 'AB' | 'BC' | 'CA' | 'DE' | 'EF' | 'FD';
export type TriangleVertexId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface FigureShape {
  // Corners in order, y pointing up. Angles and proportions are drawn exactly as given.
  // Empty when only lines are drawn
  points: [number, number][];
  // Sides that do not close, such as the two sides of an angle
  open?: boolean;
  // Written under the shape, such as "가" or "①"
  title?: string;
  // One letter per corner, such as "ㄱㄴㄷ"
  names?: string;
  // Text such as "5cm" or "?" by side i, which runs from corner i to the next one
  sides?: (string | null)[];
  // Text such as "50°" or "?" inside corner i, with an arc
  angles?: (string | null)[];
  // Corners with the square mark of a right angle
  rightAngles?: number[];
  // Groups of sides of the same length, marked with one, two, … short strokes
  equalSides?: number[][];
  // 대각선 as pairs of corners
  diagonals?: [number, number][];
  // Named points that are no corners, such as the one where two 대각선 cross
  dots?: { at: [number, number]; name: string }[];
  // The number of sides is asked, so the description for a screen reader leaves it out
  asksSides?: boolean;
  // Other straight lines with an optional name or length at one end or the middle
  lines?: {
    from: [number, number];
    to: [number, number];
    text?: string;
    textAt?: 'end' | 'middle';
    dashed?: boolean;
  }[];
  // Square marks where two of the lines cross at a right angle
  rightMarks?: { at: [number, number]; toward: [[number, number], [number, number]] }[];
  // 각도기 centered on this corner, with 0° along the side to the next corner
  protractor?: number;
}

export type ProblemVisual =
  | {
      kind: 'shape-set';
      shapes: { figure: SymmetryFigureId; label: string }[];
    }
  | {
      kind: 'congruent-triangles';
      // Three letters written at the corners of each triangle, in the order A, B, C and D, E, F.
      // Missing in wrong notes saved while the questions still said ABC and DEF.
      names?: [string, string];
      // Side lengths AB, BC, CA used to draw both triangles to scale
      lengths?: [number, number, number];
      firstSides: Partial<Record<TriangleSideId, string>>;
      secondSides?: Partial<Record<TriangleSideId, string>>;
      // Angle labels such as "50°" or "?" drawn inside the corner at that vertex
      firstAngles?: Partial<Record<TriangleVertexId, string>>;
      secondAngles?: Partial<Record<TriangleVertexId, string>>;
    }
  | {
      kind: 'cuboid';
      // 가로, 세로, 높이 drawn to scale as a sketch (겨냥도)
      size: [number, number, number];
      // Text such as "5cm" or "?" written next to one 가로, 세로 and 높이 edge
      labels?: { width?: string; depth?: string; height?: string };
      highlight?: 'top' | 'bottom' | 'vertex';
    }
  | {
      kind: 'ratio-graph';
      type: 'band' | 'pie';
      title?: string;
      // percent sets the drawn size; text replaces the default "N%" caption, e.g. "?"
      items: { label: string; percent: number; text?: string }[];
    }
  | {
      kind: 'band-graphs';
      // The same survey at different times, one 띠그래프 above the other. Every band lists the items in the
      // same order, so an item keeps its color.
      bands: { title: string; items: { label: string; percent: number }[] }[];
    }
  | {
      kind: 'block-stack';
      // heights[row][col] = cubes stacked on that cell; row 0 is the back row
      heights: number[][];
      // drawn side by side in this order; side is the view from the right, layers is one floor plan per level
      views: ('iso' | 'top' | 'front' | 'side' | 'layers')[];
      // write each cell's cube count on the top view
      numbers?: boolean;
    }
  | {
      kind: 'round-solid';
      solid: 'cylinder' | 'cone' | 'sphere' | 'cylinder-net';
      // 밑면의 반지름 and 높이 drawn to scale (a sphere ignores it); a fixed shape when omitted
      size?: [number, number];
      // Text such as "5cm" or "?" written next to that length
      labels?: {
        radius?: string;
        diameter?: string;
        height?: string;
        slant?: string;
        width?: string;
      };
    }
  | {
      kind: 'objects';
      // Everyday things shaped like a 원기둥, 원뿔 or 구, numbered from the left
      items: ('can' | 'party-hat' | 'ball')[];
    }
  | {
      kind: 'number-line';
      min: number;
      max: number;
      // gap between ticks; 1 when omitted
      step?: number;
      // A closed dot includes the end (이상·이하), an open dot leaves it out (초과·미만); a missing end runs off the line
      range?: {
        from?: { value: number; closed: boolean };
        to?: { value: number; closed: boolean };
      };
    }
  | {
      kind: 'prism';
      solid: 'prism' | 'pyramid' | 'prism-net';
      // sides of the base polygon, 3 to 8
      sides: number;
      // 밑면의 한 변 and 높이 drawn to scale; a fixed shape when omitted
      size?: [number, number];
      // Text such as "5cm" or "?" written next to one base edge, the height, an edge where two side faces
      // meet, and the whole row of side faces in a net
      labels?: { base?: string; height?: string; edge?: string; width?: string };
      // Names such as "㉠" on edges of the net: 'side' is the top edge of a side face (0 = leftmost),
      // 'base' an edge of the upper base counted to the right from the one joined to the side faces
      marks?: { on: 'side' | 'base'; index: number; text: string }[];
    }
  | {
      kind: 'circle';
      half?: boolean;
      labels?: { radius?: string; diameter?: string };
      // A square the circle just fits in, or a bigger circle with the same center; shaded colors the part between
      outer?: {
        shape: 'square' | 'circle';
        // small radius ÷ big radius, circle only
        ratio?: number;
        shaded?: boolean;
        // Text for the square's side or the big circle's radius
        label?: string;
      };
    }
  | {
      kind: 'cuboid-net';
      // 가로, 세로, 높이 drawn to scale as an unfolded cross
      size: [number, number, number];
      labels?: { width?: string; depth?: string; height?: string };
      // Six letters written on the top, left, front, right, back and bottom faces in that order; none when omitted
      letters?: string;
      // One side of one face drawn thick, with an optional text next to it
      mark?: {
        face: 'top' | 'left' | 'front' | 'right' | 'back' | 'bottom';
        side: 'top' | 'right' | 'bottom' | 'left';
        text?: string;
      };
    }
  | {
      kind: 'cube-nets';
      // each net is six [row, col] cells, drawn side by side as ①②③…
      nets: [number, number][][];
    }
  | {
      kind: 'figure';
      // Drawn side by side at one scale
      shapes: FigureShape[];
      // Squares of one unit behind the shapes
      grid?: boolean;
    }
  | {
      kind: 'axis-graph';
      type: 'bar' | 'line';
      title?: string;
      // Written at the end of the value axis, such as "명" or "°C"
      unit: string;
      // Written at the end of the item axis, such as "과일" or "월"
      itemUnit?: string;
      // The value axis runs from `from` (0 when omitted; a higher start shows 물결선) to `to`, one line per `step`
      from?: number;
      to: number;
      step: number;
      // A number is written on every nth line; 5 when omitted
      labelEvery?: number;
      // null leaves the bar or the point out and writes "?" there
      items: { label: string; value: number | null }[];
      // Bars that lie down
      horizontal?: boolean;
    }
  | {
      kind: 'grid-move';
      // Grids side by side, such as 처음 도형 and ①②③
      panels: {
        title?: string;
        // squares across and down
        size: [number, number];
        // Corners of a filled figure as [x, y] in squares from the top left
        figure?: [number, number][];
        // Where the figure was before it was slid, on the same grid. The two are then named 가 and 나
        before?: [number, number][];
        // Points on the grid lines, such as ㄱ
        dots?: { at: [number, number]; name: string }[];
      }[];
    }
  | {
      kind: 'shape-pattern';
      // Squares of each stage as [row, col]; an empty stage is drawn as "?"
      stages: [number, number][][];
    }
  | {
      kind: 'place-value';
      // Digits under their places, "?" for a hidden one
      digits: string;
    }
  | {
      kind: 'fraction-bars';
      // Every bar is 1 cut into den cells
      den: number;
      bars: { filled: number; more?: number; crossed?: number }[];
    }
  | {
      kind: 'decimal-grid';
      // 10 × 10 squares worth 1 in all; filled and more count squares of 0.01
      grids: { filled: number; more?: number; crossed?: number }[];
    };

export interface StepExplanation {
  title: string;
  content: string;
}

export interface Problem {
  id: string;
  topicId: TopicId;
  subtopic: string;
  difficulty: Difficulty;
  question: string;
  context?: string; // Additional context or scenario
  visual?: ProblemVisual;
  hint: string;
  answerType: 'number' | 'fraction' | 'choice' | 'text';
  correctAnswer: number | string | { whole?: number; num: number; den: number };
  options?: string[]; // If choice
  explanations: StepExplanation[];
}

export interface UserStats {
  totalSolved: number;
  totalCorrect: number;
  stars: number;
  level: number;
  badges: string[];
  topicProgress: Record<
    TopicId,
    {
      solvedCount: number;
      correctCount: number;
      stars: number;
    }
  >;
  spentStars: number; // spendable = stars - spentStars; level still uses total stars
  bestCombo: number;
  wrongConquered: number;
  ownedItems: string[];
  equipped: { hat?: string; pet?: string; prop?: string; theme?: string; character?: string }; // character is always set by getStats
  daily: { date: string; solved: number }; // date = local 'YYYY-MM-DD'
  attendance: string[]; // local dates on which the daily mission was completed
  timeAttackBest: number;
  bossCleared: TopicId[];
  inventory: Partial<Record<PowerUpId, number>>; // power-up counts
  boostRemaining: number; // problems left with the xp booster active
}

export interface WrongNoteItem {
  id: string;
  problem: Problem;
  userAnswer: string;
  solvedAt: string;
}
