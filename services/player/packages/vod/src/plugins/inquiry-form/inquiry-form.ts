import type { VodPlayerOptions } from '@/core/options';
import { applyPreviewDisabled, createPreviewSnapshot } from '../../common/utils/subtitle-preview';
import Plugin from '@/core/plugins/plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import { TriggerMethod } from '@/interface';
import { objectToStore } from '@/store/utils';
import type { VideoDetail } from '@/types/video';
import { createInquiryFormStore } from './store';
import InquiryFormSvelte from './svelte/inquiry-form.svelte';
import type { InquiryFormConfig } from './types';

const PREVIEW_KEYS = ['isInquiry', 'isClickShow', 'isCompleteShow', 'isPauseShow', 'isPopShow'] as const;

type InquiryFormPreviewSnapshot = Pick<InquiryFormConfig, (typeof PREVIEW_KEYS)[number]>;

export class InquiryFormPlugin extends Plugin {
  static name = 'inquiry-form';

  /** 已完成表单ID的存储键 */
  static computedIdStorageKey = 'VOD_FORM_COMPLETED';

  private __svelte?: InquiryFormSvelte;

  private isSubtitlePreview = false;

  private previewSnapshot?: Partial<InquiryFormPreviewSnapshot>;

  public store = createInquiryFormStore();

  // 表单数据操作方法引用
  private __formDataMethods = {
    save: null as ((formId: number) => void) | null,
    clear: null as ((formId: number) => void) | null,
    init: null as ((formId?: number) => void) | null
  };

  public install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
    this.isSubtitlePreview = options.isSubtitlePreview ?? false;

    let config: Partial<InquiryFormConfig> | undefined;
    if (options.inquiryForm) {
      config = options.inquiryForm;
    } else if (videoDetail?.player.forms.length) {
      config = videoDetail.player.forms[0];
    }

    if (config) {
      this.setupConfig(config);
    }

    this.__svelte = new InquiryFormSvelte({
      target: vodPlayer.getRootElement(),
      props: {
        vodPlayer,
        plugin: this,
      }
    });
  }

  /**
   * 初始化表单配置
   */
  public setupConfig(config: Partial<InquiryFormConfig>) {
    this.previewSnapshot = createPreviewSnapshot(config, PREVIEW_KEYS);
    objectToStore(this.normalizeConfig(config), this.store);
  }

  public setSubtitlePreview(isSubtitlePreview: boolean) {
    this.isSubtitlePreview = isSubtitlePreview;

    if (isSubtitlePreview) {
      this.closeInquiryForm();
    }

    if (this.previewSnapshot) {
      objectToStore(this.normalizeConfig(this.previewSnapshot), this.store);
    }
  }

  private normalizeConfig(config: Partial<InquiryFormConfig>): Partial<InquiryFormConfig> {
    if (!this.isSubtitlePreview) {
      return config;
    }

    return applyPreviewDisabled(config, PREVIEW_KEYS);
  }

  /**
   * 设置已完成的表单ID
   * @param formId 表单ID
   */
  public setComputedId(formId: number) {
    const computedIds = this.getComputedIds();

    // 清除已完成表单的本地存储数据
    this.clearFormDataStorage(formId);

    // 如果表单ID已经在已完成列表中，不需要再次添加
    if (computedIds.includes(formId)) {
      return;
    }

    computedIds.push(formId);
    localStorage.setItem(InquiryFormPlugin.computedIdStorageKey, JSON.stringify(computedIds));
  }

  /**
   * 获取已完成的表单ID列表
   */
  public getComputedIds(): number[] {
    const storageValue = localStorage.getItem(InquiryFormPlugin.computedIdStorageKey);
    if (storageValue) {
      try {
        return JSON.parse(storageValue);
      } catch (e) {
        return [];
      }
    }

    return [];
  }

  /**
   * 保存表单数据到本地存储
   * @param formId 表单ID
   */
  public saveFormDataStorage(formId: number) {
    if (this.__formDataMethods.save) {
      this.__formDataMethods.save(formId);
    }
  }

  /**
   * 清除表单数据的本地存储
   * @param formId 表单ID
   */
  public clearFormDataStorage(formId: number) {
    if (this.__formDataMethods.clear) {
      this.__formDataMethods.clear(formId);
    }
  }

  /**
   * 初始化表单数据，尝试从本地存储恢复
   * @param formId 表单ID
   */
  public initFormDataFromStorage(formId?: number) {
    if (this.__formDataMethods.init && formId) {
      this.__formDataMethods.init(formId);
    }
  }

  /**
   * 设置表单数据操作方法
   * @param saveFormData 保存表单数据方法
   * @param clearFormData 清除表单数据方法
   * @param initFormData 初始化表单数据方法
   */
  public setFormDataMethods(
    saveFormData: (formId: number) => void,
    clearFormData: (formId: number) => void,
    initFormData: (formId?: number) => void
  ) {
    this.__formDataMethods = {
      save: saveFormData,
      clear: clearFormData,
      init: initFormData
    };
  }

  /**
   * 打开表单
   */
  public openInquiryForm() {
    if (this.isSubtitlePreview) {
      return;
    }

    if (this.__svelte && this.__svelte.openLayer) {
      this.__svelte.openLayer(TriggerMethod.Unknown);
    }
  }

  /**
   * 关闭表单
   */
  public closeInquiryForm() {
    if (this.__svelte && this.__svelte.closeLayer) {
      this.__svelte.closeLayer();
    }
  }

  /**
   * 销毁插件
   */
  public remove() {
    this.__svelte?.$destroy();
  }
}
