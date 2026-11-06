export enum ResourceCodeConst {
  DURATION = 'duration',
  TRAFFIC = 'traffic',
  SPACE = 'space',
  SUBTITLE_TASK = 'SubtitleTask',
}

export enum YesNoStatus {
  YES = 'Y',
  NO = 'N',
}

// 添加静态方法
export namespace ResourceCodeConst {
  export function getVodResource(): ResourceCodeConst[] {
    return [
      ResourceCodeConst.SPACE,
      ResourceCodeConst.TRAFFIC,
      ResourceCodeConst.DURATION,
    ];
  }
}

export interface UserStateInterface {
  userId: string;
  unionId?: string;
  totalSpace: number;
  usedSpace: number;
  totalFlow: number;
  usedFlow: number;
  expirationTime: Date;
}

export interface AvailableDetail {
  totalAvailable: number;
  periodAvailable: number;
  tempAvailable: number;
  permanentAvailable: number;
}

export class ResourceItemState {
  private userId: string;
  private total: number = 0;
  private displayTotalAvailable: number = 0;
  private packageExpireDate: Date;
  private hasDeposit: number = 0;
  private amount: number = 0;
  private snapshotTotalAvailable: number = 0;
  private realTimeTotalAvailable: number = 0;
  private displayDetail?: AvailableDetail;
  private grayUser: boolean = false;
  private state: number = 1; // 0: 不可用, 1: 可用
  private noAmountAndOutOfAvailable: boolean = false;
  private noAmountAndServiceExpired: boolean = false;

  constructor(userId: string) {
    this.userId = userId;
  }

  setUserId(userId: string): void {
    this.userId = userId;
  }

  getUserId(): string {
    return this.userId;
  }

  setTotal(total: number): void {
    this.total = total;
  }

  getTotal(): number {
    return this.total;
  }

  setDisplayTotalAvailable(displayTotalAvailable: number): void {
    this.displayTotalAvailable = displayTotalAvailable;
  }

  getDisplayTotalAvailable(): number {
    return this.displayTotalAvailable;
  }

  setSnapshotTotalAvailable(value: number): void {
    this.snapshotTotalAvailable = value;
  }

  getSnapshotTotalAvailable(): number {
    return this.snapshotTotalAvailable;
  }

  setRealTimeTotalAvailable(value: number): void {
    this.realTimeTotalAvailable = value;
  }

  getRealTimeTotalAvailable(): number {
    return this.realTimeTotalAvailable;
  }

  setPackageExpireDate(packageExpireDate: Date): void {
    this.packageExpireDate = packageExpireDate;
  }

  getPackageExpireDate(): Date {
    return this.packageExpireDate;
  }

  setHasDeposit(hasDeposit: number): void {
    this.hasDeposit = hasDeposit;
  }

  getHasDeposit(): number {
    return this.hasDeposit;
  }

  setAmount(amount: number): void {
    this.amount = amount;
  }

  getAmount(): number {
    return this.amount;
  }

  setDisplayDetail(detail: AvailableDetail): void {
    this.displayDetail = detail;
  }

  getDisplayDetail(): AvailableDetail | undefined {
    return this.displayDetail;
  }

  setGrayUser(gray: boolean): void {
    this.grayUser = gray;
  }

  isGrayUser(): boolean {
    return this.grayUser;
  }

  setState(state: number): void {
    this.state = state;
  }

  getState(): number {
    return this.state;
  }

  setNoAmountAndOutOfAvailable(val: boolean): void {
    this.noAmountAndOutOfAvailable = val;
  }

  isNoAmountAndOutOfAvailable(): boolean {
    return this.noAmountAndOutOfAvailable;
  }

  setNoAmountAndServiceExpired(val: boolean): void {
    this.noAmountAndServiceExpired = val;
  }

  isNoAmountAndServiceExpired(): boolean {
    return this.noAmountAndServiceExpired;
  }

  isAvailable(): boolean {
    return this.displayTotalAvailable > 0;
  }

  amountToAvailable(maximumAvailable: number): number {
    // 根据余额计算等效可用量
    return Math.min(this.amount, maximumAvailable);
  }
}

export class ResourceItemStateVO {
  private total: number = 0;
  private displayTotalAvailable: number = 0;
  private isHandleDailyChange: number = 0;

  setTotal(total: number): void {
    this.total = total;
  }

  getTotal(): number {
    return this.total;
  }

  setDisplayTotalAvailable(displayTotalAvailable: number): void {
    this.displayTotalAvailable = displayTotalAvailable;
  }

  getDisplayTotalAvailable(): number {
    return this.displayTotalAvailable;
  }

  setIsHandleDailyChange(isHandleDailyChange: number): void {
    this.isHandleDailyChange = isHandleDailyChange;
  }

  getIsHandleDailyChange(): number {
    return this.isHandleDailyChange;
  }
}

export class UserFlow {
  userId: string;
  sumFlow: number;
}

export class UserSpace {
  userId: string;
  sumSpace: number;
}

export class UserResourceUsageChange {
  userId: string;
  sumFlow: number;
  sumSpace: number;
}

export class UserState {
  private userId: string;
  private unionId?: string;
  private totalSpace: number;
  private usedSpace: number;
  private totalFlow: number;
  private usedFlow: number;
  private expirationTime: Date;

  setUserId(userId: string): void {
    this.userId = userId;
  }

  getUserId(): string {
    return this.userId;
  }

  setUnionId(unionId: string | undefined): void {
    this.unionId = unionId;
  }

  getUnionId(): string | undefined {
    return this.unionId;
  }

  setTotalSpace(totalSpace: number): void {
    this.totalSpace = totalSpace;
  }

  getTotalSpace(): number {
    return this.totalSpace;
  }

  setUsedSpace(usedSpace: number): void {
    this.usedSpace = usedSpace;
  }

  getUsedSpace(): number {
    return this.usedSpace;
  }

  setTotalFlow(totalFlow: number): void {
    this.totalFlow = totalFlow;
  }

  getTotalFlow(): number {
    return this.totalFlow;
  }

  setUsedFlow(usedFlow: number): void {
    this.usedFlow = usedFlow;
  }

  getUsedFlow(): number {
    return this.usedFlow;
  }

  setExpirationTime(expirationTime: Date): void {
    this.expirationTime = expirationTime;
  }

  getExpirationTime(): Date {
    return this.expirationTime;
  }
}
