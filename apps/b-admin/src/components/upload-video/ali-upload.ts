/** 云端 COS / 私有化 RustFS 上传入口 */
export { createAliOssUploader, createCosUploader } from './cos-upload';
export {
  createRustfsUploader,
  isRustfsUploadCredential
} from './rustfs-upload';
