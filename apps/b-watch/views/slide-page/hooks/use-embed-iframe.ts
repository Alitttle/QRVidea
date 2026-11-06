import { emitter, EmitterEvents } from "~/hooks/use-event-emitter";

type PostMessageEvents =
  | 'play-video'
  | 'pause-video'
  | 'page-inited'
  | 'keydown-escape';

export const useEmbedIframe = () => {
  const route = useRoute();

  const iframeId = computed(() => route.query.iframeId as string | undefined);

  function postMessageToParent(event: PostMessageEvents) {
    parent.postMessage({
      event,
      iframeId: iframeId.value,
    }, '*');
  }

  function initPostmessage() {
    window.addEventListener('message', (event) => {
      const data = event.data as { event: PostMessageEvents; iframeId: string };

      if (data.iframeId !== iframeId.value) {
        return;
      }

      switch (data.event) {
        case 'play-video':
          emitter.emit(EmitterEvents.SlidePlayCurrentVideo);
          break;
        case 'pause-video':
          emitter.emit(EmitterEvents.SlidePauseVideo);
          break;
      }
    });

    if (iframeId.value) {
      postMessageToParent('page-inited');

      // 监听 esc 键
      const onKeydownEvent = (event: KeyboardEvent) => {
        if (event.code === 'Escape' && !document.fullscreenElement) {
          postMessageToParent('keydown-escape');
        }
      };
      document.addEventListener('keydown', onKeydownEvent);
    }
  }

  onMounted(() => {
    initPostmessage();
  });
};
