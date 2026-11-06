/** Nitro/SSR stub — real cos-js-sdk-v5 is client-only (ImageUpload). */
export default class COS {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  constructor(_opts?: unknown) {}

  putObject(
    _params: unknown,
    cb: (err: Error | null) => void,
  ): void {
    cb(new Error('[cos-js-sdk-v5] upload is client-only'))
  }
}
