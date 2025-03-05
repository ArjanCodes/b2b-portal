export function ellipsis(str: string, maxLength = 20): string {
  return str.length > maxLength ? str.substring(0, maxLength - 3) + "..." : str;
}
