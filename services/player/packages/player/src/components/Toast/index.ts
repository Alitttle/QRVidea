import VodToastBox from './ToastBox.svelte'
import VodToast from './Toast.svelte'

type VoidFunction = () => void

export interface ToastOptions {
  /** 单位秒， 默认3秒 */
  duration?: number
  /** 内容 */
  content: string
  className?: string
  onClose?: VoidFunction
}

function createToast(rootElement: Element) {
  const toastMap = new Map<string, VodToast>()
  let toastBoxRef: VodToastBox

  function toast(options: ToastOptions) {
    if (!toastBoxRef) {
      toastBoxRef = new VodToastBox({
        target: rootElement as Element,
      })
    }

    const onClose = (key: string) => {
      options.onClose && options.onClose()
      if (toastMap.has(key)) {
        toastMap.get(key)?.$destroy()
        toastMap.delete(key)
      }

      if (!toastMap.size) {
        toastBoxRef.$destroy()
        toastBoxRef = null as unknown as VodToastBox
      }
    }

    const key = `kplayer-msg-${Date.now()}` // 唯一key
    // const target = document.createElement('div')
    // target.classList.add('kplayer-toast-notice-wrap')

    const target = rootElement!.querySelector('.kplayer-toast')!
    const toastComponent = new VodToast({
      target,
      props: {
        key,
        ...options,
        closeCb: onClose
      },
      intro: true
    })
    toastMap.set(key, toastComponent)

    return key
  }

  /**
 * @description: 销毁 message
 * @param {string} key 可选，不传则销毁所有
 * @return {void}
 */
  toast.destory = (key?: string) => {
    if (key) {
      const toastInstance = toastMap.get(key)
      toastInstance?.close()
      return
    }

    toastMap.forEach(item => item.close())
  }

  return toast
}

export { createToast }