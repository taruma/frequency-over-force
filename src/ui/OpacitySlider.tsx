import { HUD_OPACITY_MAX, HUD_OPACITY_MIN, HUD_OPACITY_STEP } from './hudLayout';
import { OpacityIcon } from './icons';

export interface OpacitySliderProps {
  /** Percent, shared by every window: moving one slider moves them all. */
  value: number;
  onChange: (percent: number) => void;
  /** Window name, for the accessible label. */
  label: string;
}

/**
 * The opacity control every window header carries in place of a settings menu.
 * One range input, so the value is continuous rather than four fixed steps, and
 * the app shell owns the value: every window shows the same number.
 */
export function OpacitySlider({ value, onChange, label }: OpacitySliderProps) {
  return (
    <label className="flex shrink-0 items-center gap-1" title={'Opacity ' + value + '%'}>
      {/* The glyph goes first in a narrow window, so the window's own name keeps its room. */}
      <OpacityIcon className="hidden h-3.5 w-3.5 shrink-0 text-text-faint @min-[400px]:block" />
      <input
        type="range"
        min={HUD_OPACITY_MIN}
        max={HUD_OPACITY_MAX}
        step={HUD_OPACITY_STEP}
        value={value}
        aria-label={label + ' opacity'}
        aria-valuetext={value + '%'}
        onChange={(event) => onChange(Number(event.target.value))}
        className="obs-opacity-slider"
      />
    </label>
  );
}
