-- 释放分布式锁的Lua脚本
-- KEYS[1]: lock key
-- ARGV[1]: lock value

local lock_key = KEYS[1]
local lock_value = ARGV[1]

-- 检查锁的值是否匹配，如果匹配则删除锁
if redis.call('GET', lock_key) == lock_value then
    return redis.call('DEL', lock_key)
else
    return 0
end
