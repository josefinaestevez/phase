/** Older saved readings may contain a degree rounded up to 30. */
export function formatTransitDegree(degreeInSign: number, locale: string): string {
  const degree = Math.max(0, Math.min(29, Math.floor(degreeInSign)));
  return `${degree.toLocaleString(locale)}°`;
}
