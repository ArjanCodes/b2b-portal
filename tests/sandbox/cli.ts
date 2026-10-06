import { spawn } from "node:child_process";
import { mkdirSync, openSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { type ResetRequest, readDemo, readJson, writeJson } from "./demo";
import {
  DEFAULT_SCENARIO,
  DEMO_FILE,
  LOG_FILE,
  LOGIN_URL,
  PID_FILE,
  RESET_FILE,
  SANDBOX_DIR,
} from "./env";

const START_TIMEOUT_MS = 3 * 60 * 1000;
const STOP_TIMEOUT_MS = 10 * 1000;
const RESET_TIMEOUT_MS = 30 * 1000;

const appAnswers = async () => {
  try {
    return (await fetch(LOGIN_URL)).status === 200;
  } catch {
    return false;
  }
};

const readPid = async () => {
  try {
    const pid = Number.parseInt(await readFile(PID_FILE, "utf8"), 10);
    return Number.isNaN(pid) ? undefined : pid;
  } catch {
    return undefined;
  }
};

const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const printDemo = async () => {
  console.log(JSON.stringify(await readDemo(), null, 2));
};

const readyDemo = async () => {
  const demo = await readDemo();
  return demo?.ready && (await appAnswers()) ? demo : undefined;
};

const spawnDaemon = async () => {
  mkdirSync(SANDBOX_DIR, { recursive: true });
  const logFd = openSync(LOG_FILE, "a");
  const daemon = spawn(
    process.execPath,
    ["--import", "tsx", "tests/sandbox/daemon.ts"],
    { detached: true, stdio: ["ignore", logFd, logFd] },
  );
  if (!daemon.pid) throw new Error("Could not spawn the sandbox daemon");
  daemon.unref();
  await writeFile(PID_FILE, String(daemon.pid));
  return daemon.pid;
};

const start = async () => {
  if (await readyDemo()) return printDemo();

  const running = await readPid();
  const pid = running && isAlive(running) ? running : await spawnDaemon();
  const started = Date.now();
  console.error(`Starting the sandbox (pid ${pid}), log in ${LOG_FILE}`);

  while (Date.now() - started < START_TIMEOUT_MS) {
    if (!isAlive(pid)) {
      console.error(`The sandbox daemon exited. See ${LOG_FILE}`);
      process.exit(1);
    }
    if (await readyDemo()) {
      console.error(`Ready in ${Math.round((Date.now() - started) / 1000)} s`);
      return printDemo();
    }
    await sleep(500);
  }

  console.error(`The sandbox did not get ready in time. See ${LOG_FILE}`);
  process.exit(1);
};

const stop = async () => {
  const pid = await readPid();
  if (pid && isAlive(pid)) {
    process.kill(pid, "SIGTERM");
    const deadline = Date.now() + STOP_TIMEOUT_MS;
    while (isAlive(pid) && Date.now() < deadline) await sleep(200);
  }
  if (pid) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {}
  }
  await rm(DEMO_FILE, { force: true });
  await rm(PID_FILE, { force: true });
  await rm(RESET_FILE, { force: true });
  console.log("stopped");
};

const status = async () => {
  if (await readyDemo()) return printDemo();
  console.log("not running");
  process.exit(1);
};

const reset = async (scenario = DEFAULT_SCENARIO) => {
  const pid = await readPid();
  if (!pid || !isAlive(pid) || !(await readyDemo())) {
    console.error("not running. Run `pnpm sandbox start` first.");
    process.exit(1);
  }

  await writeJson(RESET_FILE, { scenario } satisfies ResetRequest);
  process.kill(pid, "SIGUSR2");

  const deadline = Date.now() + RESET_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const request = await readJson<ResetRequest>(RESET_FILE);
    if (!request) return printDemo();
    if (request.error) {
      await rm(RESET_FILE, { force: true });
      console.error(request.error);
      process.exit(1);
    }
    await sleep(200);
  }

  console.error(`The reset did not finish in time. See ${LOG_FILE}`);
  process.exit(1);
};

const commands: Record<string, (arg?: string) => Promise<void>> = {
  start,
  stop,
  status,
  reset,
};

const [command = "", arg] = process.argv.slice(2);
const handler = commands[command];

if (!handler) {
  console.error("Usage: pnpm sandbox <start|stop|status|reset [scenario]>");
  process.exit(1);
}

handler(arg)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
