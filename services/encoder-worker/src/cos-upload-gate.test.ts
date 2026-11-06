import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { decideCosUploadEvent } from './cos-upload-gate.ts';

describe('decideCosUploadEvent', () => {
  it('does not treat multipart progress 100% as upload finished', () => {
    assert.deepEqual(
      decideCosUploadEvent({ kind: 'progress', percent: 1 }),
      { action: 'ignore' },
    );
  });

  it('forwards in-progress updates', () => {
    assert.deepEqual(
      decideCosUploadEvent({ kind: 'progress', percent: 0.4 }),
      { action: 'progress' },
    );
  });

  it('calls encode callback only after parts are assembled', () => {
    assert.deepEqual(decideCosUploadEvent({ kind: 'file-finish' }), {
      action: 'uploaded',
    });
  });

  it('reports failure when assembling parts fails', () => {
    assert.deepEqual(
      decideCosUploadEvent({
        kind: 'file-finish',
        error: 'CompleteMultipartUpload failed',
      }),
      { action: 'failed' },
    );
  });
});
