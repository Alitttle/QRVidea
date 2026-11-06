// 主模块声明，包含所有组件
interface ChoiceFileOptions {
  /**
   * 文件选择后的回调函数
   * @param file 选择的文件，当multiple为true时为文件数组，否则为单个文件
   */
  callback?: (file: File | File[]) => void;

  /**
   * 自定义accept属性值，指定可选择的文件类型
   */
  acceptType?: string;

  /**
   * 预定义的文件类型
   */
  fileType?: 'excel' | 'vodVideo';

  /**
   * 是否允许多选文件
   * @default false
   */
  multiple?: boolean;
}

interface ConfirmOptions {
  /** 弹窗标题（与 Dialog 一致时传入） */
  title?: string;
  /** 二次确认文本 */
  message?: string;
  /** 确认按钮文案 */
  confirmText?: string;
  /** 取消按钮文案 */
  cancelText?: string;
  /** 窗口宽度，默认 400px */
  width?: string;
  /** 是否显示底部按钮，默认 true */
  showFooterBtn?: boolean;
  /** 使用 html 字符串，默认 false */
  useHtmlString?: boolean;
  /** 倒计时自动确认（秒） */
  countDown?: number;
  /** 确认提示 */
  confirmTips?: string;
  /** 确认提示类型，同 Tips 组件，默认 normal */
  confirmTipsType?: string;
  /** 倒计时结束后，是否自动确认，默认 true */
  autoConfirm?: boolean;
  /** 渲染节点（v2.18.0+） */
  mountEl?: string;
  // 其它 Dialog 对话框的 props 可选参数
  [key: string]: any;
}

// Promise 回调参数类型
interface ConfirmCatchPayload {
  /** 触发类型 */
  type: string;
  /** 是否关闭按钮 */
  isCloseIcon?: boolean;
  /** 是否遮罩层 */
  isMask?: boolean;
  /** 是否取消按钮 */
  isCancelBtn?: boolean;
}

declare module '@polyv/polyv-ui/lib-admin' {
  // 通用类型定义
  export type Size = 'small' | 'medium' | 'large' | '' | undefined;
  export type PlacementType =
    | 'top'
    | 'top-start'
    | 'top-end'
    | 'bottom'
    | 'bottom-start'
    | 'bottom-end'
    | 'left'
    | 'left-start'
    | 'left-end'
    | 'right'
    | 'right-start'
    | 'right-end';

  // 图标组件
  export const Icon: Vue.ComponentOptions<
    Vue,
    {
      /** 图标名称 */
      icon: string;
      /** 元素标签 */
      tag: string;
    }
  >;

  // 按钮组件
  export const Button: Vue.ComponentOptions<
    Vue,
    {
      /** 按钮文本 */
      value: string;
      /** 按钮尺寸 */
      size: Size;
      /** 按钮类型 */
      type: 'normal' | 'operate' | 'delete' | 'cancel';
      /** 是否为方形按钮 */
      square: boolean;
      /** 禁用状态 */
      disabled: boolean;
      /** 链接样式按钮 */
      linkBtn: boolean;
      /** 点击事件 */
      onClick(event: Event): void;
    }
  >;

  // 输入框组件
  export const Input: Vue.ComponentOptions<
    Vue,
    {
      /** 输入值 */
      value: string | number;
      /** 输入框类型 */
      type: string;
      /** 占位符 */
      placeholder: string;
      /** 尺寸 */
      size: Size;
      /** 禁用状态 */
      disabled: boolean;
      /** 只读状态 */
      readonly: boolean;
      /** 可清除 */
      clearable: boolean;
      /** 前缀图标 */
      prefixIcon: string;
      /** 后缀图标 */
      suffixIcon: string;
      /** 最大输入长度 */
      maxlength: number;
      /** 显示字符计数 */
      'show-length-limit': boolean;
      /** 聚焦输入框 */
      focus(): void;
      /** 取消聚焦 */
      blur(): void;
    }
  >;

  // 图片粘贴输入框
  export const InputPasteImage: Vue.ComponentOptions<
    Vue,
    {
      /** 输入值 */
      value: string;
      /** 占位符 */
      placeholder: string;
    }
  >;

  // 菜单相关组件
  export const Menu: Vue.ComponentOptions<
    Vue,
    {
      /** 活动索引 */
      activeIndex: string;
      /** 菜单模式 */
      mode: 'horizontal' | 'vertical';
      /** 菜单主题 */
      theme: string;
    }
  >;

  export const MenuItem: Vue.ComponentOptions<
    Vue,
    {
      /** 项目索引 */
      index: string;
      /** 禁用状态 */
      disabled: boolean;
    }
  >;

  export const MenuGroup: Vue.ComponentOptions<
    Vue,
    {
      /** 分组标题 */
      title: string;
    }
  >;

  // 栅格布局组件
  export const Row: Vue.ComponentOptions<
    Vue,
    {
      /** 网格间距 */
      gutter: number;
      /** 布局类型 */
      type: string;
      /** 水平对齐 */
      justify: string;
      /** 垂直对齐 */
      align: string;
    }
  >;

  export const Col: Vue.ComponentOptions<
    Vue,
    {
      /** 列跨度 */
      span: number;
      /** 列偏移 */
      offset: number;
      /** 列下拉 */
      pull: number;
      /** 列上推 */
      push: number;
    }
  >;

  export const Table: Vue.ComponentOptions<
    Vue,
    {
      /** 表格数据 */
      dataSource: Array<any>;
      /** 表格尺寸 */
      size: Size;
      /** 表格类型 */
      type: 'default' | 'bordered';
      /** 是否可排序 */
      sortable: boolean;
    }
  >;
  export const TableColumn: Vue.ComponentOptions<
    Vue,
    {
      /** 列标题 */
      label: string;
      /** 列属性 */
      prop: string;
      /** 列宽度 */
      width: string | number;
      /** 对齐方式 */
      align: 'left' | 'center' | 'right';
      /** 是否可排序 */
      sortable: boolean;
    }
  >;

  export const ConditionFilter: Vue.ComponentOptions<
    Vue,
    {
      /** 过滤条件 */
      value: any;
      /** 是否为自定义搜索 */
      customSearch: boolean;
      /** 是否显示搜索按钮 */
      showSearchBtn: boolean;
    }
  >;

  export const ConditionFilterItem: Vue.ComponentOptions<
    Vue,
    {
      /** 过滤项名称 */
      label: string;
      /** 过滤项值 */
      value: string | number;
      /** 是否禁用 */
      disabled: boolean;
      /** 类型 */
      type: 'select' | 'date' | 'month' | 'daterange' | 'input' | 'inputNumber';
    }
  >;

  // 分页器
  export const Pagination: Vue.ComponentOptions<
    Vue,
    {
      /** 当前页码 */
      currentPage: number;
      /** 每页大小 */
      pageSize: number;
      /** 总项目数 */
      total: number;
      /** 页码大小选项 */
      pageSizes: Array<number>;
      /** 布局 */
      layout: string;
    }
  >;

  // 滑块组件
  export const Slider: Vue.ComponentOptions<
    Vue,
    {
      /** 滑块值 */
      value: number;
      /** 最小值 */
      min: number;
      /** 最大值 */
      max: number;
      /** 步长 */
      step: number;
      /** 禁用状态 */
      disabled: boolean;
    }
  >;

  // 文字提示
  export const Tips: Vue.ComponentOptions<
    Vue,
    {
      /** 提示文本 */
      text: string;
      /** 提示类型 */
      type: string;
      /** 图标 */
      icon: string;
    }
  >;

  // 复选框
  export const Checkbox: Vue.ComponentOptions<
    Vue,
    {
      /** 复选框值 */
      value: boolean | string | number;
      /** 复选框标签 */
      label: string;
      /** 禁用状态 */
      disabled: boolean;
    }
  >;
  // 单选
  export const Radio: Vue.ComponentOptions<
    Vue,
    {
      /** 单选框值 */
      value: string | number;
      /** 单选框标签 */
      label: string;
      /** 禁用状态 */
      disabled: boolean;
    }
  >;
  // 单选组
  export const RadioGroup: Vue.ComponentOptions<
    Vue,
    {
      /** 选中值 */
      value: string | number;
      /** 禁用状态 */
      disabled: boolean;
      /** 单选框尺寸 */
      size: Size;
    }
  >;

  // 弹层
  export const Popper: Vue.ComponentOptions<
    Vue,
    {
      /** 弹层可见性 */
      visible: boolean;
      /** 弹层位置 */
      placement: PlacementType;
      /** 参考元素 */
      reference: HTMLElement | Vue;
      /** 弹层内容 */
      content: string;
      /** 显示箭头 */
      showArrow: boolean;
    }
  >;

  // 级联选择器
  export const Cascader: Vue.ComponentOptions<
    Vue,
    {
      /** 选中值 */
      value: Array<string | number>;
      /** 选项数据 */
      options: Array<any>;
      /** 属性配置 */
      props: object;
      /** 占位符 */
      placeholder: string;
      /** 禁用状态 */
      disabled: boolean;
      /** 可清除 */
      clearable: boolean;
    }
  >;

  // 直播封面图
  export const ChannelCover: Vue.ComponentOptions<
    Vue,
    {
      /** 封面URL */
      src: string;
      /** 宽度 */
      width: string;
      /** 高度 */
      height: string;
    }
  >;

  // 配置提供者
  export const ConfigProvider: Vue.ComponentOptions<
    Vue,
    {
      /** 配置选项 */
      config: any;
    }
  >;

  // 下拉菜单
  export const Dropdown: Vue.ComponentOptions<
    Vue,
    {
      /** 触发类型 */
      trigger: 'click' | 'hover';
      /** 点击时隐藏 */
      hideOnClick: boolean;
      /** 位置 */
      placement: PlacementType;
    }
  >;

  export const DropdownMenu: Vue.ComponentOptions<Vue, object>;

  export const DropdownItem: Vue.ComponentOptions<
    Vue,
    {
      /** 项目命令 */
      command: string | number;
      /** 禁用状态 */
      disabled: boolean;
      /** 分割线 */
      divided: boolean;
    }
  >;

  // 折叠动画
  export const CollapseTransition: Vue.ComponentOptions<
    Vue,
    {
      /** 使用淡入淡出效果 */
      fade: boolean;
      /** 转换期间隐藏溢出内容 */
      overflowHidden: boolean;
    }
  >;

  // 日期选择器工具函数
  export const DatePicker: {
    /** 格式化日期 */
    formatDate: (date: Date, format: string) => string;
    /** 解析日期 */
    parseDate: (dateString: string, format: string) => Date;
  };

  // Popper管理器
  export const PopperManager: {
    /** 为元素设置z-index属性 */
    openPopper: (elem: HTMLElement) => void;
    /** z-index值 */
    zIndex: number;
  };

  export const Select: Vue.ComponentOptions<
    Vue,
    {
      /** 选中值 */
      value: string | number;
      /** 选项数据 */
      options: Array<any>;
      /** 占位符 */
      placeholder: string;
      /** 禁用状态 */
      disabled: boolean;
      /** 可清除 */
      clearable: boolean;
      /** 多选 */
      multiple: boolean;
      /** 选项属性 */
      optionProps: object;
      /** 选项过滤 */
      filterable: boolean;
    }
  >;
  export const SelectOption: Vue.ComponentOptions<
    Vue,
    {
      /** 选项值 */
      value: string | number;
      /** 选项标签 */
      label: string;
      /** 选项禁用状态 */
      disabled: boolean;
    }
  >;
  export const Toast: {
    success: (message: string, duration?: number) => void;
    warning: (message: string, duration?: number) => void;
    error: (message: string, duration?: number) => void;
    info: (message: string, duration?: number) => void;
  };
  export const Loading: {
    loading: () => void;
    close: () => void;
  };

  export const Tabs: Vue.ComponentOptions<
    Vue,
    {
      value: string | number;
    }
  >;

  export const TabPanel: Vue.ComponentOptions<
    Vue,
    {
      label: string;
      name: string;
    }
  >;
  export const TabPane: Vue.ComponentOptions<
    Vue,
    {
      label: string;
      name: string;
    }
  >;

  export const Form: Vue.ComponentOptions<
    Vue,
    {
      'label-position': 'left' | 'right' | 'top';
      'label-width': string;
    }
  >;

  export const FormItem: Vue.ComponentOptions<
    Vue,
    {
      label: string;
    }
  >;

  export const Alert: Vue.ComponentOptions<
    Vue,
    {
      title: string;
      type: 'success' | 'warning' | 'info' | 'error';
      closable: boolean;
      'show-icon': boolean;
    }
  >;

  export const Tree: Vue.ComponentOptions<
    Vue,
    {
      /** 展示的数据 */
      data: any[];
      /** 手风琴模式 */
      accordion: boolean;
      /** 是否高亮选中行 */
      highlightCurrent: boolean;
      /** 选中行的值 */
      currentValue: string | number;
      /** 配置选项 */
      props: object;
    }
  >;

  export const OrganizationPicker: Vue.ComponentOptions<
    Vue,
    {
      /** 绑定的选中值 */
      value: any[];
      /** 树状数据 */
      treeData: any[];
      /** 树状组件参数 */
      treeProps: object;
      /** 部门图标 */
      departmentIcon: string;
      /** 成员图标 */
      staffIcon: string;
      /** 搜索回调 */
      searchCallback: (value: string) => { departments: any[]; staffs: any[] };
      /** 是否禁用部门选择 */
      disabledDepartment: boolean;
    }
  >;

  // Tooltip 组件
  export const Tooltip: Vue.ComponentOptions<
    Vue,
    {
      /** 提示文本 */
      text: string;
      /** 提示类型 */
      type: string;
      /** 图标 */
      icon: string;
    }
  >;

  // 确认弹窗组件
  export const Confirm: Vue.ComponentOptions<
    Vue,
    {
      /** 二次确认文本 */
      message?: string;
      /** 使用 html 字符串，默认 false */
      useHtmlString?: boolean;
      /** 窗口宽度，默认 400px */
      width?: string;
      /** 是否显示底部按钮，默认 true */
      showFooterBtn?: boolean;
      /** 倒计时自动确认（秒） */
      countDown?: number;
      /** 确认按钮文本 */
      confirmText?: string;
      /** 取消按钮文本 */
      cancelText?: string;
      /** 确认提示 */
      confirmTips?: string;
      /** 确认提示类型，默认 normal */
      confirmTipsType?: string;
      /** 倒计时结束后，是否自动确认，默认 true */
      autoConfirm?: boolean;
      /** 渲染节点 */
      mountEl?: string;
      /** 显示弹窗 */
      show: () => void;
      /** 关闭弹窗 */
      close: () => void;
      /** 启动倒计时 */
      startCountDown: () => void;
      /** 关闭倒计时 */
      closeCountDown: () => void;
      /** 触发确认 */
      handleConfirm: () => void;
      /** 触发关闭 */
      handleClose: (type?: string) => void;
      /** 触发 afterLeave */
      handleAfterLeave: () => void;
      /** 以 Promise 方式弹出 */
      confirm: () => Promise<any>;
      /** v-model 控制弹窗显示 */
      visible: boolean;
      /** 剩余倒计时 */
      countDownSurplus: number;
    }
  >;

  export const Dialog: Vue.Component<
    Vue,
    {
      /** 是否打开 */
      visible: boolean;
      /** 标题 */
      title: string;
      /** 宽度 */
      width: string;
    }
  >;

  export const ColorPicker: Vue.Component<
    Vue,
    {
      /** 颜色 */
      color: string;
    }
  >;

  export const Textarea: Vue.Component<
    Vue,
    {
      /** 绑定值 */
      value: string;
    }
  >;

  export const Switch: Vue.Component<Vue>;
  export const InputNumber: Vue.Component<Vue>;
  export const Editor: Vue.Component<Vue>;
  export const ImageUpload: Vue.Component<Vue> & {
    imgUpload: (params: {
      data: {
        vid: string;
      };
      autoFileSource: File | File[];
    }) => Promise<string>;
  };
  export const SelectOptionGroup: Vue.Component<Vue>;
}

declare module '@polyv/polyv-ui/lib-admin/image-upload' {
  const ImageUpload: Vue.PluginFunction<any>;
  export default ImageUpload;
}
