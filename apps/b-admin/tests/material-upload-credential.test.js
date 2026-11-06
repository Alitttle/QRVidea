import assert from 'node:assert/strict';
import test from 'node:test';
import {isValidMaterialUploadCredential} from '../src/tools/material-upload-credential.ts';
const common={dir:'u/grant/',bucket:'vod-material',endpoint:'https://videa.example',region:'us-east-1'};
test('RustFS requires signed policy without a master secret',()=>{
  assert.equal(isValidMaterialUploadCredential({...common,provider:'rustfs',postPolicy:{url:'https://videa.example/vod-material',fields:{policy:'p','x-amz-signature':'s'}}}),true);
  assert.equal(isValidMaterialUploadCredential({...common,provider:'rustfs',accessKeyId:'old',accessKeySecret:'secret'}),false);
});
test('COS still requires full STS credentials',()=>{
  const cloud={...common,accessKeyId:'temporary-id',accessKeySecret:'temporary-key',securityToken:'sts'};
  assert.equal(isValidMaterialUploadCredential(cloud),true);
  assert.equal(isValidMaterialUploadCredential({...cloud,securityToken:undefined}),false);
  assert.equal(isValidMaterialUploadCredential({}),false);
  assert.equal(isValidMaterialUploadCredential(null),false);
});
