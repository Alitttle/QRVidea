# /secure/video/change_cata 流程梳理

## 1. 前端发起请求

- 用户在视频管理页面勾选视频，点击"移动分类"按钮，弹出分类选择对话框。
- 选择目标分类后，前端会将所选视频ID（moveVids）、目标分类ID（id）、当前分类ID（cataid）、搜索条件等参数拼接到URL，通过AJAX POST请求：

  ```js
  $.ajax({
      url: '/secure/video/change_cata?vids=' + moveVids + '&cataid=' + id + '&cataid1=' + cataid + '&keyword=' + encodeURIComponent(keyword) + '&status=' + status + '&searchType=' + searchType + '&containSubCata=' + $('#containSubCata').is(':checked') + '&startTime=' + startTime + '&endTime=' + endTime,
      type: 'POST',
      ...
  })
  ```
- 支持"全选"批量移动，vids=all 时后端会根据当前筛选条件批量查询所有视频。
- 成功后页面跳转到新分类，失败则弹窗提示。

## 2. Controller 处理逻辑

- 路由：`@RequestMapping(value = "/change_cata", method = RequestMethod.POST)`
- 主要参数：
  - cataid：目标分类ID
  - vids：逗号分隔的视频ID，或"all"
  - cataid1、keyword、status、searchType、containSubCata、startTime、endTime：用于"全选"时的筛选条件
- 处理流程：
  1. 校验目标分类ID、视频ID参数。
  2. 若vids=all，则根据当前用户和筛选条件批量查询所有视频ID。
  3. 若vids为具体ID，则直接解析。
  4. 校验视频ID列表非空。
  5. 获取当前登录用户ID。
  6. 调用`videoPoolService.changeCata(userid, videoPoolIds, cataid)`批量移动。
  7. 移动成功后，批量清理缓存。
  8. 返回操作结果。
- 异常处理：参数非法、权限不足、分类/视频不存在等，均返回错误信息，前端弹窗提示。

## 3. Service 层批量移动实现

- 方法：`VideoPoolServiceImpl.changeCata(String userid, List<String> videoPoolIds, long cataid)`
- 主要流程：
  1. 校验目标分类存在、归属、类型合法。
  2. 批量查询所有视频的当前分类信息。
  3. 分批（如每1000条）更新所有视频的`cataid`和`catatree`字段为目标分类。
  4. 统计本次移动涉及的视频数量和总大小。
  5. 调用`reduceCataStatsAfterDeletingVideos`，减少原分类链路上的视频数量和大小。
  6. 调用`cataManager.changeCataStats`，增加目标分类链路上的视频数量和大小。
  7. 返回true表示成功。
- 支持大批量操作，分批处理，保证性能和一致性。
- 异常：目标分类不存在、不是本用户、受保护分类等，抛出IllegalArgumentException。

```java
@Override
@Transactional(rollbackFor = Exception.class)
public boolean changeCata(String userid, List<String> videoPoolIds, long cataid) {
    String hostid = userid.substring(0, 1);
    
    // 查询目标分类信息
    Cata cata = cataManager.getCata(userid, cataid);
    if (null == cata) {
        throw new IllegalArgumentException("cataid=" + cataid + " not exist.");
    }
    
    if ((cataid > 1L) && (!userid.equals(cata.getUserid()))) {
        throw new IllegalArgumentException("cataid=" + cataid + " not found.");
    }
    
    if (cata.getCatatype() != null && CataType.isProtectedCata(cata.getCatatype())) {
        throw new IllegalArgumentException(ResponseCode.UPDATE_DISK_VIDEO_CATA_LIMIT.getMessage());
    }
    
    // 先查询所有视频的所属分类信息
    List<String> vpIds = videoPoolIds.stream().map(Tools::getVPoolIdFromVid).collect(Collectors.toList());
    List<List<String>> vpIdPartitions = Lists.partition(vpIds, changeCataBatchSize);
    long changeSize = 0;
    int changeCount = 0;
    for (List<String> vpIdPartition : vpIdPartitions) {
        
        VideoPoolExampleWithHostid videoPoolExample = new VideoPoolExampleWithHostid();
        videoPoolExample.setHostid(hostid);
        videoPoolExample.createCriteria().andUseridEqualTo(userid).andVideoPoolIdIn(vpIdPartition);
        List<VideoPool> videoPools = videoPoolManager.getVideoPools(videoPoolExample);
        if (null == videoPools || videoPools.isEmpty()) {
            LOG.info("videoPools is empty, userid={}.", userid);
            break;
        }

        // 修改所有视频的所属分类
        VideoPoolWithHostid videoPool = new VideoPoolWithHostid();
        videoPool.setHostid(hostid);
        videoPool.setCataid(cataid);
        videoPool.setCatatree(cata.getCatatree());
        videoPool.setLmodify(System.currentTimeMillis());
        
        int videosAffected = videoPoolManager.updateVideoPool(userid, videoPool, videoPoolExample);
        LOG.info("change video cata. userid={}, cataid={}, videosAffected={}", userid, cataid, videosAffected);
        
        changeCount += videoPools.size();
        changeSize += videoPools.stream().mapToLong(VideoPool::getSize).sum();
        
        // 减少原分类的视频数量
        reduceCataStatsAfterDeletingVideos(userid, videoPools, ChangeCataStatsFields.ALL);
    }
    
    // 增加目标分类及其父分类视频数量和大小
    BaseCataStats cataStatsDelta = new BaseCataStats(changeCount, changeSize);
    String toCatatree = cata.getCatatree();
    cataManager.changeCataStats(userid, toCatatree, cataStatsDelta);
    
    return true;
}
```

## 4. 统计与缓存

- 每次移动后，原分类及其父链路递减数量和大小，目标分类及其父链路递增。
- 移动成功后，批量清理相关视频的缓存或全量清理（如全选或大批量）。

## 5. 关键文件

- 前端：`video.js`（changeCataById、移动分类弹窗）
- Controller：`VideoSecureController.java`（/change_cata）
- Service：`VideoPoolServiceImpl.java`（changeCata方法）
- Manager：`CataManager.java`（统计调整） 