import fs from "fs/promises";
import path from "path";

export async function loadMarkdownFile(filename: string) {
  const filePath = path.join(
    process.cwd(),
    "src",
    "content",
    "courses",
    `${filename}.md`,
  );
  const fileContent = await fs.readFile(filePath, "utf8");

  return fileContent;
}
