-- 原子性获取并增加rank值的Lua脚本
-- KEYS[1]: lock key
-- ARGV[1]: lock value
-- ARGV[2]: ttl in milliseconds
-- ARGV[3]: album_id

local lock_key = KEYS[1]
local lock_value = ARGV[1]
local ttl = tonumber(ARGV[2])
local album_id = ARGV[3]

-- 尝试获取锁
local lock_result = redis.call('SET', lock_key, lock_value, 'PX', ttl, 'NX')

if lock_result ~= 'OK' then
    -- 获取锁失败，返回错误
    return {0, '操作繁忙，请稍后重试'}
end

-- 获取当前最大rank值
local max_rank_key = 'album_group_max_rank:' .. album_id
local current_max_rank = redis.call('GET', max_rank_key)

if current_max_rank == false then
    current_max_rank = 0
else
    current_max_rank = tonumber(current_max_rank)
end

-- 计算新的rank值
local new_rank = current_max_rank + 1

-- 更新最大rank值
redis.call('SET', max_rank_key, new_rank, 'PX', ttl)

-- 返回新的rank值和锁值
return {1, new_rank, lock_value}
