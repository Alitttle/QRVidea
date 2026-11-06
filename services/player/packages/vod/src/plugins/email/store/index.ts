import { writable } from "svelte/store";

export const createEmailStore = () => {
  const isOpenEmail = writable(false);
  const email = writable('');
  const buttonColor = writable('');

  return {
    isOpenEmail,
    email,
    buttonColor,
  };
};
