type VirtualKeyboardProps = {
  usesAlpha: boolean;
  usesDigits: boolean;
  isLight: boolean;
  disabled: boolean;
  onChar: (char: string) => void;
  onBackspace: () => void;
  onClear: () => void;
};

const DIGIT_ROW: readonly string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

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
  usesAlpha,
  usesDigits,
  isLight,
  disabled,
  onChar,
  onBackspace,
  onClear,
}: VirtualKeyboardProps) => {
  const keyPrimary = isLight
    ? 'bg-white text-zinc-900 border-zinc-300 border-b-zinc-400 hover:bg-zinc-50 active:bg-zinc-100'
    : 'bg-zinc-800 text-zinc-100 border-zinc-600/90 border-b-zinc-600 hover:bg-zinc-700 active:bg-zinc-600';
  const keySecondary = isLight
    ? 'bg-zinc-200 text-zinc-700 border-zinc-300 border-b-zinc-400 hover:bg-zinc-300'
    : 'bg-zinc-800 text-zinc-300 border-zinc-600/80 border-b-zinc-600 hover:bg-zinc-700';

  if (!usesAlpha && usesDigits) {
    return (
      <div className="w-full max-w-[264px] mx-auto grid grid-cols-3 gap-1.5 select-none touch-manipulation">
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
              className={`h-11 rounded font-mono text-lg font-bold border border-b-[4px] transition-transform active:translate-y-[2px] active:border-b-2 cursor-pointer disabled:opacity-40 ${
                isClear || isBack ? keySecondary : keyPrimary
              }`}
            >
              {key}
            </button>
          );
        })}
      </div>
    );
  }

  const isMixed = usesAlpha && usesDigits;

  return (
    <div className="w-full max-w-[460px] mx-auto flex flex-col gap-1 select-none touch-manipulation">
      {usesDigits && (
        <div className="flex justify-center gap-1">
          {DIGIT_ROW.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={disabled}
              onPointerDown={(e) => {
                e.preventDefault();
                if (!disabled) onChar(digit);
              }}
              className={`flex-1 max-w-[40px] ${
                isMixed ? 'h-7 text-xs' : 'h-8 text-xs'
              } rounded border border-b-[3px] font-mono font-bold active:translate-y-[1px] transition-transform cursor-pointer disabled:opacity-40 ${keyPrimary}`}
            >
              {digit}
            </button>
          ))}
        </div>
      )}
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
              className={`flex-1 max-w-[40px] ${
                isMixed ? 'h-9' : 'h-10'
              } rounded border border-b-[4px] font-mono text-sm font-bold active:translate-y-[2px] active:border-b-2 transition-transform cursor-pointer disabled:opacity-40 ${keyPrimary}`}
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
              className={`px-2.5 ${
                isMixed ? 'h-9' : 'h-10'
              } rounded border border-b-[4px] font-mono text-sm font-bold active:translate-y-[2px] active:border-b-2 transition-transform cursor-pointer disabled:opacity-40 ${keySecondary}`}
            >
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
