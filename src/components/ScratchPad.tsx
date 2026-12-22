import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { sound } from '../utils/audio';
import { GameIcon } from './GameIcon';

interface ScratchPadProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ScratchPad: React.FC<ScratchPadProps> = ({ isOpen, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#2563eb'); // blue default
  const [lineWidth, setLineWidth] = useState(3);
  const [isEraser, setIsEraser] = useState(false);
  // CSS size and pixel ratio the canvas was last sized for
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const fitCanvas = () => {
      if (!parent.clientWidth || !parent.clientHeight) return; // closed
      const old = sizeRef.current;
      const dpr = window.devicePixelRatio || 1;
      // clientWidth/Height ignore the scale of the entrance animation. The canvas only ever grows, so turning
      // the screen and back keeps the parts of the drawing that did not fit in between.
      const width = Math.max(old.width, parent.clientWidth);
      const height = Math.max(old.height, parent.clientHeight);
      if (width === old.width && height === old.height && dpr === old.dpr) return;

      // Resizing a canvas clears it, so carry the drawing over at the same size on screen
      const drawing = document.createElement('canvas');
      drawing.width = canvas.width;
      drawing.height = canvas.height;
      drawing.getContext('2d')?.drawImage(canvas, 0, 0);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const ratio = dpr / old.dpr;
        ctx.drawImage(drawing, 0, 0, drawing.width * ratio, drawing.height * ratio);
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
      sizeRef.current = { width, height, dpr };
      // The resize also reset the pen, so a stroke in progress ends here
      setIsDrawing(false);
    };

    // Also fires when the pad opens, as its size goes from zero to the real one
    const observer = new ResizeObserver(fitCanvas);
    observer.observe(parent);
    // Zooming or moving to another monitor changes the pixel ratio without changing the size of the pad
    let ratioQuery: MediaQueryList;
    const watchRatio = () => {
      ratioQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      ratioQuery.addEventListener('change', handleRatioChange, { once: true });
    };
    const handleRatioChange = () => {
      fitCanvas();
      watchRatio();
    };
    watchRatio();
    return () => {
      observer.disconnect();
      ratioQuery.removeEventListener('change', handleRatioChange);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      sound.playSwish();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const getPoint = (canvas: HTMLCanvasElement, e: React.MouseEvent | React.TouchEvent) => {
    const rect = canvas.getBoundingClientRect();
    const { clientX, clientY } = 'touches' in e ? e.touches[0] : e;
    // Below 1 only while the entrance animation is scaling the pad
    const scale = rect.width / canvas.offsetWidth;
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getPoint(canvas, e);

    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = isEraser ? 20 : lineWidth;

    // A tap never moves, so draw its dot (a decimal point) right away
    ctx.beginPath();
    ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getPoint(canvas, e);

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    sound.playSwish();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div
      className={`${isOpen ? 'flex' : 'hidden'} fixed inset-0 sm:inset-auto sm:inset-x-0 sm:mx-auto sm:bottom-6 sm:w-[calc(min(100%,64rem)-3rem)] lg:w-[calc(min(100%,64rem)-4rem)] sm:h-[420px] tablet:h-[min(420px,44dvh)] sm:max-h-[calc(100dvh-3rem)] bg-white rounded-2xl shadow-2xl border-2 border-indigo-200 z-50 flex-col overflow-hidden animate-in fade-in zoom-in-95`}
    >
      {/* Header */}
      <div className="bg-indigo-600 text-white px-4 py-3 flex items-center justify-between select-none">
        <div className="flex items-center gap-2 font-bold text-sm">
          <GameIcon name="uiPencil" />
          <span>수학 끄적끄적 연습장</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={clearCanvas}
            className="text-xs bg-indigo-700 hover:bg-indigo-800 text-white px-3 py-1.5 rounded-xl transition-colors"
          >
            모두 지우기
          </button>
          <button
            onClick={() => {
              sound.playSwish();
              onClose();
            }}
            aria-label="연습장 닫기"
            className="w-8 h-8 tablet:w-11 rounded-xl bg-indigo-700 hover:bg-indigo-800 flex items-center justify-center font-bold text-sm"
          >
            <GameIcon name="uiCross" />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-slate-100 p-2 flex items-center justify-between gap-2 border-b border-slate-200 text-xs">
        {/* Colors */}
        <div className="flex items-center gap-1.5 tablet:gap-2.5">
          {['#1e293b', '#2563eb', '#dc2626', '#16a34a', '#9333ea'].map((c) => (
            <button
              key={c}
              onClick={() => {
                setColor(c);
                setIsEraser(false);
                sound.playPop();
              }}
              aria-label={`펜 색 ${c}`}
              aria-pressed={!isEraser && color === c}
              style={{ backgroundColor: c }}
              className={`w-6 h-6 tablet:h-11 tablet:w-11 rounded-full border-2 transition-transform ${
                !isEraser && color === c
                  ? 'scale-125 tablet:scale-105 border-white ring-2 ring-indigo-500'
                  : 'border-transparent'
              }`}
            />
          ))}
        </div>

        {/* Tools */}
        <div className="flex items-center gap-1 tablet:gap-2">
          <button
            onClick={() => {
              setLineWidth(lineWidth === 3 ? 6 : 3);
              sound.playPop();
            }}
            className="px-2.5 py-1 rounded-xl text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 font-bold"
            title="선 굵기 전환"
          >
            {lineWidth === 3 ? '굵기: 보통' : '굵기: 두껍게'}
          </button>
          <button
            onClick={() => {
              setIsEraser(false);
              sound.playPop();
            }}
            aria-pressed={!isEraser}
            className={`px-2.5 py-1 tablet:min-w-11 rounded-xl font-bold ${
              !isEraser
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            펜
          </button>
          <button
            onClick={() => {
              setIsEraser(true);
              sound.playPop();
            }}
            aria-pressed={isEraser}
            className={`px-2.5 py-1 tablet:min-w-11 rounded-xl font-bold ${
              isEraser
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            지우개
          </button>
        </div>
      </div>

      {/* Canvas Drawing Area */}
      <div className="flex-1 relative overflow-hidden bg-white touch-none cursor-crosshair">
        {/* Graph Paper Grid Background */}
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            backgroundImage:
              'linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="absolute top-0 left-0 z-10"
        />
      </div>
    </div>
  );
};
