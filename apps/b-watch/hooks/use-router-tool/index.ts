export const useRouterTool = () => {
  const route = useRoute();

  const langParams = computed(() => {
    return (route.params.lang || route.query.lang) as string | undefined;
  });

  return {
    langParams,
  };
};
