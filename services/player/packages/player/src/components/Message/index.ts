import VodMessageBox from './MessageBox.svelte'
import VodMessage from './Message.svelte'

type VoidFunction = () => void

export interface MessageOptions {
  /** 单位秒， 默认3秒 */
  duration?: number
  /** 内容 */
  content: string
  className?: string
  onClose?: VoidFunction
}

function createMessage(rootElement: Element) {
  const messageMap = new Map<string, VodMessage>()
  let messageBoxRef: VodMessageBox

  function message(options: MessageOptions) {
    if (!messageBoxRef) {
      messageBoxRef = new VodMessageBox({
        target: rootElement as Element,
      })
    }

    const onClose = (key: string) => {
      options.onClose && options.onClose()
      if (messageMap.has(key)) {
        messageMap.get(key)?.$destroy()
        messageMap.delete(key)
      }

      if (!messageMap.size) {
        messageBoxRef.$destroy()
        messageBoxRef = null as unknown as VodMessageBox
      }
    }

    const key = `kplayer-msg-${Date.now()}` // 唯一key
    const target = rootElement!.querySelector('.kplayer-message')!
    const message = new VodMessage({
      target,
      props: {
        key,
        ...options,
        closeCb: onClose
      },
      intro: true
    })
    messageMap.set(key, message)

    return key
  }

  /**
 * @description: 销毁 message
 * @param {string} key 可选，不传则销毁所有
 * @return {void}
 */
  message.destory = (key?: string) => {
    if (key) {
      const messageInstance = messageMap.get(key)
      messageInstance?.close()
      return
    }

    messageMap.forEach(item => item.close())
  }

  return message
}

export { createMessage }