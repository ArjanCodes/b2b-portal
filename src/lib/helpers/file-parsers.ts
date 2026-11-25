"use server";

import { parse as CSVParse } from "csv-parse/sync";
import * as XLSX from "xlsx";

import { DomainError } from "@/lib/errors";

const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type Options = {
  selectedColumns: string[];
  delimiter?: string;
};

const EMAIL_COLUMN = "email";

const normalizeCell = (column: string, value: string) =>
  column === EMAIL_COLUMN ? value.trim().toLowerCase() : value;

/**
 * Reads an uploaded spreadsheet (CSV or XLSX) into raw string rows, picking the
 * parser by MIME type so both formats share a single call site. Values in an
 * `email` column come back trimmed and lowercased. Throws a
 * `DomainError` (surfaced to the user) for any other file type.
 */
export const parseUploadedFile = async (file: File, options: Options) => {
  if (file.type === "text/csv") {
    return parseCsv(file, { ...options, delimiter: options.delimiter ?? "," });
  }
  if (file.type === XLSX_MIME_TYPE) {
    return parseXlsx(file, options);
  }
  throw new DomainError("File type not supported");
};
export const parseCsv = async (file: File, options: Options) => {
  if (file.type !== "text/csv") {
    throw new Error("Invalid file type");
  }

  const parse = CSVParse(await file.text(), {
    columns: true,
    delimiter: options.delimiter || ",",
  }) as Record<string, string>[];

  return parse.map((row) => {
    return options.selectedColumns.reduce<Record<string, string>>(
      (acc, column) => {
        acc[column] = normalizeCell(column, row[column] ?? "");
        return acc;
      },
      {},
    );
  });
};
export const parseXlsx = async (file: File, options: Options) => {
  if (
    file.type !==
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    throw new Error("Invalid file type");
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(sheet) as Record<string, unknown>[];

  return data.map((row) => {
    return options.selectedColumns.reduce<Record<string, string>>(
      (acc, column) => {
        acc[column] = normalizeCell(column, String(row[column] ?? ""));
        return acc;
      },
      {},
    );
  });
};
