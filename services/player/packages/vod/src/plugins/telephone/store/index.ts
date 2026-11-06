import { writable } from "svelte/store";

export const defaultPhoneAreaCode = '86';

export const createTelephoneStore = () => {
  const isOpenPhone = writable(false);
  const phone = writable('');
  const phoneAreaCode = writable(defaultPhoneAreaCode);
  const buttonColor = writable('');

  return {
    isOpenPhone,
    phone,
    phoneAreaCode,
    buttonColor,
  };
};
