-- KEYS[1]: 哈希键
-- ARGV[1]: 要递增的字段名
-- ARGV[2]: 过期时间（秒）
local exists = redis.call('EXISTS', KEYS[1])
local count = redis.call('HINCRBY', KEYS[1], ARGV[1], 1)
if exists == 0 then
    -- 如果键不存在（刚被 HINCRBY 创建），设置过期时间
    redis.call('EXPIRE', KEYS[1], ARGV[2])
end
return count
