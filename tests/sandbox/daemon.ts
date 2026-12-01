import { type ChildProcess, spawn } from "node:child_process";
import { rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { FakeServices } from "../fakes/fake-services";
import { type ResetRequest, readJson, writeDemo, writeJson } from "./demo";
import {
  APP_HOST,
  APP_PORT,
  BASE_URL,
  DATABASE_URL,
  DEFAULT_SCENARIO,
  DEMO_FILE,
  FAKE_PORT,
  LOGIN_URL,
  MONGO_DB_NAME,
  MONGO_PORT,
  MONGO_REPLICA_SET,
  PID_FILE,
  RESET_FILE,
  sandboxEnv,
  targetSandboxDatabase,
} from "./env";

const env = { ...process.env, ...sandboxEnv, NEXT_TELEMETRY_DISABLED: "1" };
const log = (message: string) => console.log(`[sandbox] ${message}`);

const startedAt = Date.now();
const IDLE_MS = Number(process.env.SANDBOX_IDLE_MINUTES ?? 30) * 60_000;
const IDLE_CHECK_MS = 30_000;
let lastActivityAt = Date.now();

let replSet: MongoMemoryReplSet | undefined;
let fake: FakeServices | undefined;
let app: ChildProcess | undefined;
let shuttingDown = false;

const run = (command: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${command} ${args.join(" ")} exited with ${code}`)),
    );
  });

const stopApp = async () => {
  if (!app || app.exitCode !== null) return;
  const exited = new Promise((resolve) => app?.once("exit", resolve));
  app.kill("SIGTERM");
  await Promise.race([exited, sleep(5_000)]);
  app.kill("SIGKILL");
};

const shutdown = async (code: number) => {
  if (shuttingDown) return;
  shuttingDown = true;
  log("shutting down");
  await stopApp();
  await fake?.stop();
  await replSet?.stop();
  log("stopped");
  process.exit(code);
};

const waitForApp = async () => {
  for (;;) {
    try {
      const response = await fetch(LOGIN_URL);
      if (response.status === 200) return;
    } catch {}
    await sleep(100);
  }
};

const assertDevAssetsAllowed = async () => {
  const response = await fetch(`${BASE_URL}/_next/sandbox-origin-check`, {
    headers: { Origin: BASE_URL },
  });
  if (response.status === 403) {
    throw new Error(
      `next dev blocks its own assets for ${BASE_URL}, so pages would not hydrate there`,
    );
  }
};

const startApp = () => {
  log(`starting next dev on port ${APP_PORT}`);
  const child = spawn(
    process.execPath,
    [
      path.resolve("node_modules/next/dist/bin/next"),
      "dev",
      "--turbo",
      "-H",
      APP_HOST,
      "-p",
      String(APP_PORT),
    ],
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  const forward = (stream: NodeJS.ReadableStream, target: NodeJS.WriteStream) =>
    stream.on("data", (chunk: Buffer) => {
      lastActivityAt = Date.now();
      target.write(chunk);
    });
  if (child.stdout) forward(child.stdout, process.stdout);
  if (child.stderr) forward(child.stderr, process.stderr);
  child.on("exit", (code) => {
    log(`next dev exited with ${code}`);
    void shutdown(code ?? 1);
  });
  return child;
};

const bootData = async () => {
  log(`starting MongoDB replica set on port ${MONGO_PORT}`);
  const mongo = MongoMemoryReplSet.create({
    replSet: { name: MONGO_REPLICA_SET, count: 1, dbName: MONGO_DB_NAME },
    instanceOpts: [{ port: MONGO_PORT }],
  });

  log(`starting fake services on port ${FAKE_PORT}`);
  fake = new FakeServices({ port: FAKE_PORT });
  const fakeStarted = fake.start();

  replSet = await mongo;
  log("MongoDB is up");

  log(`pushing the Prisma schema to ${DATABASE_URL}`);
  await run("pnpm", ["exec", "prisma", "db", "push", "--skip-generate"]);
  await fakeStarted;

  log(`seeding the ${DEFAULT_SCENARIO} scenario`);
  targetSandboxDatabase();
  const { seedScenario } = await import("./seed");
  const demo = await seedScenario(fake, DEFAULT_SCENARIO, false);
  log("seed done");
  return demo;
};

const stopWhenIdle = () => {
  setInterval(() => {
    const idleMs = Date.now() - lastActivityAt;
    if (idleMs < IDLE_MS) return;
    log(`idle for ${Math.round(idleMs / 60_000)} min, stopping`);
    void Promise.all([
      rm(DEMO_FILE, { force: true }),
      rm(PID_FILE, { force: true }),
    ]).then(() => shutdown(0));
  }, IDLE_CHECK_MS).unref();
};

const main = async () => {
  app = startApp();
  const appReady = waitForApp().then(() => log("app answers"));
  const [demo] = await Promise.all([bootData(), appReady]);
  await assertDevAssetsAllowed();
  await writeDemo({ ...demo, ready: true });
  lastActivityAt = Date.now();
  stopWhenIdle();
  log(`ready in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
  log(`ready at ${demo.baseUrl}`);
};

let resets = Promise.resolve();

const reset = async () => {
  const request = await readJson<ResetRequest>(RESET_FILE);
  if (!request || request.error || !fake) return;
  lastActivityAt = Date.now();
  try {
    log(`resetting to the ${request.scenario} scenario`);
    const { resetToScenario } = await import("./seed");
    await resetToScenario(fake, request.scenario);
    await rm(RESET_FILE, { force: true });
    lastActivityAt = Date.now();
    log("reset done");
  } catch (error) {
    log(`reset failed: ${error}`);
    await writeJson(RESET_FILE, { ...request, error: String(error) });
  }
};

process.on("SIGUSR2", () => {
  resets = resets.then(reset);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void shutdown(0);
  });
}

main().catch(async (error) => {
  console.error("[sandbox] failed to start", error);
  await shutdown(1);
});
