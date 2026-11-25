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

  const missing = result.error.issues
    .map((issue) => issue.path.join("."))
    .join(", ");
  const message = `Invalid or missing environment variables: ${missing}`;

  try {
    const { sendTeamsCard } = await import("@/lib/integrations/teams");
    await sendTeamsCard({
      title: "B2B portal: missing environment variables",
      text: `The application failed to start because of invalid environment variables: ${missing}`,
    });
  } catch (error) {
    console.error("Failed to send Teams notification for env error", error);
  }

  throw new Error(message);
}
