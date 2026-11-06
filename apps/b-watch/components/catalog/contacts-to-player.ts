import {
  catalogInquiryFormToPlayer,
  catalogShareToPlayer,
  catalogWhatsappToPlayer,
  contactsToPlayerPlugins,
  type ContactSettings,
} from "@kingsway/video-catalog";

export { contactsToPlayerPlugins };

type VideoFormField = {
  fieldId?: number;
  fieldName?: string;
  fieldType?: string;
  isOpen?: boolean;
  isRequire?: boolean;
  isUpdatable?: boolean;
  options?: string[];
};

type VideoInquiryForm = {
  formId?: number;
  formFields?: VideoFormField[];
};

const COMBINED_NAME = "First Name and Last Name";

function normName(name?: string) {
  return String(name || "")
    .trim()
    .toLowerCase();
}

function isSplitName(name?: string) {
  const n = normName(name);
  return n === "first name" || n === "last name";
}

function isCombinedName(name?: string) {
  return normName(name) === "first name and last name";
}

function matchVideoFormField(
  overlayName: string,
  videoFields: VideoFormField[],
) {
  const name = normName(overlayName);
  const exact = videoFields.find((field) => normName(field.fieldName) === name);
  if (exact) return exact;
  if (isSplitName(overlayName)) {
    return videoFields.find((field) => isCombinedName(field.fieldName));
  }
  return undefined;
}

type OverlayFormField = ReturnType<
  typeof catalogInquiryFormToPlayer
>["formFields"][number];

function collapseSplitNameOntoVideo(
  overlayFields: OverlayFormField[],
  videoFields: VideoFormField[],
) {
  const combined = videoFields.find((field) => isCombinedName(field.fieldName));
  const splitFields = overlayFields.filter((field) =>
    isSplitName(field.fieldName),
  );
  if (!combined || !splitFields.length) return overlayFields;

  const insertAt = overlayFields.findIndex((field) =>
    isSplitName(field.fieldName),
  );
  const merged: OverlayFormField = {
    fieldId: combined.fieldId ?? splitFields[0].fieldId,
    fieldName: COMBINED_NAME,
    fieldType: "text",
    isOpen: true,
    isRequire: splitFields.some((field) => field.isRequire),
    isUpdatable: combined.isUpdatable ?? true,
    isDeletable: false,
    options: combined.options,
    order: Math.min(...splitFields.map((field) => field.order ?? 0)),
  };
  const next = overlayFields.filter((field) => !isSplitName(field.fieldName));
  next.splice(insertAt < 0 ? 0 : insertAt, 0, merged);
  return next;
}

/**
 * 客户联系覆盖视频询盘：字段/开关/样式用客户联系；
 * formId 和能对上的 fieldId 仍用这条视频的，交给 kingsway-player 自己提交。
 */
export function overlayInquiryOnVideoForm(
  overlay: ReturnType<typeof catalogInquiryFormToPlayer>,
  videoForm?: VideoInquiryForm | null,
) {
  const videoFields = Array.isArray(videoForm?.formFields)
    ? videoForm.formFields
    : [];
  const sourceFields = collapseSplitNameOntoVideo(
    overlay.formFields,
    videoFields,
  );
  const seenFieldIds = new Set<number>();
  const formFields = sourceFields.flatMap((field) => {
    const matched = matchVideoFormField(field.fieldName, videoFields);
    const next = {
      ...field,
      fieldId: matched?.fieldId ?? field.fieldId,
      fieldType: matched?.fieldType
        ? (matched.fieldType as typeof field.fieldType)
        : field.fieldType,
      options: matched?.options || field.options,
    };
    if (seenFieldIds.has(next.fieldId)) return [];
    seenFieldIds.add(next.fieldId);
    return [next];
  });
  return {
    ...overlay,
    ...(videoForm?.formId ? { formId: videoForm.formId } : {}),
    formFields,
  };
}

export function videoFormFromDetail(detail: unknown) {
  const forms = (
    detail as { player?: { forms?: VideoInquiryForm[] } } | null | undefined
  )?.player?.forms;
  return Array.isArray(forms) ? forms[0] : undefined;
}

/** 画册客户联系覆盖到 VodPlayer 的询盘 / WhatsApp / 分享，对齐刷屏内嵌播放器。 */
export function catalogContactsOverlayOptions(
  contacts?: ContactSettings | null,
  videoForm?: VideoInquiryForm | null,
) {
  if (!contacts) {
    return {} as {
      inquiryForm?: ReturnType<typeof overlayInquiryOnVideoForm>;
      whatsapp?: ReturnType<typeof catalogWhatsappToPlayer>;
      socialShare?: ReturnType<typeof catalogShareToPlayer>;
    };
  }
  const plugins = contactsToPlayerPlugins(contacts);
  return {
    whatsapp: plugins.whatsapp,
    socialShare: plugins.socialShare,
    ...(contacts.inquiryForm?.enabled
      ? {
          inquiryForm: overlayInquiryOnVideoForm(
            plugins.inquiryForm,
            videoForm,
          ),
        }
      : {}),
  };
}
