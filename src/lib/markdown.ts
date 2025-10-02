import fs from "fs/promises";
import path from "path";
import { logger } from "./logger";

export async function loadMarkdownFile(filename: string) {
  try {
    const filePath = path.join(
      process.cwd(),
      "src",
      "content",
      "courses",
      `${filename}.md`,
    );
    const fileContent = await fs.readFile(filePath, "utf8");

    return fileContent;
  } catch (error) {
    logger.error(
      `Error loading markdown file ${filename}: ${(error as Error).message}`,
    );
    return "";
  }
}
