import fs from "node:fs/promises";
import { logger } from "./logger";

export async function loadMarkdownFile(filePath: string) {
  try {
    const fileContent = await fs.readFile(filePath, "utf8");

    return fileContent;
  } catch (error) {
    logger.error(
      `Error loading markdown file ${filePath}: ${(error as Error).message}`,
    );
    return "";
  }
}
