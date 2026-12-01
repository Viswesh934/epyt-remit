import type { GameMode } from '../../shared/types';

type VirtualKeyboardProps = {
  mode: GameMode;
  disabled: boolean;
  onChar: (char: string) => void;
  onBackspace: () => void;
  onClear: () => void;
};

const QWERTY_ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

const KEYPAD_ROWS: readonly (readonly string[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['C', '0', '⌫'],
];

export const VirtualKeyboard = ({
  mode,
  disabled,
  onChar,
  onBackspace,
  onClear,
}: VirtualKeyboardProps) => {
  if (mode === 'math') {
    return (
      <div className="w-full max-w-[280px] mx-auto grid grid-cols-3 gap-1.5 select-none touch-manipulation">
        {KEYPAD_ROWS.flat().map((key) => {
          const isClear = key === 'C';
          const isBack = key === '⌫';
          const handlePress = () => {
            if (disabled) return;
            if (isClear) {
              onClear();
            } else if (isBack) {
              onBackspace();
            } else {
              onChar(key);
            }
          };

          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onPointerDown={(e) => {
                e.preventDefault();
                handlePress();
              }}
              className={`h-11 rounded-lg font-mono text-lg font-semibold transition-colors active:scale-95 cursor-pointer disabled:opacity-40 ${
                isClear || isBack
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  : 'bg-slate-800/90 text-slate-100 hover:bg-slate-700 border border-slate-700/80'
              }`}
            >
              {key}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="w-full max-w-[460px] mx-auto flex flex-col gap-1.5 select-none touch-manipulation">
      {QWERTY_ROWS.map((row, rowIndex) => (
        <div key={rowIndex} className="flex justify-center gap-1">
          {row.map((letter) => (
            <button
              key={letter}
              type="button"
              disabled={disabled}
              onPointerDown={(e) => {
                e.preventDefault();
                if (!disabled) onChar(letter);
              }}
              className="flex-1 max-w-[40px] h-10 rounded-md bg-slate-800/90 text-slate-100 border border-slate-700/80 font-mono text-sm font-semibold hover:bg-slate-700 active:bg-slate-600 active:scale-95 transition-transform cursor-pointer disabled:opacity-40"
            >
              {letter}
            </button>
          ))}
          {rowIndex === 2 && (
            <button
              type="button"
              disabled={disabled}
              aria-label="Backspace"
              onPointerDown={(e) => {
                e.preventDefault();
                if (!disabled) onBackspace();
              }}
              className="px-2.5 h-10 rounded-md bg-slate-800 text-slate-300 border border-slate-700 font-mono text-sm font-semibold hover:bg-slate-700 active:bg-slate-600 active:scale-95 transition-transform cursor-pointer disabled:opacity-40"
            >
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
