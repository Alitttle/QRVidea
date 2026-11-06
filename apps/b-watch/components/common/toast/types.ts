export type ToastOptions =
  | string
  | {
      message?: string;
      customClass?: string;
      offset?: number;
      [key: string]: unknown;
    };
