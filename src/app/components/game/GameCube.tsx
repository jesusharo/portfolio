import { useRef, type RefObject } from 'react';
import { useGame } from './useGame';
import { isSolved } from '../../lib/rubik';
import { useLanguage } from '../../context/LanguageContext';

const clock = (time: number) => {
  const seconds = Math.floor(time / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const BUTTON = 'h-11 cursor-pointer whitespace-nowrap rounded-full px-6 text-[0.95rem] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-default disabled:opacity-50';

interface Props {
  /** The page, all of which can be dragged to turn the cube. */
  area: RefObject<HTMLElement | null>;
  /** Distance between two pieces of the project cube, in pixels. */
  homeUnit: number;
  phone: boolean;
  /** Space between the cube and what surrounds it. */
  margin: number;
  /** Goes back to being the project cube, and tells when it is done. */
  leaving: boolean;
  onLeft: () => void;
}

/** The color puzzle that the project cube turns into. It goes in the same box as that cube. */
export default function GameCube({ area, homeUnit, phone, margin, leaving, onLeft }: Props) {
  const { t } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { game, ready, shuffling, shuffle, reset } = useGame({ area, canvas, homeUnit, leaving, onLeft });
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const { status, turns, time } = game;
  const result = `${clock(time)} · ${turns} ${t(turns === 1 ? 'gameTurn' : 'gameTurns')}`;
  const shown = `transition-opacity duration-300 motion-reduce:transition-none ${ready && !leaving ? '' : 'pointer-events-none opacity-0'}`;

  return (
    <>
      <canvas ref={canvas} role="img" aria-label={t('gameCube')} className="absolute max-w-none touch-none select-none [-webkit-touch-callout:none]" />
      <div
        aria-live="polite"
        className={`pointer-events-none absolute left-1/2 z-10 flex w-max max-w-[calc(100vw-40px)] -translate-x-1/2 text-center leading-snug ${phone ? 'top-full text-[0.8125rem]' : 'bottom-full h-11 items-center text-[0.9375rem]'} ${shown}`}
        style={phone ? { marginTop: margin + 44 + 12 } : { marginBottom: margin }}
      >
        {status === 'ready'
          ? <p className="text-[#a3a3a3]">{t(touch ? 'gameHelpTouch' : 'gameHelp')}</p>
          : <p className="tabular-nums text-white/80">{status === 'solved' && <strong className="font-semibold text-white">{t('gameSolved')} </strong>}{result}</p>}
      </div>
      <div className={`absolute left-1/2 top-full z-10 flex -translate-x-1/2 gap-3 ${shown}`} style={{ marginTop: margin }}>
        {(status === 'playing' || !isSolved(game.pieces)) && (
          <button type="button" disabled={shuffling} onClick={reset} className={`${BUTTON} bg-[#2b2b2b] text-[#c9c9c9] enabled:hover:bg-[#3a3a3a]`}>
            {t('gameReset')}
          </button>
        )}
        <button type="button" disabled={shuffling} onClick={shuffle} className={`${BUTTON} bg-[#d25d5f] text-white enabled:hover:bg-[#c25052]`}>
          {status === 'solved' ? t('gameAgain') : t('gameShuffle')}
        </button>
      </div>
    </>
  );
}
