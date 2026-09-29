export type CourseFilter = { kind: "course"; name: string } | { kind: "none" };

export function matchesCourseFilter(courses: string[], filter: CourseFilter) {
  return filter.kind === "none"
    ? courses.length === 0
    : courses.includes(filter.name);
}

export function countLearnersByCourse(learners: { courses: string[] }[]) {
  const counts = new Map<string, number>();
  let noSeat = 0;

  for (const learner of learners) {
    if (learner.courses.length === 0) noSeat++;
    for (const name of new Set(learner.courses)) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }

  return {
    total: learners.length,
    courses: [...counts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    noSeat,
  };
}
