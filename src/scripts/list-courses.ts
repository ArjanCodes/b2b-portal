import { logger } from "@/lib/helpers/logger";
import { listCourses, listProducts } from "@/lib/integrations/kajabi";

/**
 * Lists every Kajabi course and product on the site, with the offer ids
 * attached to each course.
 */
export const listKajabiCourses = async () => {
  const courses = await listCourses();

  logger.info(`Found ${courses.length} Kajabi course(s)`);
  for (const course of courses) {
    logger.info(
      `- ${course.id}: "${course.title}" — offers: [${course.offerIds.join(", ")}]${course.description ? "" : " (no description)"}`,
    );
  }

  const products = await listProducts();

  logger.info(`Found ${products.length} Kajabi product(s)`);
  for (const product of products) {
    logger.info(
      `- ${product.id}: "${product.title}"${product.description ? "" : " (no description)"}`,
    );
  }

  return { courses, products };
};
