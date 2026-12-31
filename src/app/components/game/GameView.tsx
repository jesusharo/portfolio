import { useRef } from 'react';
import PageTransition from '../PageTransition';
import { useCubeSize } from '../cube/useCubeSize';
import { useGame } from './useGame';
import { isSolved } from '../../lib/rubik';
import { useLanguage } from '../../context/LanguageContext';

const clock = (time: number) => {
  const seconds = Math.floor(time / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const BUTTON = 'h-11 cursor-pointer rounded-full px-6 text-[0.95rem] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-default disabled:opacity-50';

/** The project cube turned into a color puzzle. */
export default function GameView() {
  const { t } = useLanguage();
  const { size } = useCubeSize();
  const area = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const { game, shuffling, shuffle, reset } = useGame({ area, canvas, box, homeSize: size });
  const { status, turns, time } = game;
  const result = `${clock(time)} · ${turns} ${t(turns === 1 ? 'gameTurn' : 'gameTurns')}`;

  return (
    <PageTransition>
      <main ref={area} className="absolute inset-0 flex flex-col items-center overflow-hidden px-5 pb-[112px] pt-14 text-center md:px-28 md:pb-7 md:pt-8">
        <canvas ref={canvas} role="img" aria-label={t('gameCube')} className="absolute inset-0 size-full touch-none select-none [-webkit-touch-callout:none]" />
        <header className="pointer-events-none relative flex min-h-[76px] flex-col items-center md:min-h-[68px]">
          <h1 className="text-[1.35rem] font-semibold leading-snug text-white" aria-live="polite">
            {status === 'solved' ? t('gameSolved') : t('game')}
          </h1>
          <p className={`mt-1 max-w-[30rem] text-[0.9375rem] leading-snug ${status === 'ready' ? 'text-[#a3a3a3]' : 'tabular-nums text-white/80'}`}>
            {status === 'ready' ? t('gameHelp') : result}
          </p>
        </header>
        <div ref={box} aria-hidden="true" className="pointer-events-none min-h-0 w-full flex-1" />
        <div className="relative flex shrink-0 justify-center gap-3 pt-3">
          {(status === 'playing' || !isSolved(game.pieces)) && (
            <button type="button" disabled={shuffling} onClick={reset} className={`${BUTTON} bg-[#2b2b2b] text-[#c9c9c9] enabled:hover:bg-[#3a3a3a]`}>
              {t('gameReset')}
            </button>
          )}
          <button type="button" disabled={shuffling} onClick={shuffle} className={`${BUTTON} bg-[#d25d5f] text-white enabled:hover:bg-[#c25052]`}>
            {status === 'solved' ? t('gameAgain') : t('gameShuffle')}
          </button>
        </div>
      </main>
    </PageTransition>
  );
}
