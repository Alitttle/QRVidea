---
name: vue-components-usage
description: Provides comprehensive guidance on using @polyv/vue-components library including installation, all component imports, hooks usage, form system, and module organization. Use when working with @polyv/vue-components, importing Vue components, using composables, building forms, or when asking about the component library structure and usage.
---

# @polyv/vue-components 使用指南

## 组件库信息

- **包名**: `@polyv/vue-components`
- **版本**: 1.6.1
- **支持框架**: Vue 2.7+ 和 Vue 3
- **包管理器**: pnpm (workspace)
- **Peer Dependencies**: `@polyv/utils@^2.0.0`

## 安装

```bash
pnpm add @polyv/vue-components @polyv/utils
```

## 导入方式

### 按需导入组件

```typescript
import { PwcButton, PwcCard, PwcTable, PwcSelect } from '@polyv/vue-components';
```

### 按需导入 Hooks

```typescript
import { useCountDown, useFullscreen, useRequest } from '@polyv/vue-components';
```

### 导入类型定义

```typescript
import type {
  SizeData,
  Point,
  MaybeArray,
  SelectOptionItem
} from '@polyv/vue-components';
```

## 组件命名规则

所有组件以 `Pwc` 前缀命名（Polyv Vue Components 的缩写）。

## 文档地址

所有组件的详细文档地址：`https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/`

每个组件下方都提供了对应的文档链接，可以直接点击查看详细的使用说明、API 文档和示例代码。

## 完整组件列表

### 基础组件

- [`PwcButton`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/base/button/button.html) - 按钮
- [`PwcCard`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/card/card.html) - 卡片
- [`PwcTag`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/tag/tag.html) - 标签
- [`PwcEmpty`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/empty/empty.html) - 空状态
- [`PwcLoading`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/loading/loading.html) - 加载中
- [`PwcProgress`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/progress/progress.html) - 进度条
- [`PwcSlider`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/slider/slider.html) - 滑块

### 布局组件

- [`PwcTabs`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/navigation/tabs/tabs.html) - 标签页
- `PwcTabPane` - 标签页面板（在 Tabs 文档中）
- [`PwcResizeBox`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/tool/resize-box/resize-box.html) - 可调整大小的容器
- [`PwcScrollbar`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/base/scrollbar/scrollbar.html) - 滚动条
- `PwcZoomContainer` - 缩放容器（暂无文档）

### 反馈组件

- [`PwcAlert`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/alert/alert.html) - 警告提示
- [`PwcToast`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/toast/toast.html) - 轻提示（通过 `useToast()` 使用）
- [`PwcMessageBox`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/message-box/message-box.html) - 消息框（通过 `useMessageBox()` 使用）
- [`PwcPopup`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/popup/popup.html) - 弹出层
- [`PwcPopover`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/popover/popover.html) - 气泡卡片
- [`PwcPopconfirm`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/popconfirm/popconfirm.html) - 气泡确认框
- [`PwcTooltip`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/tooltip/tooltip.html) - 文字提示
- [`PwcActionSheet`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/action-sheet/action-sheet.html) - 动作面板

### 表单组件（Form System）

表单系统是组件库的核心功能，提供完整的表单解决方案：

**表单容器和结构**:

- [`PwcFormWrap`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/form/form.html) - 表单容器（包裹所有表单项）
- `PwcFormItem` - 表单项（包裹单个表单控件，在 [Form 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/form/form.html) 中）
- `PwcFormGroup` - 表单组（用于组合多个控件，在 [Form 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/form/form.html) 中）
- `PwcFormSubmitButton` - 表单提交按钮（在 [Form 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/form/form.html) 中）

**表单控件**:

- [`PwcInput`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/input/input.html) - 输入框（支持文本、密码、数字、文本域等）
- [`PwcInputNumber`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/input-number/input-number.html) - 数字输入框
- [`PwcSelect`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/select/select.html) - 选择器（下拉选择）
- [`PwcCheckbox`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/checkbox/checkbox.html) - 复选框
- [`PwcCheckboxGroup`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/checkbox/checkbox.html) - 复选框组
- [`PwcRadio`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/radio/radio.html) - 单选框
- [`PwcRadioGroup`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/radio/radio.html) - 单选框组
- [`PwcSwitch`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/switch/switch.html) - 开关
- [`PwcDatePicker`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/date-picker/date-picker.html) - 日期选择器
- [`PwcTimezonePicker`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/timezone-picker/timezone-picker.html) - 时区选择器
- [`PwcAreaPicker`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/area-picker/area-picker.html) - 地区选择器
- [`PwcImageUpload`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/image-upload/image-upload.html) - 图片上传
- [`PwcVideoUpload`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/video-upload/video-upload.html) - 视频上传
- [`PwcTransfer`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/transfer/transfer.html) - 穿梭框
- [`PwcProtocol`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/form/protocol/protocol.html) - 协议复选框

### 数据展示

- [`PwcTable`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/table/table.html) - 表格
- `PwcTableColumn` - 表格列（在 [Table 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/table/table.html) 中）
- [`PwcPagination`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/navigation/pagination/pagination.html) - 分页
- [`PwcSwiper`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/swiper/swiper.html) - 轮播图
- `PwcSwiperSlide` - 轮播图滑块（在 [Swiper 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/swiper/swiper.html) 中）
- [`PwcImagePreview`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/image-preview/image-preview.html) - 图片预览
- [`PwcImageCropper`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/tool/image-cropper/image-cropper.html) - 图片裁剪
- [`PwcInfoCard`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/info-card/info-card.html) - 信息卡片
- [`PwcFileIcon`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/tool/file-icon/file-icon.html) - 文件图标

### 导航组件

- [`PwcDropdown`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/navigation/dropdown/dropdown.html) - 下拉菜单
- `PwcDropdownMenu` - 下拉菜单容器（在 [Dropdown 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/navigation/dropdown/dropdown.html) 中）
- `PwcDropdownItem` - 下拉菜单项（在 [Dropdown 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/navigation/dropdown/dropdown.html) 中）
- [`PwcCategorySelect`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/category-select/category-select.html) - 分类选择器
- `PwcCategorySelectItem` - 分类选择器项（在 [CategorySelect 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/category-select/category-select.html) 中）

### 业务组件

- [`PwcDataExportEntrance`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/business/data-export/data-export.html) - 数据导出入口
- `PwcDataExportRecord` - 数据导出记录（在 [DataExport 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/business/data-export/data-export.html) 中）
- [`PwcExternalLinks`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/business/external-links/external-links.html) - 外部链接
- [`PwcLiveStatusTag`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/business/live-status-tag/live-status-tag.html) - 直播状态标签
- [`PwcNormalPendant`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/business/normal-pendant/normal-pendant.html) - 普通挂件
- [`PwcRewardReceivePopup`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/business/reward-receive/reward-receive.html) - 奖励领取弹窗

### 其他组件

- [`PwcBasicCountdown`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/data-display/basic-countdown/basic-countdown.html) - 基础倒计时
- [`PwcBubbleAnimation`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/animation/bubble-animation/bubble-animation.html) - 气泡动画
- [`PwcExample`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/feedback/example/example.html) - 示例组件

### 图标组件

- [`PwcIcons`](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/base/icon/icon.html) - 图标集合（可通过 `install` 方法全局注册）

所有图标以 `PwcIcon` 前缀命名，共 66 个图标，详见 [Icon 文档](https://polyv-frontend-sdk-test-01.oss-cn-shenzhen.aliyuncs.com/vue-components-doc/components/base/icon/icon.html)。

或使用 `PwcIcons.install()` 全局注册所有图标。

## 完整 Hooks 列表

### Animation（动画）

- `useGifHandler` - GIF 处理
- `useImageAnimation` - 图片动画
- `useSpecialEffect` - 特效
- `useSvgaAnimation` - SVGA 动画

### Business（业务）

- `useAppElement` - 应用元素
- `useAppUniqueId` - 应用唯一ID
- `useAppUserAgent` - 应用用户代理
- `useBusinessType` - 业务类型
- `useConfigProvider` - 配置提供者
- `useNickname` - 昵称处理
- `usePageFullscreen` - 页面全屏
- `useRequest` - 请求处理
- `useResizeOssImage` - OSS 图片缩放
- `useShortNumber` - 短数字格式化
- `useSkinColor` - 皮肤颜色
- `useTrackEvent` - 事件追踪

### Components（组件相关）

- `useAutoTopmost` - 自动置顶
- `useConfirmCancel` - 确认取消
- `usePopper` - 弹出定位

### Element（元素）

- `useAppendTo` - 追加到元素
- `useDocumentVisible` - 文档可见性
- `useElementSize` - 元素尺寸
- `useEventListener` - 事件监听
- `useResizeObserver` - 尺寸观察
- `useScrollLock` - 滚动锁定
- `useTextEllipsis` - 文本省略
- `useOverflowCount` - 溢出计数

### Interactive（交互）

- `useDoubleClick` - 双击
- `useFullscreen` - 全屏
- `useHover` - 悬停
- `useHoverVisible` - 悬停可见
- `useMouseWheel` - 鼠标滚轮
- `useOutside` - 外部点击
- `usePressHold` - 长按
- `useScreenOrientation` - 屏幕方向
- `useScroll` - 滚动
- `useSoundEffect` - 音效
- `useVibrate` - 震动

### Pagination（分页）

- `useScrollPagination` - 滚动分页
- `useStaticPagination` - 静态分页

### Platform（平台）

- `useWeixinMiniProgram` - 微信小程序
- `useWeixinSdk` - 微信 SDK

### State（状态）

- `createGlobalStore` - 创建全局状态

### Tools（工具）

- `useAutoListen` - 自动监听
- `useBrowser` - 浏览器信息
- `useClipboard` - 剪贴板
- `useCountDown` - 倒计时
- `useDownload` - 下载
- `useEventBus` - 事件总线
- `useLinkOpen` - 链接打开
- `useQueue` - 队列
- `useRequestAnimationFrame` - 请求动画帧
- `useSetInterval` - 设置间隔
- `useSetTimeout` - 设置超时
- `useSimpleVisible` - 简单可见性
- `useTargetEventEmitter` - 目标事件发射器
- `useTaskQueue` - 任务队列
- `useWindowResizeListener` - 窗口尺寸监听
- `useZIndex` - Z 索引管理

### Vue（Vue 相关）

- `useModelValue` - 模型值
- `useStorageRef` - 存储引用
- `useVue` - Vue 实例

## 插件（Plugins）

- `AsyncValidator` - 异步验证器
- `loadSvgaPlayer` - SVGA 播放器加载

## 类型定义（Interface）

- `SizeData` - 尺寸数据 `{ width: number; height: number }`
- `Point` - 坐标点 `{ x: number; y: number }`
- `MaybeArray<T>` - 可能是数组 `T | T[]`
- `UniversalParams<V>` - 通用参数对象 `{ [key: string]: V }`
- `SelectOptionItem` - 选择器选项项
- `SelectValue` - 选择器值类型
- `DatePickerValue` - 日期选择器值类型
- `InputNumberValue` - 数字输入框值类型
- `AreaPickerValue` - 地区选择器值类型
- `ValidatorRules` - 验证规则类型

## 使用示例

### 基础组件使用

```vue
<template>
  <div>
    <PwcButton type="primary" @click="handleClick">点击我</PwcButton>
    <PwcCard title="卡片标题">卡片内容</PwcCard>
  </div>
</template>

<script setup lang="ts">
import { PwcButton, PwcCard } from '@polyv/vue-components';

const handleClick = () => {
  console.log('按钮被点击');
};
</script>
```

### 表单系统使用

表单系统是组件库的核心功能，提供完整的表单解决方案：

```vue
<template>
  <PwcFormWrap
    :form-data="formData"
    :form-rules="formRules"
    :submit-action="submitForm"
  >
    <!-- 文本输入 -->
    <PwcFormItem form-field="name" label="姓名" required>
      <PwcInput v-model="formData.name" placeholder="请输入姓名" />
    </PwcFormItem>

    <!-- 选择器 -->
    <PwcFormItem form-field="category" label="分类">
      <PwcSelect
        v-model="formData.category"
        placeholder="请选择分类"
        :options="categoryOptions"
      />
    </PwcFormItem>

    <!-- 数字输入 -->
    <PwcFormItem form-field="age" label="年龄">
      <PwcInputNumber v-model="formData.age" placeholder="请输入年龄" />
    </PwcFormItem>

    <!-- 复选框组 -->
    <PwcFormItem form-field="hobby" label="爱好">
      <PwcCheckboxGroup v-model="formData.hobby">
        <PwcCheckbox checkbox-value="travel" label="旅行" />
        <PwcCheckbox checkbox-value="swimming" label="游泳" />
      </PwcCheckboxGroup>
    </PwcFormItem>

    <!-- 单选框组 -->
    <PwcFormItem form-field="work" label="工作">
      <PwcRadioGroup v-model="formData.work">
        <PwcRadio radio-value="developer" label="开发" />
        <PwcRadio radio-value="designer" label="设计" />
      </PwcRadioGroup>
    </PwcFormItem>

    <!-- 开关 -->
    <PwcFormItem form-field="isInternal" label="是否内部员工">
      <PwcSwitch v-model="formData.isInternal" />
    </PwcFormItem>

    <!-- 日期选择器 -->
    <PwcFormItem form-field="datetime" label="日期时间">
      <PwcDatePicker v-model="formData.datetime" show-time />
    </PwcFormItem>

    <!-- 图片上传 -->
    <PwcFormItem form-field="images" label="图片附件">
      <PwcImageUpload
        v-model="formData.images"
        multiple
        :controller="controller"
      />
    </PwcFormItem>

    <!-- 文本域 -->
    <PwcFormItem form-field="remark" label="备注">
      <PwcInput
        v-model="formData.remark"
        placeholder="请输入备注"
        use-textarea
      />
    </PwcFormItem>

    <!-- 提交按钮 -->
    <PwcFormItem>
      <PwcFormSubmitButton block />
    </PwcFormItem>
  </PwcFormWrap>
</template>

<script setup lang="ts">
import {
  PwcFormWrap,
  PwcFormItem,
  PwcFormSubmitButton,
  PwcInput,
  PwcSelect,
  PwcInputNumber,
  PwcCheckbox,
  PwcCheckboxGroup,
  PwcRadio,
  PwcRadioGroup,
  PwcSwitch,
  PwcDatePicker,
  PwcImageUpload,
  type ValidatorRules,
  type SelectOptionItem
} from '@polyv/vue-components';
import { reactive } from 'vue';

const formData = reactive({
  name: '',
  category: '',
  age: 0,
  hobby: [],
  work: '',
  isInternal: false,
  datetime: null,
  images: [],
  remark: ''
});

const categoryOptions: SelectOptionItem[] = [
  { label: '选项1', value: 'option1' },
  { label: '选项2', value: 'option2' }
];

const formRules: ValidatorRules = {
  name: [{ required: true, message: '请输入姓名' }]
};

const submitForm = async () => {
  console.log('提交表单', formData);
  // 处理表单提交
};
</script>
```

### 表单组合使用（FormGroup）

```vue
<template>
  <PwcFormItem label="手机号">
    <PwcFormGroup>
      <template #prefix>
        <PwcSelect v-model="areaCode" :options="areaCodeOptions" />
      </template>
      <PwcInput v-model="phone" placeholder="请输入手机号" />
    </PwcFormGroup>
  </PwcFormItem>
</template>

<script setup lang="ts">
import {
  PwcFormItem,
  PwcFormGroup,
  PwcSelect,
  PwcInput
} from '@polyv/vue-components';
</script>
```

### Hooks 使用

```vue
<template>
  <div>
    <p>倒计时: {{ countdown }}</p>
    <PwcButton @click="toggleFullscreen">切换全屏</PwcButton>
  </div>
</template>

<script setup lang="ts">
import { PwcButton } from '@polyv/vue-components';
import { useCountDown, useFullscreen } from '@polyv/vue-components';

const { countdown } = useCountDown(60);
const { toggle: toggleFullscreen } = useFullscreen();
</script>
```

### Toast 和 MessageBox 使用

```vue
<script setup lang="ts">
import { useToast, useMessageBox } from '@polyv/vue-components';

const { toast } = useToast();
const { messageBox } = useMessageBox();

// 显示提示
toast.success('操作成功');
toast.error('操作失败');
toast.warning('警告信息');
toast.info('提示信息');

// 显示确认框
const handleConfirm = async () => {
  try {
    await messageBox({
      title: '确认',
      message: '确定要删除吗？'
    }).$confirm();
    console.log('用户确认');
  } catch {
    console.log('用户取消');
  }
};

// 显示提示框
const handleAlert = async () => {
  await messageBox({
    title: '提示',
    message: '这是一个提示信息'
  }).$alert();
};

// 显示输入框
const handlePrompt = async () => {
  try {
    const value = await messageBox({
      title: '输入',
      message: '请输入内容'
    }).$prompt();
    console.log('用户输入:', value);
  } catch {
    console.log('用户取消');
  }
};
</script>
```

### 配置提供者使用

```vue
<script setup lang="ts">
import {
  useConfigProvider,
  useBusinessTypeProvide
} from '@polyv/vue-components';

// 配置全局语言和皮肤
useConfigProvider({
  globalLang: () => 'zh-CN',
  getSkinColorConfig: () => ({
    skinColorMode: 'light',
    themeColor: '#202127'
  })
});

// 配置业务类型
useBusinessTypeProvide(() => 'live');
</script>
```

### 图标使用

```vue
<template>
  <div>
    <!-- 方式1: 使用图标组件 -->
    <PwcIconSearch />
    <PwcIconAdd />

    <!-- 方式2: 全局注册后使用 -->
    <pwc-icon-search />
  </div>
</template>

<script setup lang="ts">
// 方式1: 按需导入
import { PwcIconSearch, PwcIconAdd } from '@polyv/vue-components';

// 方式2: 全局注册（在 main.ts 中）
// import { PwcIcons } from '@polyv/vue-components';
// app.use(PwcIcons);
</script>
```

### 表格使用

```vue
<template>
  <PwcTable :data="tableData" :columns="columns" @row-click="handleRowClick" />
</template>

<script setup lang="ts">
import { PwcTable, PwcTableColumn } from '@polyv/vue-components';
import type { TableColumn } from '@polyv/vue-components';

const tableData = ref([...]);
const columns: TableColumn[] = [
  { prop: 'name', label: '姓名' },
  { prop: 'age', label: '年龄' },
];

const handleRowClick = (row: any) => {
  console.log('行被点击', row);
};
</script>
```

## 样式导入

组件库会自动导入基础样式，无需手动导入。如果需要自定义主题，可以覆盖 CSS 变量。

## 注意事项

1. **依赖要求**: 必须安装 `@polyv/utils@^2.0.0` 作为 peer dependency
2. **Vue 版本**: 支持 Vue 2.7+ 和 Vue 3，组件库会自动处理版本兼容
3. **按需导入**: 推荐使用按需导入以减少打包体积
4. **TypeScript**: 组件库提供完整的 TypeScript 类型定义
5. **样式**: 组件库使用 SCSS，样式会自动注入
6. **表单系统**: 表单组件需要在 `PwcFormWrap` 和 `PwcFormItem` 中使用才能获得完整的验证和提交功能

## 查看完整文档

- 运行 `pnpm dev-doc` 启动文档服务查看完整组件文档
- 运行 `pnpm dev` 启动示例项目查看使用示例
