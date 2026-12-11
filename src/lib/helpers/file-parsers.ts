"use server";

import { parse as CSVParse } from "csv-parse/sync";
import { readSheet } from "read-excel-file/node";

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

  // The first row holds the column names; blank rows are skipped.
  const [header = [], ...rows] = await readSheet(await file.arrayBuffer(), {
    trim: false,
  });
  const columnIndex = new Map(header.map((title, i) => [String(title), i]));

  return rows
    .filter((row) => row.some((cell) => cell !== null && cell !== ""))
    .map((row) => {
      return options.selectedColumns.reduce<Record<string, string>>(
        (acc, column) => {
          const index = columnIndex.get(column);
          const cell = index === undefined ? null : row[index];
          acc[column] = normalizeCell(column, String(cell ?? ""));
          return acc;
        },
        {},
      );
    });
};
