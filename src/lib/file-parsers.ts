"use server";

import { parse as CSVParse } from "csv-parse/sync";
import * as XLSX from "xlsx";

type Options = {
  selectedColumns: string[];
  delimiter?: string;
};
export const parseCsv = async (file: File, options: Options) => {
  if (file.type !== "text/csv") {
    throw new Error("Invalid file type");
  }

  const parse = CSVParse(await file.text(), {
    columns: true,
    delimiter: options.delimiter || ",",
  });

  return parse.map((row: any) => {
    return options.selectedColumns.reduce<Record<string, string>>(
      (acc, column) => {
        acc[column] = row[column];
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
  const data = XLSX.utils.sheet_to_json(sheet);

  return data.map((row: any) => {
    return options.selectedColumns.reduce<Record<string, string>>(
      (acc, column) => {
        acc[column] = row[column];
        return acc;
      },
      {},
    );
  });
};
