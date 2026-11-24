import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('all deployment bucket initializers deny anonymous reads, including material', async () => {
  const compose = await read('docker-compose/docker-compose.yml');
  for (const bucket of ['vod-upload', 'vod-mp4', 'vod-material']) assert.match(compose, new RegExp(`mc anonymous set none local/${bucket} \\|\\| exit 1`));
  for (const path of ['docker-compose/docker-compose.yml', 'scripts/configure-nginx-vod-rustfs-auth.sh', 'charts/rustfs/templates/bucket-init-job.yaml']) {
    assert.doesNotMatch(await read(path), /anonymous\s+set\s+download/);
  }
  assert.match(await read('charts/rustfs/templates/bucket-init-job.yaml'), /anonymous set none/);
});
test('every nginx-vod template protects both thumbnails and HLS and drops its internal token before S3', async () => {
  for (const path of ['docker-compose/nginx-vod.conf', 'images/nginx-vod/nginx.conf.template', 'manifests/nginx-vod/configmap.yaml']) {
    const text = await read(path);
    assert.equal((text.match(/if \(\$http_x_qrveo_media_internal != "__MEDIA_INTERNAL_TOKEN__"\) \{ return 403; \}/g) || []).length, 2, path);
    assert.match(text, /proxy_set_header X-QRVeo-Media-Internal "";/);
    assert.doesNotMatch(text, /Cache-Control "public/);
  }
});
test('API, worker and HLS receive the internal token; private storage ports bind loopback', async () => {
  const text = await read('docker-compose/docker-compose.yml');
  for (const port of ['30900:9000', '30901:9001', '30090:8080']) assert.ok(text.includes('127.0.0.1:' + port));
  assert.equal((text.match(/MEDIA_INTERNAL_TOKEN:\s*\$\{MEDIA_INTERNAL_TOKEN:\?/g) || []).length, 3);
  assert.equal((text.match(/JWT_SECRET:\s*\$\{JWT_SECRET:\?/g) || []).length, 2);
  const pods = await read('manifests/apps/deployments.yaml');
  assert.equal((pods.match(/name: MEDIA_INTERNAL_TOKEN/g) || []).length, 2);
  assert.equal((pods.match(/name: JWT_SECRET/g) || []).length, 2);
  assert.match(await read('manifests/nginx-vod/deployment.yaml'), /name: MEDIA_INTERNAL_TOKEN/);
});
