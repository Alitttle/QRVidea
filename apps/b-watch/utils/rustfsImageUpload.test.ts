import assert from 'node:assert/strict'
import test from 'node:test'
import {uploadFileToRustfs, buildRustfsPublicUrl, makeRustfsObjectKey, isRustfsUploadCredential} from './rustfsImageUpload.ts'
const credential={provider:'rustfs' as const,accessKeyId:'public-id',dir:'viewer/grant/',bucket:'vod-material',endpoint:'https://videa.example',postPolicy:{url:'https://videa.example/vod-material',fields:{policy:'p','x-amz-signature':'s'}}}
test('viewer uploads with POST policy and returns the object URL',async()=>{
  const realFetch=globalThis.fetch
  let captured:any
  globalThis.fetch=async(url,options)=>{captured={url,...options};return new Response(null,{status:204})}
  try {
    const url=await uploadFileToRustfs(new File(['image'],'photo.png',{type:'image/png'}),credential)
    assert.equal(captured.url,credential.postPolicy.url)
    assert.equal(captured.method,'POST')
    assert.equal(captured.headers,undefined)
    assert.equal(captured.body.get('policy'),'p')
    const key=captured.body.get('key')
    assert.match(key,/^viewer\/grant\/.+\.png$/)
    assert.equal(url,buildRustfsPublicUrl(credential,key))
    assert.equal([...captured.body.keys()].at(-1),'file')
  } finally {globalThis.fetch=realFetch}
})
test('viewer rejects old credentials and surfaces storage rejection',async()=>{
  const file=new File(['x'],'x.png')
  await assert.rejects(uploadFileToRustfs(file,{...credential,postPolicy:undefined}),/autorización/)
  const realFetch=globalThis.fetch
  globalThis.fetch=async()=>new Response('Expired',{status:403})
  try {await assert.rejects(uploadFileToRustfs(file,credential),/HTTP 403/)} finally {globalThis.fetch=realFetch}
})
test('object naming preserves the scoped prefix',()=>{
  assert.match(makeRustfsObjectKey(credential,'pic.PNG',1000,0.5),/^viewer\/grant\/1000_.+\.PNG$/)
  assert.equal(isRustfsUploadCredential(credential),true)
})
