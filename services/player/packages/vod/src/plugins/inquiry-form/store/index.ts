import { writable } from 'svelte/store';
import { InquiryFormTemplate, type InquiryFormField } from '../types';

export const createInquiryFormStore = () => {
  const formId = writable<number>();
  const isInquiry = writable(false);
  const title = writable('');

  const template = writable(InquiryFormTemplate.None);
  const avatarUrl = writable('');
  const introduction = writable('');
  const privacyText = writable('');

  const isClickShow = writable(false);
  const isCompleteShow = writable(false);
  const isPauseShow = writable(false);
  const isPopShow = writable(false);
  const popTime = writable(0);

  const clickText = writable('');
  const clickButtonColor = writable('');
  const clickButtonTextColor = writable('');

  const buttonText = writable('');
  const submitButtonColor = writable('');
  const submitButtonTextColor = writable('');

  const formFields = writable<InquiryFormField[]>([]);

  return {
    formId,
    isInquiry,
    title,

    template,
    avatarUrl,
    introduction,
    privacyText,

    isClickShow,
    isCompleteShow,
    isPauseShow,
    isPopShow,
    popTime,

    clickText,
    clickButtonColor,
    clickButtonTextColor,

    buttonText,
    submitButtonColor,
    submitButtonTextColor,

    formFields,
  };
};

export type InquiryFormStore = ReturnType<typeof createInquiryFormStore>;
