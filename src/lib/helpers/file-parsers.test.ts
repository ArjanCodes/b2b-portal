import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";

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

  it("stores XLSX emails trimmed and lowercased", async () => {
    const sheet = XLSX.utils.json_to_sheet([
      { name: "Ada", email: " Ada.Lovelace@Example.COM " },
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Learners");
    const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    const file = new File([buffer], "learners.xlsx", { type: XLSX_MIME_TYPE });

    expect(await parseUploadedFile(file, options)).toEqual([
      { name: "Ada", email: "ada.lovelace@example.com" },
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
