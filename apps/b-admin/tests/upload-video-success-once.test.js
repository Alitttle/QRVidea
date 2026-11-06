/**
 * Regression: upload-success must run once after COS uploadFile completes,
 * not inside onProgress when progress hits 100%.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { buildUploadedVideoUrl } from '../src/components/upload-video/build-uploaded-video-url.ts';

const projectRoot = process.cwd();

test('buildUploadedVideoUrl rewrites legacy OSS hosts to videocc CDN', () => {
  const url = buildUploadedVideoUrl(
    { domain: 'polyvupload.oss-cn-shenzhen.aliyuncs.com' },
    'dir/video-id.mp4'
  );
  assert.equal(url, 'https://oss-upload.videocc.net/dir/video-id.mp4');
});

test('use-upload-video calls uploadVideoSuccessApi after await start, not in onProgress', () => {
  const file = fs.readFileSync(
    path.join(projectRoot, 'src/components/upload-video/use-upload-video.ts'),
    'utf8'
  );
  assert.doesNotMatch(
    file,
    /if\s*\(\s*fileObj\.progress\s*===\s*100\s*\)[\s\S]*?uploadVideoSuccessApi/
  );
  assert.match(file, /await fileObj\.uploader\.start/);
  assert.match(
    file,
    /await fileObj\.uploader\.start[\s\S]*?await uploadVideoSuccessApi/
  );
});
