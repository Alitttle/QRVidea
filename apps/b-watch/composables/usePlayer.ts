import { ref, onMounted, onUnmounted } from 'vue'
import type { PolyvPlayer, PolyvPlayerOptions } from '~/types/polyv'

export const usePlayer = (options: Partial<PolyvPlayerOptions> = {}) => {
  const player = ref<PolyvPlayer | null>(null)
  const isReady = ref(false)
  const isPlaying = ref(false)

  const initPlayer = (vid: string) => {
    if (!import.meta.client || !window.polyvPlayer) {
      console.warn('Polyv player not loaded')
      return
    }

    const defaultOptions: PolyvPlayerOptions = {
      wrap: '#player',
      width: '100%',
      height: '100%',
      vid,
      autoplay: false,
      ...options
    }

    try {
      player.value = window.polyvPlayer(defaultOptions)
      isReady.value = true

      // 监听播放状态
      if (player.value) {
        player.value.on('play', () => {
          isPlaying.value = true
        })
        player.value.on('pause', () => {
          isPlaying.value = false
        })
      }
    } catch (error) {
      console.error('Failed to initialize player:', error)
    }
  }

  const play = () => {
    if (player.value) {
      player.value.play()
    }
  }

  const pause = () => {
    if (player.value) {
      player.value.pause()
    }
  }

  const destroy = () => {
    if (player.value && player.value.destroy) {
      player.value.destroy()
      player.value = null
      isReady.value = false
      isPlaying.value = false
    }
  }

  const requestFullscreen = () => {
    if (player.value && player.value.requestFullscreen) {
      player.value.requestFullscreen()
    }
  }

  const requestPIP = () => {
    if (player.value && player.value.requestPictureInPicture) {
      player.value.requestPictureInPicture()
    }
  }

  return {
    player,
    isReady,
    isPlaying,
    initPlayer,
    play,
    pause,
    destroy,
    requestFullscreen,
    requestPIP
  }
}

