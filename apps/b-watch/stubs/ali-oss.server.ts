/** Nitro/SSR stub — real ali-oss is client-only (ImageUpload). */
export default class OSS {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  constructor(_opts?: unknown) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async put(_key: string, _file: unknown): Promise<unknown> {
    throw new Error("[ali-oss] upload is client-only");
  }
}
