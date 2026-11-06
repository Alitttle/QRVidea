import { useClipboard } from "@vueuse/core";
import { useI18n } from "vue-i18n";
import { toast } from "~/components/common/toast";

export const useCopy = () => {
  const { isSupported, copy: copyToClipboard } = useClipboard({ legacy: true });
  const { t } = useI18n();

  /**
   * 复制文本内容
   * @param content 文本内容
   */
  function copyText(content: string) {
    if (!isSupported.value) {
      toast.error(t('common.unsupported'));
      return;
    }
    copyToClipboard(content);
    toast.success(t('common.copySuccess'));
  }

  return {
    copyText,
  };
};
