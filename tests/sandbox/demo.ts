import { mkdir, readFile, writeFile } from "node:fs/promises";
import { DEMO_FILE, SANDBOX_DIR } from "./env";
import type { Persona } from "./scenarios";

export type Demo = {
  ready: boolean;
  baseUrl: string;
  fakeServicesUrl: string;
  databaseUrl: string;
  scenario: string;
  personas: Record<string, Persona>;
  seeded: Record<string, string>;
};

export const readJson = async <T>(file: string): Promise<T | undefined> => {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return undefined;
  }
};

export const writeJson = async (file: string, value: unknown) => {
  await mkdir(SANDBOX_DIR, { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
};

export const readDemo = () => readJson<Demo>(DEMO_FILE);

export const writeDemo = (demo: Demo) => writeJson(DEMO_FILE, demo);

export type ResetRequest = { scenario: string; error?: string };
