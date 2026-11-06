export interface UserInfo {
  email: string;
  name: string;
  job: string;
  qq: string;
  telephone: string;
  company: string;
  business: string;
  teamScale: string;
  cuplayerRegisterUser: boolean;
  accountType?: unknown;
  userId: string;
  openId?: unknown;
  status: string;
  webDomain?: unknown;
  domainStatus: string;
  note?: unknown;
  lastLoginTime: string;
  createdTime: string;
  lastModified: string;
  isHasPassword: boolean;
  isChild?: string | boolean; // 是否为子账号，Y/N 或布尔值
  childuserid?: string;
  childusername?: string;
  childEmail?: string;
  userlevel?: string | number;
}

export interface UpdateUserInfoDto {
  orgName: string;
  contactName: string;
  contactPhone: string;
  industry: string;
  scale: string;
  website: string;
}

export interface MainInfoData {
  spaceUsage: {
    total: number;
    used: number;
    available: number;
    totalFormat: string;
    usedFormat: string;
    availableFormat: string;
  };
  flowUsage: {
    total: number;
    used: number;
    available: number;
    totalFormat: string;
    usedFormat: string;
    availableFormat: string;
    periodAvailable: number;
    periodAvailableFormat: string;
    tempAvailable: number;
    tempAvailableFormat: string;
    permanentAvailable: number;
    permanentAvailableFormat: string;
  };
  totalVideos: number;
  packageType: {
    id: number | string;
    name: string;
  } | null;
  serviceExpiration: Date | null;
  remainingDays: number;
  pendingPackage?: {
    startDate: string;
    endDate: string;
    packageName: string;
  } | null;
}
