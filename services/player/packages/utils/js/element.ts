import isNil from 'lodash-es/isNil'
import isString from 'lodash-es/isString'

/**
 * @description: 返回指定node
 * @param {string | Element} domNode 选择器或element
 * @return {Element | null} 返回找到的元素，如果字符串选择器找不到元素则返回 null
 */
export function getNode(domNode: string | Element): Element | null {
	if (isNil(domNode)) {
		throw new Error('domNode is required')
	}

	// 如果是字符串，使用 querySelector 查询
	if (isString(domNode)) {
		return document.querySelector(domNode)
	}

	// 如果已经是 Element，进行验证
	if (domNode && typeof domNode === 'object') {
		// 方法1: 检查 nodeType 属性（最可靠，兼容 iframe）
		// ELEMENT_NODE = 1，这是常量，不依赖构造函数，在 iframe 中也可靠
		if (typeof domNode.nodeType === 'number' && domNode.nodeType === 1) {
			return domNode as Element
		}

		// 方法2: 检查 ownerDocument（兼容 iframe）
		// 元素节点应该有 ownerDocument，且应该是 Document 类型
		try {
			if (
				'ownerDocument' in domNode &&
				domNode.ownerDocument &&
				typeof domNode.ownerDocument === 'object' &&
				'nodeType' in domNode.ownerDocument &&
				domNode.ownerDocument.nodeType === 9 // DOCUMENT_NODE = 9
			) {
				// 同时检查是否有 Element 的典型属性和方法
				if ('tagName' in domNode || 'getAttribute' in domNode || 'setAttribute' in domNode) {
					return domNode as Element
				}
			}
		} catch (e) {
			// 忽略错误，继续其他检查
		}

		// 方法3: 检查是否有 Element 的典型属性和方法（作为兜底）
		// 注意：这个方法可能误判，所以放在最后
		if (
			'tagName' in domNode &&
			typeof domNode.tagName === 'string' &&
			'getAttribute' in domNode &&
			typeof domNode.getAttribute === 'function' &&
			'setAttribute' in domNode &&
			typeof domNode.setAttribute === 'function'
		) {
			return domNode as Element
		}
	}

	console.error(`【getNode】domNode is not a valid element. ${domNode}`)

	// 如果所有检查都失败，返回 null（而不是抛出错误）
	// 这样调用者可以统一处理 null 的情况
	return null
}
