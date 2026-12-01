import type { FakeServices } from "../fakes/fake-services";
import { prisma } from "../helpers/db";
import { type Demo, writeDemo } from "./demo";
import { BASE_URL, DATABASE_URL, FAKE_SERVICES_URL } from "./env";
import { scenarios } from "./scenarios";

const scenarioSeed = (scenario: string) => {
  const seed = scenarios[scenario];
  if (!seed) {
    throw new Error(
      `Unknown scenario "${scenario}". Known: ${Object.keys(scenarios).join(", ")}`,
    );
  }
  return seed;
};

const emptyDatabase = async () => {
  const { cursor } = (await prisma.$runCommandRaw({
    listCollections: 1,
    nameOnly: true,
  })) as { cursor: { firstBatch: { name: string }[] } };

  for (const { name } of cursor.firstBatch) {
    if (name.startsWith("system.")) continue;
    await prisma.$runCommandRaw({
      delete: name,
      deletes: [{ q: {}, limit: 0 }],
    });
  }
};

export const seedScenario = async (
  fake: FakeServices,
  scenario: string,
  ready: boolean,
): Promise<Demo> => {
  const seed = scenarioSeed(scenario);
  const { personas, seeded } = await seed(fake);
  const demo: Demo = {
    ready,
    baseUrl: BASE_URL,
    fakeServicesUrl: FAKE_SERVICES_URL,
    databaseUrl: DATABASE_URL,
    scenario,
    personas,
    seeded,
  };
  await writeDemo(demo);
  return demo;
};

export const resetToScenario = async (
  fake: FakeServices,
  scenario: string,
): Promise<Demo> => {
  scenarioSeed(scenario);
  await emptyDatabase();
  fake.reset();
  return seedScenario(fake, scenario, true);
};
