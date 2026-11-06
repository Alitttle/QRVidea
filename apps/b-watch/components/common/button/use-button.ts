import { ButtonSize, ButtonStatus, ButtonType } from "./button-types";
import { PropUtils } from "~/utils/vue-utils/props-utils";

export const buttonProps = () => ({
  /**
   * 文案
   */
  text: PropUtils.string.def(''),
  /**
   * 按钮类型，默认：{@link ButtonType.Primary}
   */
  type: PropUtils.enum<ButtonType>().def(ButtonType.Primary),
  /**
   * 按钮状态，默认：{@link ButtonStatus.Normal}
   */
  status: PropUtils.enum<ButtonStatus>().def(ButtonStatus.Normal),
  /**
   * 按钮大小，默认：{@link ButtonSize.Small}
   */
  size: PropUtils.enum<ButtonSize>().def(ButtonSize.Small),
  /**
   * 是否禁用
   */
  disabled: PropUtils.bool.def(false),
  /**
   * 是否块状按钮
   */
  block: PropUtils.bool.def(false),
  /**
   * 会员禁用状态
   */
  vipPeriodEnabled: PropUtils.bool.def(true),
  is: PropUtils.string.def('div'),
});
