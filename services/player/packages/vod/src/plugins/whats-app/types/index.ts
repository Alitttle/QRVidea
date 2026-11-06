export interface WhatsAppPhoneItem {
  /** 手机区号 */
  countryCallingCode: string;
  /** 手机号 */
  phoneNumber: string;
  /** 名称 */
  customerServiceName: string;
}

export interface WhatsAppConfig {
  /** 是否开启 */
  isOpen: boolean;
  /** 按钮颜色 */
  color: string;
  /** 手机列表 */
  phones: WhatsAppPhoneItem[];
}
