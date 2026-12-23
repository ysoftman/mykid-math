import type { ProblemVisual } from '../../types/math';
import { GAME_ASSETS, type GameAssetKey } from '../../utils/gameAssets';

type Props = Extract<ProblemVisual, { kind: 'objects' }>;

const OBJECTS: Record<Props['items'][number], { image: GameAssetKey; name: string }> = {
  can: { image: 'objCan', name: '음료수 캔' },
  'party-hat': { image: 'objPartyHat', name: '고깔모자' },
  ball: { image: 'objBall', name: '축구공' },
};

// Things from everyday life in a row, numbered ①, ②, ③ from the left
export const ObjectsDiagram = ({ items }: Props) => (
  <div className="mx-auto grid max-w-md grid-cols-3 gap-2 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
    {items.map((item, i) => (
      <div key={item} className="space-y-1 text-center">
        <div className="text-lg font-black text-violet-800">{'①②③'[i]}</div>
        <img
          src={GAME_ASSETS[OBJECTS[item].image]}
          alt={OBJECTS[item].name}
          className="mx-auto h-24 w-24 object-contain sm:h-28 sm:w-28"
          draggable={false}
        />
      </div>
    ))}
  </div>
);
