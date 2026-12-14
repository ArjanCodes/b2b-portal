import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";

const exec = promisify(execFile);

const CONTAINER = "b2b-portal-measure-smoke";
const DOCKER_HOST_NAME = "host.docker.internal";
const COURSE_SENTENCE = "distinguish exceptional developers in the AI era";
const READY_TIMEOUT_MS = 5 * 60 * 1000;

export type SmokeCheck = { name: string; ok: boolean; detail: string };

export type SmokeResult = {
  image: string;
  ok: boolean;
  startupMs: number | null;
  checks: SmokeCheck[];
};

type SmokeOptions = {
  image: string;
  platform: string;
  appPort: number;
  fakePort: number;
  mongoPort: number;
};

const docker = (...args: string[]) => exec("docker", args);

const removeContainer = async () => {
  await docker("rm", "-f", CONTAINER).catch(() => undefined);
};

const containerLogs = async () => {
  const { stdout, stderr } = await docker("logs", "--tail", "40", CONTAINER);
  return `${stdout}${stderr}`;
};

const cookieHeaderOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

export const runSmoke = async (options: SmokeOptions): Promise<SmokeResult> => {
  process.env.SANDBOX_APP_PORT = String(options.appPort);
  process.env.SANDBOX_FAKE_PORT = String(options.fakePort);
  process.env.SANDBOX_MONGO_PORT = String(options.mongoPort);

  const env = await import("../sandbox/env");
  env.targetSandboxDatabase();
  const { MongoMemoryReplSet } = await import("mongodb-memory-server");
  const { FakeServices } = await import("../fakes/fake-services");
  const { seedScenario } = await import("../sandbox/seed");
  const { prisma } = await import("../helpers/db");
  const { hashApiKey } = await import("../helpers/api-key");
  const { missingIndexes } = await import("../../prisma/indexes.mts");

  const baseUrl = `http://127.0.0.1:${options.appPort}`;
  const checks: SmokeCheck[] = [];
  const check = (name: string, ok: boolean, detail: string) => {
    checks.push({ name, ok, detail });
    console.log(`[smoke] ${ok ? "ok  " : "FAIL"} ${name}: ${detail}`);
    return ok;
  };

  const replSet = await MongoMemoryReplSet.create({
    replSet: {
      name: env.MONGO_REPLICA_SET,
      count: 1,
      dbName: env.MONGO_DB_NAME,
    },
    instanceOpts: [{ port: env.MONGO_PORT }],
  });
  const fake = new FakeServices({ port: env.FAKE_PORT, host: "0.0.0.0" });
  let startupMs: number | null = null;

  try {
    // No `prisma db push`: the container creates the indexes when it starts.
    await fake.start();
    const demo = await seedScenario(fake, "default", true);
    const owner = demo.personas.owner;

    const organization = await prisma.organization.findFirstOrThrow({
      where: { name: "Acme Learning" },
    });
    const course = await prisma.course.findUniqueOrThrow({
      where: { slug: "tsdm" },
    });
    const apiKey = randomBytes(32).toString("hex");
    await prisma.organization.update({
      where: { id: organization.id },
      data: { apiKey: await hashApiKey(apiKey) },
    });

    const toContainerUrl = (value: string) =>
      value.replaceAll("127.0.0.1", DOCKER_HOST_NAME);
    const { PORT: _port, DATABASE_URL: _url, ...appEnv } = env.sandboxEnv;
    const containerEnv: Record<string, string> = {
      ...Object.fromEntries(
        Object.entries(appEnv).map(([key, value]) => [
          key,
          toContainerUrl(value),
        ]),
      ),
      DATABASE_URL: `mongodb://${DOCKER_HOST_NAME}:${env.MONGO_PORT}/${env.MONGO_DB_NAME}?directConnection=true`,
    };

    await removeContainer();
    const startedAt = performance.now();
    await docker(
      "run",
      "-d",
      "--name",
      CONTAINER,
      "--platform",
      options.platform,
      "-p",
      `127.0.0.1:${options.appPort}:8080`,
      ...Object.entries(containerEnv).flatMap(([key, value]) => [
        "-e",
        `${key}=${value}`,
      ]),
      options.image,
    );

    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (Date.now() < deadline) {
      try {
        if ((await fetch(`${baseUrl}/auth/login`)).status === 200) {
          startupMs = Math.round(performance.now() - startedAt);
          break;
        }
      } catch {}
      await sleep(100);
    }
    if (
      !check(
        "first 200 on /auth/login",
        startupMs !== null,
        startupMs === null
          ? `no 200 within ${READY_TIMEOUT_MS} ms`
          : `${startupMs} ms after docker run`,
      )
    ) {
      console.log(await containerLogs());
      return { image: options.image, ok: false, startupMs, checks };
    }

    const missing = await missingIndexes((command) =>
      prisma.$runCommandRaw(command),
    );
    check(
      "indexes created at startup",
      missing.length === 0,
      missing.length === 0
        ? "none missing"
        : `missing ${missing.map(({ name }) => name).join(", ")}`,
    );

    const user = (
      await docker("exec", CONTAINER, "id", "-u").catch(() => ({ stdout: "?" }))
    ).stdout.trim();
    check("runs as non-root", user !== "0" && user !== "?", `uid ${user}`);

    const loginHtml = await (await fetch(`${baseUrl}/auth/login`)).text();
    const chunks = new Set(
      [...loginHtml.matchAll(/\/_next\/static\/[\w./~%-]+\.js/g)].map(
        (match) => match[0],
      ),
    );
    let actionId: string | undefined;
    for (const chunk of chunks) {
      const source = await (await fetch(`${baseUrl}${chunk}`)).text();
      actionId = source.match(
        /createServerReference\)?\("([0-9a-f]+)"[^)]*"loginAction"/,
      )?.[1];
      if (actionId) break;
    }
    if (!actionId) {
      check("sign in as owner", false, "loginAction id not found in chunks");
      return { image: options.image, ok: false, startupMs, checks };
    }

    const login = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      redirect: "manual",
      headers: {
        "Next-Action": actionId,
        "Content-Type": "text/plain;charset=UTF-8",
        Origin: baseUrl,
        "x-forwarded-for": `10.${randomBytes(3).join(".")}`,
      },
      body: JSON.stringify([{ email: owner.email, password: owner.password }]),
    });
    const cookie = cookieHeaderOf(login);
    const redirectTarget =
      login.headers.get("x-action-redirect") ?? login.headers.get("location");
    check(
      "sign in as owner",
      cookie.length > 0 && redirectTarget !== null,
      `status ${login.status}, redirect ${redirectTarget}, cookie ${cookie ? "set" : "missing"}`,
    );

    const dashboard = await fetch(`${baseUrl}/dashboard`, {
      redirect: "manual",
      headers: { cookie },
    });
    const dashboardHtml = await dashboard.text();
    check(
      "dashboard page",
      dashboard.status === 200 && dashboardHtml.includes("Olivia Owner"),
      `status ${dashboard.status}`,
    );

    const api = await fetch(`${baseUrl}/api/v0/learners`, {
      headers: {
        "X-APP-ID": organization.appId,
        "X-API-KEY": apiKey,
        "x-forwarded-for": `10.${randomBytes(3).join(".")}`,
      },
    });
    const apiBody = await api.text();
    check(
      "public API with API key (argon2)",
      api.status === 200,
      `status ${api.status}, ${apiBody.slice(0, 80)}`,
    );

    const order = await fetch(
      `${baseUrl}/dashboard/courses/${course.id}/order`,
      { redirect: "manual", headers: { cookie } },
    );
    const orderHtml = await order.text();
    check(
      "course description on the order page",
      order.status === 200 && orderHtml.includes(COURSE_SENTENCE),
      `status ${order.status}, sentence ${orderHtml.includes(COURSE_SENTENCE) ? "found" : "missing"}`,
    );

    const optimized = await fetch(
      `${baseUrl}/_next/image?url=%2Fbg-auth.jpg&w=640&q=75`,
      { headers: { cookie } },
    );
    const optimizedType = optimized.headers.get("content-type") ?? "";
    await optimized.arrayBuffer();
    check(
      "image optimizer (sharp)",
      optimized.status === 200 && optimizedType.startsWith("image/"),
      `status ${optimized.status}, ${optimizedType}`,
    );

    const ok = checks.every((entry) => entry.ok);
    if (!ok) console.log(await containerLogs());
    return { image: options.image, ok, startupMs, checks };
  } finally {
    await removeContainer();
    await fake.stop();
    await prisma.$disconnect();
    await replSet.stop();
  }
};

const main = async () => {
  const { values } = parseArgs({
    options: {
      image: { type: "string" },
      platform: { type: "string", default: "linux/amd64" },
      "app-port": { type: "string", default: "3330" },
      "mongo-port": { type: "string", default: "3331" },
      "fake-port": { type: "string", default: "3332" },
    },
  });
  if (!values.image) {
    console.error("Usage: tsx tests/docker/smoke.ts --image <tag>");
    process.exit(1);
  }
  const result = await runSmoke({
    image: values.image,
    platform: values.platform ?? "linux/amd64",
    appPort: Number.parseInt(values["app-port"] ?? "3330", 10),
    mongoPort: Number.parseInt(values["mongo-port"] ?? "3331", 10),
    fakePort: Number.parseInt(values["fake-port"] ?? "3332", 10),
  });
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
};

if (process.argv[1]?.endsWith("smoke.ts")) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
