export function termLabel(durationDays: number | null): string {
  if (durationDays === null) {
    return "Lifetime access";
  }

  if (durationDays % 365 === 0) {
    const years = durationDays / 365;
    return `${years}-year access`;
  }

  return `${durationDays}-day access`;
}
