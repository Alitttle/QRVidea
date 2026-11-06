/*
 * @Date: 2024-03-17 22:15:11
 * @Description: 格式化
 */
import isNaN from 'lodash-es/isNaN'
import isNumber from 'lodash-es/isNumber'

/**
 * @description: 格式化秒数，返回 mm:ss，若h不为0情况下，返回 hh:mm:ss
 * @param {number} seconds 秒数
 * @return {string}
 */
export function formatTime(seconds: number) {
  const hour = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0')
  const s = Math.floor(seconds % 60).toString().padStart(2, '0')
  const h = hour ? `${hour.toString().padStart(2, '0')}:` : ''

  return `${h}${m}:${s}`
}


/**
 * @description: 格式化尺寸，默认填充 px
 * @param {string} value
 * @return {string}
 */
export function formatSize(value: string | number) {  
  if (isNumber(value) || !isNaN(Number(value))) {
    return `${value}px`
  }

  return value
}