import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";

const models = Prisma.dmmf.datamodel.models;

const tenantModels = models.filter((model) =>
  model.fields.some((field) => field.name === "organizationId"),
);

const globalUniques = [
  {
    model: "User",
    field: "email",
    reason: "login resolves a user by email before the organization is known",
  },
  {
    model: "Invitation",
    field: "code",
    reason:
      "the code is a random secret the invitee redeems without an organization",
  },
];

const isAllowed = (model: string, field: string) =>
  globalUniques.some((entry) => entry.model === model && entry.field === field);

const singleFieldUniques = (model: (typeof models)[number]) => [
  ...model.fields
    .filter((field) => field.isUnique && !field.isId)
    .map((field) => field.name),
  ...model.uniqueFields
    .filter((fields) => !fields.includes("organizationId"))
    .map((fields) => fields.join("+")),
];

describe("tenant schema invariants", () => {
  it("finds the tenant-owned models", () => {
    expect(tenantModels.length).toBeGreaterThan(0);
  });

  it.each(tenantModels.map((model) => model.name))(
    "%s has no unique without organizationId outside the allowlist",
    (name) => {
      const model = models.find((candidate) => candidate.name === name);
      expect(model).toBeDefined();
      if (!model) return;

      const leaked = singleFieldUniques(model).filter(
        (field) => !isAllowed(name, field),
      );

      expect(leaked).toEqual([]);
    },
  );

  it.each(globalUniques)(
    "$model.$field is globally unique because $reason",
    ({ model: name, field }) => {
      const model = models.find((candidate) => candidate.name === name);

      expect(model).toBeDefined();
      expect(model && singleFieldUniques(model)).toContain(field);
    },
  );
});
