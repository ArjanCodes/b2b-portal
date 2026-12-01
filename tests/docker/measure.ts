import { execFile, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseArgs, promisify } from "node:util";
import { runSmoke } from "./smoke";

const exec = promisify(execFile);

const STEPS = ["cold", "test", "source", "deps", "smoke"] as const;
type Step = (typeof STEPS)[number];

const { values: options } = parseArgs({
  options: {
    label: { type: "string", default: "run" },
    out: { type: "string" },
    steps: { type: "string", default: STEPS.join(",") },
    builder: { type: "string", default: "b2b-portal-measure" },
    platform: { type: "string", default: "linux/amd64" },
    "keep-image": { type: "boolean", default: false },
  },
});

const label = options.label ?? "run";
const builder = options.builder ?? "b2b-portal-measure";
const platform = options.platform ?? "linux/amd64";
const requested = new Set(
  (options.steps ?? "").split(",").filter((step) => step !== ""),
);
for (const step of requested) {
  if (!STEPS.includes(step as Step)) {
    console.error(`Unknown step "${step}". Known: ${STEPS.join(", ")}`);
    process.exit(1);
  }
}
const wants = (step: Step) => requested.has(step);

const IMAGE = "b2b-portal-measure";
const baseTag = `${IMAGE}:${label}`;
const mutatedTag = `${IMAGE}:${label}-mutated`;

type BuildRecord = {
  name: string;
  tag: string;
  ms: number;
  contextBytes: number | null;
  cachedSteps: string[];
  ranSteps: string[];
  stepSeconds: Record<string, number | undefined>;
};

const builds: BuildRecord[] = [];

const UNITS: Record<string, number> = {
  B: 1,
  kB: 1e3,
  MB: 1e6,
  GB: 1e9,
};

const parseBuildLog = (log: string) => {
  const names = new Map<string, string>();
  const cached = new Set<string>();
  const done = new Set<string>();
  const seconds = new Map<string, number>();
  let contextBytes: number | null = null;

  for (const line of log.split("\n")) {
    const named = line.match(/^#(\d+) (\[.+\] .+)$/);
    if (named) names.set(named[1], named[2]);
    const cachedLine = line.match(/^#(\d+) CACHED/);
    if (cachedLine) cached.add(cachedLine[1]);
    const doneLine = line.match(/^#(\d+) DONE ([\d.]+)s/);
    if (doneLine) {
      done.add(doneLine[1]);
      seconds.set(doneLine[1], Number(doneLine[2]));
    }
    const context = line.match(/transferring context: ([\d.]+)(B|kB|MB|GB)/);
    if (context)
      contextBytes = Math.round(Number(context[1]) * UNITS[context[2]]);
  }

  const stepNames = (ids: Iterable<string>) =>
    [...ids]
      .map((id) => names.get(id))
      .filter((name): name is string => name !== undefined);

  return {
    contextBytes,
    cachedSteps: stepNames(cached),
    ranSteps: stepNames([...done].filter((id) => !cached.has(id))),
    stepSeconds: Object.fromEntries(
      [...done]
        .filter((id) => !cached.has(id) && names.has(id))
        .map((id) => [names.get(id), seconds.get(id)]),
    ),
  };
};

const buildImage = (name: string, tag: string) =>
  new Promise<BuildRecord>((resolve, reject) => {
    console.log(`[measure] build "${name}" -> ${tag}`);
    const startedAt = performance.now();
    const child = spawn(
      "docker",
      [
        "buildx",
        "build",
        "--builder",
        builder,
        "--platform",
        platform,
        "--load",
        "--progress=plain",
        "-t",
        tag,
        ".",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let log = "";
    const collect = (chunk: Buffer) => {
      log += chunk.toString();
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.on("error", reject);
    child.on("exit", (code) => {
      const ms = Math.round(performance.now() - startedAt);
      if (code !== 0) {
        reject(
          new Error(`build "${name}" failed with ${code}\n${log.slice(-4000)}`),
        );
        return;
      }
      const record = { name, tag, ms, ...parseBuildLog(log) };
      builds.push(record);
      console.log(
        `[measure] "${name}" took ${ms} ms, ${record.cachedSteps.length} cached, ${record.ranSteps.length} ran`,
      );
      resolve(record);
    });
  });

const withEditedFile = async (
  file: string,
  edit: (original: string) => string,
  run: () => Promise<BuildRecord>,
) => {
  const original = await readFile(file, "utf8");
  await writeFile(file, edit(original));
  try {
    return await run();
  } finally {
    await writeFile(file, original);
  }
};

const stamp = () => `${Date.now()}`;

const imageBytes = async (tag: string) =>
  Number(
    (await exec("docker", ["image", "inspect", "-f", "{{.Size}}", tag])).stdout,
  );

const gzipBytes = (tag: string) =>
  new Promise<number>((resolve, reject) => {
    const save = spawn("docker", ["save", tag], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    const gzip = spawn("gzip", ["-c"], { stdio: ["pipe", "pipe", "inherit"] });
    let bytes = 0;
    save.stdout.pipe(gzip.stdin);
    gzip.stdout.on("data", (chunk: Buffer) => {
      bytes += chunk.length;
    });
    gzip.on("error", reject);
    save.on("error", reject);
    gzip.on("exit", (code) =>
      code === 0 ? resolve(bytes) : reject(new Error(`gzip exited ${code}`)),
    );
  });

const ensureBuilder = async () => {
  const { stdout } = await exec("docker", ["buildx", "ls"]);
  if (!stdout.split("\n").some((line) => line.startsWith(`${builder} `))) {
    await exec("docker", [
      "buildx",
      "create",
      "--name",
      builder,
      "--driver",
      "docker-container",
    ]);
  }
  await exec("docker", [
    "buildx",
    "inspect",
    "--builder",
    builder,
    "--bootstrap",
  ]);
};

const clearBuilderCache = () =>
  exec("docker", ["buildx", "prune", "--builder", builder, "--all", "--force"]);

type Results = {
  contextBytes?: number | null;
  coldBuildMs?: number;
  testOnlyRebuildMs?: number;
  sourceOnlyRebuildMs?: number;
  dependencyRebuildMs?: number;
  imageBytes?: number;
  imageGzipBytes?: number;
  startupMs?: number | null;
  smokeOk?: boolean;
  smokeChecks?: { name: string; ok: boolean; detail: string }[];
};

const main = async () => {
  const results: Results = {};
  await ensureBuilder();

  if (wants("cold")) {
    await clearBuilderCache();
    const cold = await buildImage("cold", baseTag);
    results.coldBuildMs = cold.ms;
    results.contextBytes = cold.contextBytes;
    results.imageBytes = await imageBytes(baseTag);
    results.imageGzipBytes = await gzipBytes(baseTag);
  }

  if (wants("test")) {
    const run = await withEditedFile(
      "tests/fakes/encoding.ts",
      (text) => `${text}\nexport const measureMarker${stamp()} = 1;\n`,
      () => buildImage("test-only change", mutatedTag),
    );
    results.testOnlyRebuildMs = run.ms;
  }

  if (wants("source")) {
    const run = await withEditedFile(
      "src/lib/helpers/date.ts",
      (text) => `${text}\nexport const measureMarker${stamp()} = 1;\n`,
      () => buildImage("source-only change", mutatedTag),
    );
    results.sourceOnlyRebuildMs = run.ms;
  }

  if (wants("deps")) {
    const run = await withEditedFile(
      "pnpm-lock.yaml",
      (text) => `${text}\n# measure ${stamp()}\n`,
      () => buildImage("dependency change", mutatedTag),
    );
    results.dependencyRebuildMs = run.ms;
  }

  if (wants("smoke")) {
    const smoke = await runSmoke({
      image: baseTag,
      platform,
      appPort: 3330,
      mongoPort: 3331,
      fakePort: 3332,
    });
    results.startupMs = smoke.startupMs;
    results.smokeOk = smoke.ok;
    results.smokeChecks = smoke.checks;
  }

  const report = {
    label,
    date: new Date().toISOString(),
    platform,
    host: `${os.platform()}/${os.arch()}`,
    steps: [...requested],
    results,
    builds,
  };
  const target =
    options.out ?? path.join("tests", "docker", "results", `${label}.json`);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`[measure] wrote ${target}`);
  console.log(JSON.stringify(results, null, 2));

  if (!options["keep-image"]) {
    await exec("docker", ["rmi", "-f", mutatedTag]).catch(() => undefined);
  }
};

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
