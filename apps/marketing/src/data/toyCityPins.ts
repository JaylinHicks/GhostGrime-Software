/**
 * Profit/loss bubbles over the Toy City hero's last frame.
 *
 * SAMPLE DATA: illustrative numbers and fictional client names, not customer results.
 * Edit freely; the layout code reads everything from here (including the screen-reader summary).
 *
 * x, y: the anchor (top of the building's roof) as a percentage of the FRAME, not the screen,
 * measured on the 16:9 last frame (public/frames/toy-city/v1/lg/0179.webp).
 * The bubble sits above its anchor.
 */
export interface ToyCityPin {
  x: number;
  y: number;
  kind: 'gain' | 'loss';
  /** Shown in the bubble, e.g. "+24%" or "−$900 / mo". */
  value: string;
  /** Losses only: the client or building name shown under the value. */
  label?: string;
  /** Plain-language version of `value` for the screen-reader summary (defaults to `value`). */
  spoken?: string;
}

export const toyCityPins: ToyCityPin[] = [
  { x: 26.1, y: 27.5, kind: 'gain', value: '+24%' },
  { x: 22.5, y: 49.5, kind: 'gain', value: '+19%' },
  { x: 38.6, y: 57.0, kind: 'gain', value: '+21%' },
  { x: 52.6, y: 55.6, kind: 'gain', value: '+16%' },
  { x: 68.2, y: 47.0, kind: 'gain', value: '+27%' },
  { x: 45.7, y: 24.0, kind: 'loss', value: '−$900 / mo', label: 'Westbrook Office Center', spoken: 'loses $900 a month' },
  { x: 65.0, y: 27.5, kind: 'loss', value: '−6% margin', label: 'Northgate Labs', spoken: 'runs at −6% margin' },
];

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** One sentence with the same information as the bubbles, for screen readers. */
export function describePins(pins: readonly ToyCityPin[]): string {
  const gains = pins.filter((p) => p.kind === 'gain').length;
  const losses = pins
    .filter((p) => p.kind === 'loss')
    .map((p) => `${p.label ?? 'one contract'} ${p.spoken ?? p.value}`);
  const n = NUMBER_WORDS[gains] ?? String(gains);
  const head = `${n} contract${gains === 1 ? ' is' : 's are'} profitable`;
  if (!losses.length) return `${head}.`;
  const tail = losses.length > 1 ? `${losses.slice(0, -1).join(', ')} and ${losses[losses.length - 1]}` : losses[0];
  return `${head}; ${tail}.`;
}
