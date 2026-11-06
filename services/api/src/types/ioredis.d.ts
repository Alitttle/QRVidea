import { Redis } from 'ioredis';

declare module 'ioredis' {
  interface Redis {
    /**
     * Custom Lua script helper: increments a key with expiry
     * @param key the Redis key to increment
     * @param expirySeconds time to live for the key in seconds
     */
    incrementWithExpiry(key: string, expirySeconds: number): Promise<number>;
    /**
     * Custom Lua script helper: HINCRBY with expiry on the hash key
     * @param key the Redis hash key
     * @param field the hash field to increment
     * @param expirySeconds time to live for the hash key in seconds (applied when key is first created)
     */
    hincrbyWithExpiry(
      key: string,
      field: string,
      expirySeconds: number,
    ): Promise<number>;
    // 在这里添加其他 Lua 脚本命令的类型定义
  }
}
