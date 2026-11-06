// This file is auto-generated, don't edit it
// 依赖的模块可通过下载工程中的模块依赖文件或右上角的获取 SDK 依赖信息查看
import Sts20150401, * as $Sts20150401 from '@alicloud/sts20150401';
import * as $OpenApi from '@alicloud/openapi-client';
import * as $Util from '@alicloud/tea-util';
import { outputLogger } from './initLogger';
import apollo from '../config/runtime-settings';
import config from '../config';

// 阿里云配置
const aliyunSetting = apollo.getAliyunSetting();

// 获取凭据
export default class AliClient {
  /**
   * @remarks
   * 使用凭据初始化账号Client
   * @returns Client
   *
   * @throws Exception
   */
  static createClient(): Sts20150401 {
    // 工程代码建议使用更安全的无AK方式，凭据配置方式请参见：https://help.aliyun.com/document_detail/378664.html。
    const result = new $OpenApi.Config({
      type: 'access_key',
      accessKeyId: aliyunSetting.accessKeyId,
      accessKeySecret: aliyunSetting.accessKeySecret,
    });
    // Endpoint 请参考 https://api.aliyun.com/product/Sts
    result.endpoint = `sts.cn-qingdao.aliyuncs.com`;
    return new Sts20150401(result);
  }

  static async getCredential(
    roleArn = aliyunSetting.roleArn,
  ): Promise<$Sts20150401.AssumeRoleResponseBody | undefined> {
    const maxRetries = 3;
    let retryCount = 0;

    while (retryCount < maxRetries) {
      try {
        // 无缓存
        const client = AliClient.createClient();
        const assumeRoleRequest = new $Sts20150401.AssumeRoleRequest({
          roleArn,
          roleSessionName: 'cuplayer-upload',
        });
        const runtime = new $Util.RuntimeOptions({});

        // 复制代码运行请自行打印 API 的返回值
        const result = await client.assumeRoleWithOptions(
          assumeRoleRequest,
          runtime,
        );
        return result.body;
      } catch (error) {
        retryCount++;
        // 此处仅做打印展示，请谨慎对待异常处理，在工程项目中切勿直接忽略异常。
        outputLogger.error(
          `阿里获取credential失败${retryCount > 1 ? `, 第${retryCount}次重试` : ''}`,
          error,
        );

        // 如果还没到最大重试次数，等待一段时间后继续重试
        if (retryCount < maxRetries) {
          // 可以根据需要调整重试间隔
          await new Promise((resolve) =>
            setTimeout(resolve, 1000 * retryCount),
          );
        }
      }
    }

    // 达到最大重试次数仍失败
    outputLogger.error(
      `阿里获取credential失败，已达到最大重试次数${maxRetries}次`,
    );
    return undefined;
  }
}

/**
 * 网宿 CDN 模式 A：生成带 auth_key 的鉴权 URL
 * 格式：auth_key = timestamp-rand-uid-md5hash，md5(path-timestamp-rand-uid-PrivateKey)，1 小时有效
 */
export function getAliCdnAuthUrl(fileUrl: string): string {
  // if (['local', 'development'].includes(process.env.NODE_ENV ?? ''))
  //   return fileUrl;
  // 私有化未配置素材 CDN 时勿改写（空域名会把 path 段误解析成 hostname）
  if (config.deployMode === 'private' || !config.materialCdnDomain) {
    return fileUrl;
  }
  let path: string;
  try {
    const url = new URL(fileUrl);
    path = url.pathname;
  } catch {
    path = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
  }
  return `https://${config.materialCdnDomain}${path}`;
}
