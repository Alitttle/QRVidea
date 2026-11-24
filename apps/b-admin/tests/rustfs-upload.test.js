import assert from 'node:assert/strict';
import test from 'node:test';
import { createRustfsUploader, isRustfsUploadCredential } from '../src/components/upload-video/rustfs-upload.ts';
const credential = { provider:'rustfs', bucket:'vod-upload', dir:'u/grant/', endpoint:'https://videa.example', postPolicy:{url:'https://videa.example/vod-upload',fields:{policy:'signed-policy','x-amz-signature':'signature'}} };
test('RustFS upload uses scoped POST, file last, no secret or manual boundary', async () => {
  const RealXhr = globalThis.XMLHttpRequest;
  let req;
  globalThis.XMLHttpRequest = class {
    upload = {}; headers={};
    open(method,url){this.method=method;this.url=url;}
    setRequestHeader(k,v){this.headers[k]=v;}
    send(body){req={method:this.method,url:this.url,headers:this.headers,body};this.status=204;this.upload.onprogress({lengthComputable:true,loaded:2,total:4});queueMicrotask(()=>this.onload());}
  };
  try {
    const progress=[];
    const file=new File(['test'],'a b.mp4',{type:'video/mp4'});
    const result=await createRustfsUploader(file,'u/grant/a b.mp4',credential).start(p=>progress.push(p));
    assert.equal(req.method,'POST');assert.equal(req.url,credential.postPolicy.url);
    assert.deepEqual(req.headers,{});
    assert.equal(req.body.get('policy'),'signed-policy');
    assert.equal(req.body.get('key'),'u/grant/a b.mp4');
    assert.equal(req.body.get('Content-Type'),'video/mp4');
    assert.equal(await req.body.get('file').text(),'test');
    assert.equal([...req.body.keys()].at(-1),'file');
    assert.deepEqual(progress,[0.5,1]);
    assert.equal(result.Location,'https://videa.example/vod-upload/u/grant/a%20b.mp4');
    assert.equal(isRustfsUploadCredential(credential),true);
    assert.equal(isRustfsUploadCredential({provider:'tencent-cos'}),false);
  } finally {globalThis.XMLHttpRequest=RealXhr;}
});
test('old master-key payload and foreign key fail before a request', async () => {
  const file=new File(['x'],'x.mp4');
  await assert.rejects(createRustfsUploader(file,'u/grant/x.mp4',{...credential,postPolicy:undefined,accessKeySecret:'old-secret'}).start(()=>{}),/autorización/);
  await assert.rejects(createRustfsUploader(file,'another/x.mp4',credential).start(()=>{}),/autorizada/);
});
test('cancel aborts and never retries', async () => {
  const RealXhr=globalThis.XMLHttpRequest;let started;let sends=0;
  const ready=new Promise(resolve=>started=resolve);
  globalThis.XMLHttpRequest=class {
    upload={};open(){}
    send(){sends++;started();}
    abort(){this.onabort();}
  };
  try {
    const uploader=createRustfsUploader(new File(['x'],'x.mp4'),'u/grant/x.mp4',credential);
    const uploading=uploader.start(()=>{});
    await ready;uploader.cancel();
    await assert.rejects(uploading,/cancelada/);assert.equal(sends,1);
  } finally {globalThis.XMLHttpRequest=RealXhr;}
});


test('403 fails once with a Spanish message without reflecting a storage response body', async () => {
  const RealXhr = globalThis.XMLHttpRequest; let sends = 0;
  globalThis.XMLHttpRequest = class {
    upload = {}; open() {}
    send() { sends++; this.status = 403; this.responseText = '<html>private details</html>'; this.upload.onprogress({ lengthComputable: true, loaded: 1, total: 1 }); queueMicrotask(() => this.onload()); }
  };
  try {
    await assert.rejects(createRustfsUploader(new File(['x'], 'x.mp4'), 'u/grant/x.mp4', credential).start(() => {}), error => {
      assert.match(error.message, /No se pudo cargar.*HTTP 403/); assert.doesNotMatch(error.message, /private details/); return true;
    }); assert.equal(sends, 1);
  } finally { globalThis.XMLHttpRequest = RealXhr; }
});

test('pause keeps the upload pending and resume restarts the request without consuming a failure', async () => {
  const RealXhr = globalThis.XMLHttpRequest; const requests = []; let finished = false;
  globalThis.XMLHttpRequest = class {
    upload = {}; open() {}
    send() { requests.push(this); }
    abort() { this.onabort(); }
  };
  try {
    const uploader = createRustfsUploader(new File(['x'], 'x.mp4'), 'u/grant/x.mp4', credential);
    const uploading = uploader.start(() => {}).then(() => { finished = true; });
    await new Promise(resolve => setImmediate(resolve)); uploader.pause();
    await new Promise(resolve => setImmediate(resolve)); assert.equal(requests.length, 1); assert.equal(finished, false);
    await uploader.resume(); await new Promise(resolve => setImmediate(resolve));
    assert.equal(requests.length, 2); requests[1].status = 204; requests[1].onload(); await uploading; assert.equal(finished, true);
  } finally { globalThis.XMLHttpRequest = RealXhr; }
});

test('cancelling a paused upload settles its pending promise without sending again', async () => {
  const RealXhr = globalThis.XMLHttpRequest; let sends = 0;
  globalThis.XMLHttpRequest = class { upload = {}; open() {} send() { sends++; } abort() { this.onabort(); } };
  try {
    const uploader = createRustfsUploader(new File(['x'], 'x.mp4'), 'u/grant/x.mp4', credential);
    const uploading = uploader.start(() => {}); await new Promise(resolve => setImmediate(resolve));
    uploader.pause(); await new Promise(resolve => setImmediate(resolve)); uploader.cancel();
    await assert.rejects(uploading, /cancelada/); assert.equal(sends, 1);
  } finally { globalThis.XMLHttpRequest = RealXhr; }
});
