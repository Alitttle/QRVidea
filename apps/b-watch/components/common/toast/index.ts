import type { ToastOptions } from "./types";

function invokeToast(
  method: "success" | "error",
  options: ToastOptions,
) {
  if (!import.meta.client) {
    return;
  }

  void import("~/utils/client-toast").then(({ toast }) => toast[method](options));
}

export type { ToastOptions } from "./types";

export const toast = {
  success: (options: ToastOptions) => {
    invokeToast("success", options);
  },

  error: (options: ToastOptions) => {
    invokeToast("error", options);
  },
};
