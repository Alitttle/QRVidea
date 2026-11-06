/** Map 版LRU算法 */
export class LRUCacheMap<Key = unknown, Value = unknown> {
  /** 容量 */
  private capacity: number;
  private cache: Map<Key, Value>;

  constructor(capacity: number) {
    this.cache = new Map();
    this.capacity = capacity;
  }

  /**
   * 获取指定缓存
   */  
  get(key: Key) {
    if (!this.cache.has(key)) return;

    const value = this.cache.get(key);
    if (typeof value === 'undefined') {
      return;
    }

    // 删除key，重新插入到末尾，表示最近使用
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  /**
   * 插入指定到缓存
   * @param key 键值
   * @param value 缓存数据
   */  
  put(key: Key, value: Value) {
    // 如果key已存在，首先删除旧的数据
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.capacity) {
      // 如果容量已满，删除最久未使用的数据项
      const oldestKey = this.cache.keys().next().value;
      if (typeof oldestKey !== 'undefined') {
        this.cache.delete(oldestKey);
      }
    }
    // 插入新的键值对，表示最近使用
    this.cache.set(key, value);
  }

  /**
   * 清理所有缓存
   */  
  clear() {
    this.cache.clear();
  }
}