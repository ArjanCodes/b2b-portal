import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parseUploadedFile } from "@/lib/helpers/file-parsers";

const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const options = { selectedColumns: ["name", "email"] };

describe("parseUploadedFile", () => {
  it("stores CSV emails trimmed and lowercased", async () => {
    const file = new File(
      ["name,email\nAda,  Ada.Lovelace@Example.COM \n"],
      "learners.csv",
      { type: "text/csv" },
    );

    expect(await parseUploadedFile(file, options)).toEqual([
      { name: "Ada", email: "ada.lovelace@example.com" },
    ]);
  });

  it("reads the first XLSX sheet by column name, skipping blank rows", async () => {
    // fixtures/learners.xlsx, sheet "Learners" (a second sheet, "Other", is ignored):
    //   email                        | notes | name
    //   " Ada.Lovelace@Example.COM " | first | Ada
    //   (blank row)
    //   grace@example.com            |       | 42
    const file = new File(
      [readFileSync(new URL("fixtures/learners.xlsx", import.meta.url))],
      "learners.xlsx",
      { type: XLSX_MIME_TYPE },
    );

    expect(await parseUploadedFile(file, options)).toEqual([
      { name: "Ada", email: "ada.lovelace@example.com" },
      { name: "42", email: "grace@example.com" },
    ]);
  });

  it("leaves other columns untouched", async () => {
    const file = new File(["name,email\n Ada ,a@b.co\n"], "l.csv", {
      type: "text/csv",
    });

    const [row] = await parseUploadedFile(file, options);

    expect(row.name).toBe(" Ada ");
  });
});
