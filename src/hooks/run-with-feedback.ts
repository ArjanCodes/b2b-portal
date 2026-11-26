import { isNavigationError } from "next-safe-action";
import { type ExternalToast, toast } from "sonner";

type ActionResult =
  | { data?: unknown; serverError?: unknown; validationErrors?: unknown }
  | undefined;

export type Feedback<R extends ActionResult> = {
  successMessage?: string;
  errorMessage?: string;
  toastOnError?: boolean;
  errorToast?: ExternalToast;
  onSuccess?: (data: NonNullable<R>["data"] | undefined) => void;
  onError?: (serverError: NonNullable<R>["serverError"] | undefined) => void;
  onSettled?: () => void;
};

// The action's revalidation can unmount the calling component together with
// the result, so feedback runs here instead of in a post-render effect.
export async function runWithFeedback<R extends ActionResult>(
  run: () => Promise<R>,
  feedback: Feedback<R>,
): Promise<R> {
  const fail = (serverError?: NonNullable<R>["serverError"]) => {
    if (feedback.toastOnError !== false) {
      toast.error(
        (typeof serverError === "string" && serverError) ||
          feedback.errorMessage ||
          "Something went wrong",
        feedback.errorToast,
      );
    }
    feedback.onError?.(serverError);
  };

  let result: R;
  try {
    result = await run();
  } catch (error) {
    reportCallbackError(() => {
      if (!isNavigationError(error)) fail();
      feedback.onSettled?.();
    });
    throw error;
  }

  reportCallbackError(() => {
    if (
      result?.serverError === undefined &&
      result?.validationErrors === undefined
    ) {
      if (feedback.successMessage) toast.success(feedback.successMessage);
      feedback.onSuccess?.(result?.data);
    } else {
      fail(result?.serverError);
    }
    feedback.onSettled?.();
  });
  return result;
}

function reportCallbackError(callbacks: () => void) {
  try {
    callbacks();
  } catch (error) {
    console.error(error);
  }
}
