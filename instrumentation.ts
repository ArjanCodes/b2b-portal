const KNOWN_ENVIRONMENTS = ["development", "devserver", "production"];

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { validateEnv } = await import("@/env");
  console.log("Validating environment variables...");
  const result = validateEnv();

  if (result.success) {
    console.log("Environment variables are valid.");
    return;
  }

  const invalid = [
    ...new Set(result.error.issues.map((issue) => issue.path.join("."))),
  ];
  const message = `Invalid or missing environment variables: ${invalid.join(", ")}`;

  try {
    const { escapeMarkdown, sendTeamsCard } = await import(
      "@/lib/integrations/teams"
    );
    await sendTeamsCard({
      color: "attention",
      title: "Portal failed to start",
      summary:
        "The portal stopped at startup because environment validation failed. Fix the variables below and deploy again.",
      facts: [
        {
          title: "Environment",
          value:
            KNOWN_ENVIRONMENTS.find(
              (name) => name === process.env.APP_ENV?.trim(),
            ) ?? "unknown",
        },
        {
          title: "Invalid variables",
          value: escapeMarkdown(invalid.join(", ")),
        },
      ],
    });
  } catch (error) {
    console.error("Failed to send Teams notification for env error", error);
  }

  throw new Error(message);
}
