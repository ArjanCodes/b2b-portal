import { notFound, redirect } from "next/navigation";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Feedback, runWithFeedback } from "./run-with-feedback";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

type Result =
  | { data?: { id: string }; serverError?: unknown; validationErrors?: unknown }
  | undefined;

function setup(feedback: Feedback<Result> = {}) {
  const calls: string[] = [];
  const onSuccess = vi.fn(() => calls.push("onSuccess"));
  const onError = vi.fn(() => calls.push("onError"));
  const onSettled = vi.fn(() => calls.push("onSettled"));
  const execute = (run: () => Promise<Result>) =>
    runWithFeedback(run, {
      successMessage: "Learner removed",
      onSuccess,
      onError,
      onSettled,
      ...feedback,
    });
  return { calls, onSuccess, onError, onSettled, execute };
}

function thrown(fn: () => never) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("expected a throw");
}

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

afterEach(() => vi.restoreAllMocks());

describe("runWithFeedback", () => {
  it("toasts success and passes the data on a clean result", async () => {
    const { calls, onSuccess, execute } = setup();
    const result = { data: { id: "seat_1" } };

    await expect(execute(async () => result)).resolves.toBe(result);

    expect(toast.success).toHaveBeenCalledWith("Learner removed");
    expect(toast.error).not.toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledWith({ id: "seat_1" });
    expect(calls).toEqual(["onSuccess", "onSettled"]);
  });

  it("treats a resolved undefined as success without data", async () => {
    const { calls, onSuccess, execute } = setup();

    await expect(execute(async () => undefined)).resolves.toBeUndefined();

    expect(toast.success).toHaveBeenCalledWith("Learner removed");
    expect(toast.error).not.toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledWith(undefined);
    expect(calls).toEqual(["onSuccess", "onSettled"]);
  });

  it("shows no success toast without a success message", async () => {
    const { calls, execute } = setup({ successMessage: undefined });

    await execute(async () => ({ data: { id: "seat_1" } }));

    expect(toast.success).not.toHaveBeenCalled();
    expect(calls).toEqual(["onSuccess", "onSettled"]);
  });

  it("toasts a string server error as the message", async () => {
    const { calls, onError, execute } = setup({ errorMessage: "Not removed" });
    const result = { serverError: "Seat is already taken" };

    await expect(execute(async () => result)).resolves.toBe(result);

    expect(toast.error).toHaveBeenCalledWith(
      "Seat is already taken",
      undefined,
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith("Seat is already taken");
    expect(calls).toEqual(["onError", "onSettled"]);
  });

  it("falls back to the error message for a non-string server error", async () => {
    const { onError, execute } = setup({ errorMessage: "Not removed" });
    const serverError = { code: "CONFLICT" };

    await execute(async () => ({ serverError }));

    expect(toast.error).toHaveBeenCalledWith("Not removed", undefined);
    expect(onError).toHaveBeenCalledWith(serverError);
  });

  it("falls back to a generic message without an error message", async () => {
    const { execute } = setup();

    await execute(async () => ({ serverError: "" }));

    expect(toast.error).toHaveBeenCalledWith("Something went wrong", undefined);
  });

  it("treats validation errors as a failure", async () => {
    const { calls, onSuccess, onError, execute } = setup();
    const result = { validationErrors: { email: { _errors: ["Invalid"] } } };

    await expect(execute(async () => result)).resolves.toBe(result);

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("Something went wrong", undefined);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(undefined);
    expect(calls).toEqual(["onError", "onSettled"]);
  });

  it("passes the error toast options and can skip the error toast", async () => {
    const persist = { duration: Number.POSITIVE_INFINITY, closeButton: true };
    await setup({ errorToast: persist }).execute(async () => ({
      serverError: "Nope",
    }));
    expect(toast.error).toHaveBeenCalledWith("Nope", persist);

    vi.mocked(toast.error).mockClear();
    const { calls, execute } = setup({ toastOnError: false });
    await execute(async () => ({ serverError: "Nope" }));
    expect(toast.error).not.toHaveBeenCalled();
    expect(calls).toEqual(["onError", "onSettled"]);
  });

  it("toasts a generic error and rejects when the action throws", async () => {
    const { calls, onError, execute } = setup({ errorMessage: "Not removed" });
    const error = new Error("network down");

    await expect(
      execute(async () => {
        throw error;
      }),
    ).rejects.toBe(error);

    expect(toast.error).toHaveBeenCalledWith("Not removed", undefined);
    expect(toast.success).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(undefined);
    expect(calls).toEqual(["onError", "onSettled"]);
  });

  it.each([
    ["redirect", () => thrown(() => redirect("/admin/organizations"))],
    ["notFound", () => thrown(() => notFound())],
  ])(
    "settles quietly and rejects on a %s navigation",
    async (_, navigation) => {
      const { calls, execute } = setup();
      const error = navigation();

      await expect(
        execute(async () => {
          throw error;
        }),
      ).rejects.toBe(error);

      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
      expect(calls).toEqual(["onSettled"]);
    },
  );

  it("logs a throwing onSuccess instead of toasting an error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const bug = new Error("router gone");
    const { onError, execute } = setup({
      onSuccess: () => {
        throw bug;
      },
    });
    const result = { data: { id: "seat_1" } };

    await expect(execute(async () => result)).resolves.toBe(result);

    expect(toast.success).toHaveBeenCalledWith("Learner removed");
    expect(toast.error).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(bug);
  });

  it("logs a throwing onError instead of toasting a second error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const bug = new Error("form gone");
    const { execute } = setup({
      onError: () => {
        throw bug;
      },
    });
    const result = { serverError: "Nope" };

    await expect(execute(async () => result)).resolves.toBe(result);

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith("Nope", undefined);
    expect(log).toHaveBeenCalledWith(bug);
  });
});
