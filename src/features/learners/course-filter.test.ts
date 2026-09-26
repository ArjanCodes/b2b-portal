import { describe, expect, it } from "vitest";
import { countLearnersByCourse, matchesCourseFilter } from "./course-filter";

describe("matchesCourseFilter", () => {
  it("matches learners holding the selected course", () => {
    const filter = { kind: "course", name: "Python" } as const;

    expect(matchesCourseFilter(["Python", "Rust"], filter)).toBe(true);
    expect(matchesCourseFilter(["Rust"], filter)).toBe(false);
    expect(matchesCourseFilter([], filter)).toBe(false);
  });

  it("matches only learners without courses for the no seat filter", () => {
    const filter = { kind: "none" } as const;

    expect(matchesCourseFilter([], filter)).toBe(true);
    expect(matchesCourseFilter(["Python"], filter)).toBe(false);
  });
});

describe("countLearnersByCourse", () => {
  it("counts learners per course, sorted by name, and those without a seat", () => {
    const counts = countLearnersByCourse([
      { courses: ["Rust", "Python"] },
      { courses: ["Python", "Python"] },
      { courses: [] },
      { courses: [] },
    ]);

    expect(counts).toEqual({
      total: 4,
      courses: [
        { name: "Python", count: 2 },
        { name: "Rust", count: 1 },
      ],
      noSeat: 2,
    });
  });

  it("returns zero counts for no learners", () => {
    expect(countLearnersByCourse([])).toEqual({
      total: 0,
      courses: [],
      noSeat: 0,
    });
  });
});
