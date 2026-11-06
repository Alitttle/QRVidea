-- 获取分布式锁的Lua脚本
-- KEYS[1]: lock key
-- ARGV[1]: lock value
-- ARGV[2]: ttl in milliseconds

local lock_key = KEYS[1]
local lock_value = ARGV[1]
local ttl = tonumber(ARGV[2])

-- 尝试设置锁，如果key不存在则设置
local result = redis.call('SET', lock_key, lock_value, 'PX', ttl, 'NX')

if result == 'OK' then
    return 1
else
    return 0
end
