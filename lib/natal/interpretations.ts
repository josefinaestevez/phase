/** Plain-language area of life for each house, 1st to 12th. */
export const HOUSE_THEMES: readonly string[] = [
  "self, body and how you come across",
  "money, belongings and what you value",
  "communication, learning and siblings",
  "home, family and roots",
  "creativity, play and romance",
  "daily work, routines and health",
  "partnerships and close one-to-one bonds",
  "intimacy, shared resources and change",
  "travel, beliefs and higher learning",
  "career, reputation and direction",
  "friends, groups and hopes",
  "rest, solitude and the hidden",
];

export function houseTheme(house: number): string {
  return HOUSE_THEMES[house - 1] ?? "";
}

export function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th");
  return `${n}${suffix}`;
}
