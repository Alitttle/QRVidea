import type { UploadCredential } from '@/types/secure-video';

/** 是否为私有化 RustFS 凭证（勿走腾讯云 COS SDK，桶名校验会失败） */
export function isRustfsUploadCredential(
  credential: Pick<UploadCredential, 'provider'> | null | undefined
): boolean {
  return credential?.provider === 'rustfs';
}

function xhrPut(
  url: string,
  file: File,
  fields: Record<string, string>,
  key: string,
  onProgress: (p: number) => void,
  getAbort?: (abort: () => void) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    const body = new FormData();
    Object.entries(fields).forEach(([name, value]) => body.append(name, value));
    body.append('key', key);
    body.append('Content-Type', file.type || 'application/octet-stream');
    body.append('file', file); // S3 requires the file part last; browser sets the boundary.
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(ev.loaded / ev.total);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else
        reject(
          Object.assign(new Error(`No se pudo cargar el archivo (HTTP ${xhr.status}). Vuelve a intentarlo.`), { status: xhr.status })
        );
    };
    xhr.onerror = () => reject(new Error('No se pudo conectar con el almacenamiento. Vuelve a intentarlo.'));
    xhr.onabort = () => reject(Object.assign(new Error('Carga interrumpida.'), { name: 'AbortError' }));
    getAbort?.(() => xhr.abort());
    xhr.send(body);
  });
}

/** Upload with a scoped, expiring server-signed POST policy. */
export function createRustfsUploader(
  file: File,
  key: string,
  credential: UploadCredential
) {
  let paused = false;
  let cancelled = false;
  let abortFn: (() => void) | null = null;
  let resumeWaiting: (() => void) | null = null;

  async function waitForResume() {
    if (paused && !cancelled) await new Promise<void>(resolve => { resumeWaiting = resolve; });
    if (cancelled) throw new Error('Carga cancelada.');
  }

  async function start(onProgress: (p: number) => void) {
    await waitForResume();
    const grant = credential.postPolicy;
    if (!grant?.url || !grant.fields?.policy || !grant.fields['x-amz-signature']) {
      throw new Error('Falta la autorización de carga. Vuelve a intentarlo.');
    }
    if (!credential.dir || !key.startsWith(credential.dir)) {
      throw new Error('La ruta de carga no está autorizada.');
    }

    const MAX_RETRY = 3;
    let lastError: unknown;
    for (let i = 0; i <= MAX_RETRY; i++) {
      try {
        if (i > 0) {
          await new Promise((r) => setTimeout(r, Math.min(1000 * 2 ** (i - 1), 4000)));
        }
        await waitForResume();
        await xhrPut(
          grant.url,
          file,
          grant.fields,
          key,
          onProgress,
          (abort) => {
            abortFn = abort;
          }
        );
        onProgress(1);
        return { Location: buildRustfsPutUrlForTest(credential, key) };
      } catch (error) {
        lastError = error;
        if (cancelled) throw new Error('Carga cancelada.');
        if ((error as Error)?.name === 'AbortError') {
          await waitForResume();
          i--; // A pause does not consume a retry or report an upload failure.
          continue;
        }
        const status = (error as Error & { status?: number })?.status;
        if (status && status >= 400 && status < 500 && ![408, 429].includes(status)) throw error;
        if (i >= MAX_RETRY) {
          throw new Error(
            `No se pudo cargar el archivo tras ${MAX_RETRY} reintentos: ${
              (error as Error)?.message || 'Error de almacenamiento'
            }`
          );
        }
      }
    }
    throw lastError || new Error('No se pudo cargar el archivo.');
  }

  return {
    start,
    pause: () => {
      paused = true;
      abortFn?.();
    },
    resume: async () => {
      paused = false;
      resumeWaiting?.();
      resumeWaiting = null;
    },
    cancel: () => {
      cancelled = true;
      paused = false;
      abortFn?.();
      abortFn = null;
      resumeWaiting?.();
      resumeWaiting = null;
    },
    getCheckpoint: () => undefined,
    isPaused: () => paused
  };
}

/** Path-style public object URL; the legacy export is retained for consumers. */
export function buildRustfsPutUrlForTest(
  credential: UploadCredential,
  key: string
) {
  const endpoint = credential.endpoint.replace(/\/+$/, '');
  return `${endpoint}/${credential.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
}
