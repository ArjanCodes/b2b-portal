import path from "path";
import { loadMarkdownFile } from "@/lib/markdown";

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
