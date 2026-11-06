// polyv-vod-upload-js-sdk.d.ts

declare module '@polyv/vod-upload-js-sdk' {
  // 基础配置接口
  export interface UserData {
    userid?: string;
    ptime?: string;
    sign?: string;
    hash?: string;
    appId?: string;
    timestamp?: string;
    region?: string;
    isCname?: boolean;
  }

  // 文件数据接口
  export interface FileData {
    title?: string;
    desc?: string;
    cataid?: number;
    tag?: string;
    luping?: number;
    keepsource?: number;
    filename?: string;
    filesize?: number;
    state?: string;
    file?: File;
    size?: number;
    id?: string;
    vid?: string;
  }

  // 上传配置接口
  export interface UploadConfig {
    partSize?: number;
    threadCount?: number;
    retryCount?: number;
    acceptedMimeType?: string;
    region?: string;
    isCname?: boolean;
    updateTokenTimeout?: number;
    updateTokenRetryTime?: number;
    parallelFileLimit?: number;
  }

  // 事件配置接口
  export interface EventConfig {
    events?: {
      Error?: (error: ErrorEvent) => void;
      FileProgress?: (event: ProgressEvent) => void;
      FileSucceed?: (event: SuccessEvent) => void;
      FileFailed?: (event: FailEvent) => void;
      FileStopped?: (event: StopEvent) => void;
      UploadComplete?: () => void;
    };
  }

  // 事件对象接口
  export interface ErrorEvent {
    code: number;
    message: string;
    data?: any;
  }

  export interface ProgressEvent {
    uploaderid: string;
    percentage: number;
    fileData: FileData;
  }

  export interface SuccessEvent {
    uploaderid: string;
    fileData: FileData;
  }

  export interface FailEvent {
    uploaderid: string;
    errData: any;
    fileData: FileData;
  }

  export interface StopEvent {
    uploaderid: string;
    fileData: FileData;
  }

  // 上传任务接口
  export interface UploadTask {
    id: string;
    statusCode: number;
    percentage: number;
    fileData: FileData;
    updateFileData(data: Partial<FileData>): void;
    updateToken(): Promise<any>;
  }

  // 主要的上传器类
  export interface PolyvUploaderInstance {
    // 属性
    files: FileData[];
    version: string;
    config: UploadConfig;

    // 方法
    updateUserData(userData: UserData): void;
    updateFileData(uploaderId: string, fileData: Partial<FileData>): void;
    addFile(
      file: File,
      config?: any,
      fileData?: Partial<FileData>
    ): UploadTask | null;
    removeFile(uploaderId: string): void;
    resumeFile(uploaderId: string): void;
    stopFile(uploaderId: string): void;
    clearAll(): void;
    startAll(): void;
    stopAll(): void;

    // 事件相关
    on(event: string, callback: (...args: any[]) => void): this;
    off(event: string, callback?: (...args: any[]) => void): this;
    trigger(event: string, data?: any): void;
  }

  // 构造函数配置
  export interface UploaderConfig extends UploadConfig, EventConfig {}

  // 主要导出的构造函数
  export default class PolyvUploader {
    constructor(config?: UploaderConfig);

    // 属性
    readonly files: FileData[];
    readonly version: string;
    readonly config: UploadConfig;

    // 用户数据管理
    updateUserData(userData: UserData): void;
    updateFileData(uploaderId: string, fileData: Partial<FileData>): void;

    // 文件管理
    addFile(
      file: File,
      config?: any,
      fileData?: Partial<FileData>
    ): UploadTask | null;
    removeFile(uploaderId: string): void;
    resumeFile(uploaderId: string): void;
    stopFile(uploaderId: string): void;
    clearAll(): void;

    // 上传控制
    startAll(): void;
    stopAll(): void;

    // 事件管理
    on(event: 'Error', callback: (error: ErrorEvent) => void): this;
    on(event: 'FileProgress', callback: (event: ProgressEvent) => void): this;
    on(event: 'FileSucceed', callback: (event: SuccessEvent) => void): this;
    on(event: 'FileFailed', callback: (event: FailEvent) => void): this;
    on(event: 'FileStopped', callback: (event: StopEvent) => void): this;
    on(event: 'UploadComplete', callback: () => void): this;
    on(event: string, callback: (...args: any[]) => void): this;

    off(event: string, callback?: (...args: any[]) => void): this;
    trigger(event: string, data?: any): void;
  }

  // 工具函数和常量
  export interface Utils {
    getSdkVersion(): string;
    isContainFileMimeType(file: File, acceptedMimeType?: string): boolean;
    generateFileData(file: File, config: any, userData: UserData): FileData;
  }

  // 存储类型
  export type StorageType = 'ab' | 'hw';

  // 状态码
  export enum StatusCode {
    NOT_STARTED = 1,
    UPLOADING = 0,
    STOPPED = 2,
    COMPLETED = -1
  }

  // 错误码
  export enum ErrorCode {
    NETWORK_ERROR = 101,
    TOKEN_EXPIRED = 106,
    UPLOAD_RETRY = 107,
    FILE_DUPLICATE = 110,
    FILE_TYPE_ERROR = 111,
    FILE_EDIT_FORBIDDEN = 112
  }
}
