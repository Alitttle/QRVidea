import VideoSlideEmbed from './video-slide-embed.svelte';

/**
 * 判断父容器是否已存在嵌入节点
 */
function isInitSlide(elem: Element) {
  const children = elem.querySelector('.kwplayer-video-slide-embed');
  return !!children;
}

export function initVideoSlideEmbed() {
  const result = document.querySelectorAll('[data-kingsway-video-slide]');

  result.forEach((elem) => {
    if (isInitSlide(elem)) {
      return;
    }

    const classifyId = elem.getAttribute('data-kingsway-video-slide');
    const width = elem.getAttribute('data-width') || '100%';
    const height = elem.getAttribute('data-height') || '100%';

    if (!classifyId) {
      return;
    }

    new VideoSlideEmbed({
      target: elem,
      props: {
        classifyId,
        width,
        height,
      },
    });
  });
}
