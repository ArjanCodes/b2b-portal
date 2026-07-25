import path from "node:path";
import { loadMarkdownFile } from "@/lib/helpers/markdown";

export async function loadCourseContent(slug: string) {
  return loadMarkdownFile(
    path.join(
      process.cwd(),
      "src",
      "features",
      "courses",
      "content",
      `${slug}.md`,
    ),
  );
}
