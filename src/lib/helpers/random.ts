type AlphabetPattern = "a-z" | "A-Z" | "0-9" | "-" | "_";

export function alphabet(...patterns: AlphabetPattern[]): string {
  const patternSet = new Set<AlphabetPattern>(patterns);
  let result = "";
  for (const pattern of patternSet) {
    if (pattern === "a-z") {
      result += "abcdefghijklmnopqrstuvwxyz";
    } else if (pattern === "A-Z") {
      result += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    } else if (pattern === "0-9") {
      result += "0123456789";
    } else {
      result += pattern;
    }
  }
  return result;
}
