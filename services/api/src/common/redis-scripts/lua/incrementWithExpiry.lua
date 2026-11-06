-- KEYS[1]: 要递增的键
-- ARGV[1]: 过期时间（秒）
local exists = redis.call('EXISTS', KEYS[1])
if exists == 0 then
    -- 如果键不存在，设置初始值为1并设置过期时间
    redis.call('SET', KEYS[1], 1, 'EX', ARGV[1])
    return 1
else
    -- 如果键存在，递增并返回新值
    return redis.call('INCR', KEYS[1])
end 