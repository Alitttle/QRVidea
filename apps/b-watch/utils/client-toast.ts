import type { ElMessage as ElMessageType } from "element-plus";
import type { MessageParams } from "element-plus";
import type { ToastOptions } from "~/components/common/toast/types";

const commonProps = {
  customClass: "kd-toast",
  offset: 60,
};

function normalizeOptions(options: ToastOptions): MessageParams {
  return typeof options === "string"
    ? { ...commonProps, message: options }
    : Object.assign({}, commonProps, options);
}

let messageLoader: Promise<typeof ElMessageType> | undefined;

function loadMessage() {
  if (!messageLoader) {
    messageLoader = Promise.all([
      import("element-plus/theme-chalk/base.css"),
      import("~/components/common/toast/cover-element-plus.scss"),
      import("element-plus"),
    ]).then(([, , mod]) => mod.ElMessage);
  }
  return messageLoader;
}

export const toast = {
  success: (options: ToastOptions) => {
    void loadMessage().then((ElMessage) =>
      ElMessage.success(normalizeOptions(options)),
    );
  },

  error: (options: ToastOptions) => {
    void loadMessage().then((ElMessage) =>
      ElMessage.error(normalizeOptions(options)),
    );
  },
};
