/** Formats seconds as `MM:SS.cc` (centiseconds) for the timecode HUD. */
export function formatTimecode(seconds: number): string {
  const clamped = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const totalCentis = Math.round(clamped * 100);
  const minutes = Math.floor(totalCentis / 6000);
  const secs = Math.floor((totalCentis % 6000) / 100);
  const centis = totalCentis % 100;
  const pad = (value: number, width: number) => String(value).padStart(width, '0');
  return `${pad(minutes, 2)}:${pad(secs, 2)}.${pad(centis, 2)}`;
}
