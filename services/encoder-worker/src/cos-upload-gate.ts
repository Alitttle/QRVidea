/**
 * 分片进度到 100% 时，对象存储还没执行 CompleteMultipartUpload。
 * 编码完成回调只能在 file-finish（分片已收成一个对象）之后发出。
 */
export type CosUploadDecision =
  | { action: 'progress' }
  | { action: 'ignore' }
  | { action: 'uploaded' }
  | { action: 'failed' };

export function decideCosUploadEvent(event: {
  kind: 'progress' | 'file-finish';
  percent?: number;
  error?: string | null;
}): CosUploadDecision {
  if (event.kind === 'progress') {
    if ((event.percent ?? 0) >= 1) {
      return { action: 'ignore' };
    }
    return { action: 'progress' };
  }
  if (event.error) {
    return { action: 'failed' };
  }
  return { action: 'uploaded' };
}
