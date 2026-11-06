export const useErrorStore = defineStore('error', () => {
  const errorCode = ref<number>();

  const errorMessage = ref('');

  function setError(code: number | undefined, message: string = '') {
    errorCode.value = code;
    errorMessage.value = message;
  }

  return {
    errorCode,
    errorMessage,
    setError,
  };
});
