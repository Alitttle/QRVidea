/**
 * 内容分类预设插件
 * 处理分类组件的 GrapesJS 类型定义和运行时脚本
 */

import { openCategoryDetailPage } from './category-grid-detail';
import { buildLoadColumnVodPlayerSource } from './column-vod-player.ts';
import {
  renderLevel3SidebarMainForLevel2,
  renderLevel1TabsContentForCategory,
  renderCategoryVideoListTabPanelInEditor,
  setupCpVideoListTabsInfiniteScrollInEditor,
  syncCpVideoListTabsPanelDisplay
} from './category-card-templates';
import { resolveWatchDomain } from '@/utils/vod-private-runtime';

export const POLYV_CATEGORY_ROOT_CLASS = 'cp-category-root';
export const POLYV_CATEGORY_CONTENT_CLASS = 'cp-category-content';

/** 构建分类组件发布页 `<script>` 时的注入项 */
export interface BuildCategoryRuntimeScriptOptions {
  /** 视频预设 HTML（如 PRESET_GROUPS.video[0].html） */
  videoPresetHtml?: string;
  /** 专栏预设 HTML（如 PRESET_GROUPS.column[0].html） */
  columnPresetHtml?: string;
  /** 视频卡片降级函数源码（buildVideoCardRuntimeFallback） */
  videoFallbackCode?: string;
  /** 专栏卡片降级函数源码（buildColumnCardRuntimeFallback） */
  columnFallbackCode?: string;
  /** API 主机（import.meta.env.API_HOST） */
  apiHost?: string;
  /** 播放页域名（完整 URL，含协议） */
  playerWatchDomain?: string;
  /** 观看页域名（完整 URL） */
  watchDomain?: string;
  /** 与 GET /user/get-user 的 userId 一致，公开分类树 / items/detailed 必填 */
  polyvUserId?: string;
}

/**
 * 生成分类组件运行时脚本（发布页执行，动态拉取分类与内容）
 * @param options 注入模板、降级代码、域名与 polyvUserId 等
 */
export const buildCategoryRuntimeScript = (
  options: BuildCategoryRuntimeScriptOptions = {}
): string => {
  const {
    videoPresetHtml,
    columnPresetHtml,
    videoFallbackCode,
    columnFallbackCode,
    apiHost,
    playerWatchDomain,
    watchDomain,
    polyvUserId
  } = options;
  return `<script>
(function () {
  'use strict';
  ${buildLoadColumnVodPlayerSource()}

  // 预设 HTML 模板（由构建时注入）
  var VIDEO_PRESET_HTML = ${videoPresetHtml ? JSON.stringify(videoPresetHtml) : 'null'};
  var COLUMN_PRESET_HTML = ${columnPresetHtml ? JSON.stringify(columnPresetHtml) : 'null'};

  // CSS 类名常量（由构建时注入）
  var POLYV_CATEGORY_ROOT_CLASS = '${POLYV_CATEGORY_ROOT_CLASS}';
  var POLYV_CATEGORY_CONTENT_CLASS = '${POLYV_CATEGORY_CONTENT_CLASS}';

  // 降级方案函数（由构建时注入）
  ${videoFallbackCode || ''}
  ${columnFallbackCode || ''}

  // API 基础地址（由构建时注入）
  var API_HOST = (${JSON.stringify(apiHost || '')} || window.__CP_API_HOST__ || '');

  // 域名配置（由构建时注入，用于详情页跳转）
  var PLAYER_WATCH_DOMAIN = ${JSON.stringify(playerWatchDomain || 'https://develop-3-my.polyv.net')};
  var WATCH_DOMAIN = ${JSON.stringify(watchDomain || 'https://test-watch.cuplayer.com')};

  // 与 GET /user/get-user 的 userId 一致（发布 HTML 时注入）
  var POLYV_USER_ID = ${JSON.stringify(polyvUserId || '')};

  /**
   * 初始化视频播放器
   * 在发布页面中，需要手动触发视频初始化（因为 video.ts 的 script 只在编辑器中执行）
   */
  function initVideoPlayer(el) {
    var vid = el.getAttribute('data-vid');
    var resolution = el.getAttribute('data-resolution') || '1920x1080';
    if (!vid) return;

    // 如果 vid 中没有下划线，将首字符加到末尾
    if (vid.indexOf('_') === -1) {
      vid = vid + '_' + vid[0];
    }

    el.innerHTML = '';
    var parent = document.createElement('div');
    parent.style.width = '100%';
    parent.style.height = '0';
    parent.style.position = 'relative';
    var parts = resolution.split(',')[0].split('x');
    var w = parts[0] || '1920';
    var h = parts[1] || '1080';
    parent.style.paddingTop = ((Number(h) / Number(w)) * 100).toFixed(2) + '%';
    el.appendChild(parent);

    var cid = 'player-' + Math.random().toString(36).substr(2, 9);
    var pc = document.createElement('div');
    pc.style.cssText = 'width:100%;height:100%;position:absolute;top:0;left:0;right:0;bottom:0;';
    pc.id = cid;
    parent.appendChild(pc);

    function loadPlayer() {
      if (window.polyvVideoPlayer) {
        window.polyvVideoPlayer({ wrap: '#' + cid, width: '100%', height: '100%', vid: vid, autoplay: false });
      } else {
        var s = document.createElement('script');
        s.src = 'https://player.polyv.net/resp/vod-player-mobile/latest/player.js';
        s.onload = loadPlayer;
        document.head.appendChild(s);
      }
    }
    loadPlayer();
  }

  /**
   * 初始化专栏组件
   * 在发布页面中，需要手动触发专栏初始化
   */
  function initColumnComponent(root) {
    var videos = [];
    try {
      var raw = root.getAttribute('data-videos') || '[]';
      var v = JSON.parse(raw);
      videos = Array.isArray(v) ? v : [];
    } catch (e) { }

    var idx = parseInt(root.getAttribute('data-current-index') || '0', 10) || 0;
    var total = parseInt(root.getAttribute('data-total') || '0', 10) || videos.length;

    if (!videos.length || idx < 0 || idx >= videos.length) return;

    var v = videos[idx];
    var res = v.resolution || '1920x1080';

    // 更新视频
    var videoEl = root.querySelector('.polyv-column-video');
    if (videoEl && v.vid) {
      videoEl.setAttribute('data-vid', v.vid);
      videoEl.setAttribute('data-resolution', res);
      loadColumnVodPlayer(videoEl, v.vid, res);
    }

    // 更新文案
    var titleEl = root.querySelector('.polyv-column-video-title');
    if (titleEl) titleEl.textContent = (v.title || '').trim() || '暂无标题';
    var descEl = root.querySelector('.polyv-column-video-desc');
    if (descEl) descEl.textContent = (v.desc || '').trim() || '暂无简介';
    var indexEl = root.querySelector('.polyv-column-index');
    if (indexEl) indexEl.textContent = String(idx + 1);
    root.querySelectorAll('.polyv-column-total').forEach(function (el) {
      el.textContent = String(total);
    });

    // 更新按钮状态
    var preEl = root.querySelector('.polyv-column-pre');
    if (preEl) preEl.style.opacity = idx <= 0 ? '0.45' : '1';
    var nextEl = root.querySelector('.polyv-column-next');
    if (nextEl) {
      var isLast = idx >= total - 1;
      nextEl.style.opacity = isLast ? '0.45' : '1';
    }
  }

  /**
   * 获取分类树数据
   */
  function fetchCategoryTree(parentId, callback) {
    var q = 'polyvUserId=' + encodeURIComponent(String(POLYV_USER_ID || ''));
    if (parentId != null && parentId !== '') {
      q += '&parentId=' + encodeURIComponent(String(parentId));
    }
    var url = API_HOST + '/user-video-category/tree?' + q;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            var res = JSON.parse(xhr.responseText);
            var data = res.data || res;
            callback(null, Array.isArray(data) ? data : []);
          } catch (e) {
            callback(e, []);
          }
        } else {
          callback(new Error('Request failed'), []);
        }
      }
    };
    xhr.send();
  }

  /**
   * 获取分类下的内容（视频和专栏）- 基础列表
   */
  function fetchCategoryItems(categoryId, callback) {
    var url =
      API_HOST +
      '/user-video-category/' +
      categoryId +
      '/items?page=1&pageSize=500';
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            var res = JSON.parse(xhr.responseText);
            var data = res.data || res;
            if (Array.isArray(data)) {
              callback(null, data);
            } else if (data && Array.isArray(data.list)) {
              callback(null, data.list);
            } else {
              callback(null, []);
            }
          } catch (e) {
            callback(e, []);
          }
        } else {
          callback(new Error('Request failed'), []);
        }
      }
    };
    xhr.send();
  }

  /**
   * 获取分类下的内容（视频和专栏）- 详细分页列表
   */
  function fetchCategoryItemsDetailed(categoryId, page, pageSize, callback) {
    var p = page || 1;
    var ps = pageSize || 10;
    var url = API_HOST + '/user-video-category/' + categoryId + '/items/detailed?polyvUserId=' +
      encodeURIComponent(String(POLYV_USER_ID || '')) + '&page=' + p + '&pageSize=' + ps;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            var res = JSON.parse(xhr.responseText);
            var data = res.data || res;
            callback(null, data);
          } catch (e) {
            callback(e, { list: [], total: 0 });
          }
        } else {
          callback(new Error('Request failed'), { list: [], total: 0 });
        }
      }
    };
    xhr.send();
  }

  /**
   * 格式化时长
   */
  function formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '00:00';
    var mins = Math.floor(seconds / 60);
    var secs = Math.floor(seconds % 60);
    return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  /** 接口 itemType 容错（空格、大小写） */
  function normItemType(t) {
    return String(t == null ? '' : t).trim().toLowerCase();
  }

  /**
   * 格式化日期
   */
  function formatDate(dateStr) {
    if (!dateStr) return '';
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /**
   * 生成渐变色
   */
  function getGradient(index) {
    var gradients = [
      'linear-gradient(135deg, #5B6EF5, #8B5CF6)',
      'linear-gradient(135deg, #EC4899, #F472B6)',
      'linear-gradient(135deg, #0EA5E9, #38BDF8)',
      'linear-gradient(135deg, #F97316, #FB923C)',
      'linear-gradient(135deg, #1DD1A1, #76E8C6)',
      'linear-gradient(135deg, #FF6B6B, #FF9E9E)'
    ];
    return gradients[index % gradients.length];
  }

  /**
   * 渲染 Tab 样式分类
   */
  function renderCategoryTabs(root, categories) {
    var tabsContainer = root.querySelector('.cp-category-tabs');
    var contentContainer = root.querySelector('.cp-category-content');
    if (!tabsContainer || !contentContainer) return;

    tabsContainer.innerHTML = categories.map(function (cat, idx) {
      var isActive = idx === 0;
      return '<span class="cp-category-tab ' + (isActive ? 'active' : '') + '" data-category-id="' + cat.categoryId + '" style="padding: 8px 16px; background: ' + (isActive ? 'var(--cp-theme-primary)' : 'color-mix(in srgb, var(--cp-theme-primary) 10%, white)') + '; color: ' + (isActive ? '#fff' : 'var(--cp-theme-text-strong)') + '; border-radius: 20px; font-size: 14px; cursor: pointer; white-space: nowrap;">' + cat.categoryName + '</span>';
    }).join('');

    // 加载第一个分类的内容
    if (categories.length > 0) {
      loadCategoryContent(contentContainer, categories[0].categoryId);
    }

    // 绑定点击事件
    tabsContainer.addEventListener('click', function (e) {
      var tab = e.target.closest('.cp-category-tab');
      if (!tab) return;

      // 更新激活状态
      tabsContainer.querySelectorAll('.cp-category-tab').forEach(function (t) {
        t.classList.remove('active');
        t.style.background = 'color-mix(in srgb, var(--cp-theme-primary) 10%, white)';
        t.style.color = 'var(--cp-theme-text-strong)';
      });
      tab.classList.add('active');
      tab.style.background = 'var(--cp-theme-primary)';
      tab.style.color = '#fff';

      // 加载内容
      var categoryId = tab.getAttribute('data-category-id');
      loadCategoryContent(contentContainer, categoryId);
    });
  }

  /**
   * 渲染网格样式分类
   */
  function renderCategoryGrid(root, categories) {
    var grid = root.querySelector('.cp-category-grid');
    if (!grid) return;

    // 使用与预览一致的浅色主题色背景
    grid.innerHTML = categories.map(function (cat) {
      return '<div class="cp-category-card" data-category-id="' + cat.categoryId + '" data-category-name="' + cat.categoryName + '" style="padding: 16px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 15%, white), color-mix(in srgb, var(--cp-theme-primary) 5%, white)); border-radius: 12px; cursor: pointer; border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 20%, white); transition: transform 0.2s; box-shadow: 0 1px 3px rgba(0,0,0,0.05);" onmouseover="this.style.transform=\\'translateY(-2px)\\';this.style.boxShadow=\\'0 4px 12px rgba(0,0,0,0.1)\\'" onmouseout="this.style.transform=\\'translateY(0)\\';this.style.boxShadow=\\'0 1px 3px rgba(0,0,0,0.05)\\'">' +
        '<div style="font-size: 16px; font-weight: 600; color: var(--cp-theme-text-strong, #111827); margin-bottom: 4px;">' + cat.categoryName + '</div>' +
        '<div style="font-size: 12px; color: var(--cp-theme-text-muted, #6b7280);">' + (cat.hasChildren ? '点击进入查看内容 →' : '点击查看内容 →') + '</div>' +
        '</div>';
    }).join('');

    // 绑定点击事件 - 打开全屏详情页面
    grid.addEventListener('click', function (e) {
      // 如果点击的是图标图片，不跳转（让用户可以查看/保存图片）
      if (e.target.closest('.cp-category-icon')) {
        return;
      }
      var card = e.target.closest('.cp-category-card');
      if (!card) return;
      var categoryId = card.getAttribute('data-category-id');
      var categoryName = card.getAttribute('data-category-name');
      if (categoryId && categoryName) {
        openCategoryDetailPage(root, parseInt(categoryId), categoryName);
      }
    });
  }

  /**
   * 列表封面图追加 OSS 缩略参数（与编辑器一致）
   */
  function categoryListCoverSrc(raw) {
    var u = raw == null ? '' : String(raw).trim();
    if (!u || u.indexOf('data:') === 0) {
      return u;
    }
    if (!/^https?:\\/\\//i.test(u)) {
      return u;
    }
    try {
      var parsed = new URL(u);
      if (parsed.searchParams.has('x-oss-process')) {
        return u;
      }
      parsed.searchParams.set('x-oss-process', 'image/resize,w_48');
      return parsed.toString();
    } catch (e) {
      var q = 'x-oss-process=' + encodeURIComponent('image/resize,w_48');
      return u.indexOf('?') >= 0 ? u + '&' + q : u + '?' + q;
    }
  }

  /**
   * 渲染列表样式分类
   */
  function renderCategoryList(root, categories) {
    var list = root.querySelector('.cp-category-list');
    if (!list) return;

    var placeholderIcon = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2748%27 height=%2748%27 viewBox=%270 0 48 48%27%3E%3Crect width=%2748%27 height=%2748%27 rx=%2712%27 fill=%27url(%23grad)%27/%3E%3Cdefs%3E%3ClinearGradient id=%27grad%27 x1=%270%25%27 y1=%270%25%27 x2=%27100%25%27 y2=%27100%25%27%3E%3Cstop offset=%270%25%27 style=%27stop-color:%23667eea%27/%3E%3Cstop offset=%27100%25%27 style=%27stop-color:%23764ba2%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Csvg x=%2712%27 y=%2712%27 width=%2724%27 height=%2724%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27white%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M4 19.5A2.5 2.5 0 0 1 6.5 17H20%27/%3E%3Cpath d=%27M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z%27/%3E%3C/svg%3E%3C/svg%3E';
    list.innerHTML = categories.map(function (cat) {
      var coverRaw = cat.coverImageUrl != null ? String(cat.coverImageUrl).trim() : '';
      var iconSrc = coverRaw ? escapeAttr(categoryListCoverSrc(coverRaw)) : placeholderIcon;
      var descRaw = cat.description != null ? String(cat.description).trim() : '';
      var subLine = descRaw
        ? escapeHtmlForText(descRaw)
        : (cat.hasChildren ? '点击进入查看内容 →' : '点击查看内容 →');
      return '<div class="cp-category-list-item" data-category-id="' + cat.categoryId + '" data-category-name="' + escapeAttr(cat.categoryName) + '" style="display: flex; align-items: center; padding: 16px; margin-bottom: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 5%, white); border-radius: 12px; cursor: pointer; border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 10%, white);">' +
        '<img class="cp-category-icon" src="' + iconSrc + '" alt="' + escapeAttr(cat.categoryName) + '" style="width: 48px; height: auto; border-radius: 12px; object-fit: cover; margin-right: 12px; flex-shrink: 0; display: block;">' +
        '<div style="flex: 1; min-width: 0;">' +
        '<div style="font-size: 16px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">' + escapeHtmlForText(cat.categoryName) + '</div>' +
        '<div style="font-size: 13px; color: var(--cp-theme-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">' + subLine + '</div>' +
        '</div>' +
        '<div style="color: var(--cp-theme-text-muted); font-size: 18px; flex-shrink: 0;">›</div>' +
        '</div>';
    }).join('');

    // 绑定点击事件 - 打开全屏详情页面
    list.addEventListener('click', function (e) {
      // 如果点击的是图标图片，不跳转（让用户可以查看/保存图片）
      if (e.target.closest('.cp-category-icon')) {
        return;
      }
      var item = e.target.closest('.cp-category-list-item');
      if (!item) return;
      var categoryId = item.getAttribute('data-category-id');
      var categoryName = item.getAttribute('data-category-name');
      if (categoryId && categoryName) {
        openCategoryDetailPage(root, parseInt(categoryId), categoryName);
      }
    });
  }

  /**
   * 渲染侧边栏样式分类
   */
  function renderCategorySidebar(root, categories) {
    var sidebar = root.querySelector('.cp-category-sidebar');
    var main = root.querySelector('.cp-category-main');
    if (!sidebar || !main) return;

    // 渲染侧边栏
    sidebar.innerHTML = categories.map(function (cat, idx) {
      var isActive = idx === 0;
      return '<div class="cp-category-sidebar-item ' + (isActive ? 'active' : '') + '" data-category-id="' + cat.categoryId + '" style="padding: 12px 8px; font-size: 14px; color: ' + (isActive ? 'var(--cp-theme-text-strong)' : 'var(--cp-theme-text-muted)') + '; font-weight: ' + (isActive ? '600' : '400') + '; text-align: center; cursor: pointer; background: ' + (isActive ? '#fff' : 'transparent') + '; border-left: 3px solid ' + (isActive ? 'var(--cp-theme-primary)' : 'transparent') + ';">' + cat.categoryName + '</div>';
    }).join('');

    // 渲染主内容区（三级标题 + 四级子分类）
    function renderSubCategories(parentId) {
      fetchCategoryTree(parentId, function (err, level3List) {
        if (err || !level3List.length) {
          main.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--cp-theme-text-muted);">暂无子分类</div>';
          return;
        }
        var pending = level3List.length;
        var sections = new Array(level3List.length);
        level3List.forEach(function (level3, idx) {
          fetchCategoryTree(level3.categoryId, function (err2, level4List) {
            var tiles = !err2 && level4List ? level4List : [];
            var tilesHtml = tiles.map(function (lv4) {
              return '<div class="cp-category-subitem" data-category-id="' + lv4.categoryId + '" data-category-name="' + escapeAttr(lv4.categoryName) + '" style="padding: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 8%, white); border-radius: 8px; text-align: center; font-size: 14px; color: var(--cp-theme-text-strong); cursor: pointer; border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 15%, white);">' + escapeHtmlForText(lv4.categoryName) + '</div>';
            }).join('');
            sections[idx] = '<div class="cp-category-section" style="margin-bottom: 20px;">' +
              '<div class="cp-category-section-title" style="font-size: 16px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 12px;">' + escapeHtmlForText(level3.categoryName) + '</div>' +
              '<div class="cp-category-subgrid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">' + tilesHtml + '</div>' +
              '</div>';
            pending--;
            if (pending === 0) {
              main.innerHTML = sections.join('');
            }
          });
        });
      });
    }

    // 加载第一个分类的子分类
    if (categories.length > 0) {
      renderSubCategories(categories[0].categoryId);
    }

    // 绑定侧边栏点击事件
    sidebar.addEventListener('click', function (e) {
      var item = e.target.closest('.cp-category-sidebar-item');
      if (!item) return;

      sidebar.querySelectorAll('.cp-category-sidebar-item').forEach(function (i) {
        i.classList.remove('active');
        i.style.background = 'transparent';
        i.style.borderLeftColor = 'transparent';
        i.style.color = 'var(--cp-theme-text-muted)';
        i.style.fontWeight = '400';
      });
      item.classList.add('active');
      item.style.background = '#fff';
      item.style.borderLeftColor = 'var(--cp-theme-primary)';
      item.style.color = 'var(--cp-theme-text-strong)';
      item.style.fontWeight = '600';

      var categoryId = item.getAttribute('data-category-id');
      renderSubCategories(categoryId);
    });

    // 绑定四级子项点击事件：进入详情列表（与其它组件一致）
    if (!main.getAttribute('data-cp-sidebar-sub-bound')) {
      main.setAttribute('data-cp-sidebar-sub-bound', '1');
      main.addEventListener('click', function (e) {
        var sub = e.target.closest('.cp-category-subitem');
        if (!sub) return;
        var cid = sub.getAttribute('data-category-id');
        var name = sub.getAttribute('data-category-name') || '';
        if (!name && sub.textContent) {
          name = sub.textContent.trim();
        }
        if (cid) {
          openCategoryDetailPage(root, parseInt(cid, 10), name);
        }
      });
    }
  }

  /**
   * 渲染视频卡片 - 使用传入的预设 HTML，设置 data-attributes 让视频组件自己初始化
   */
  function renderVideoCard(video, idx) {
    var detail = video.detail || {};
    var title = detail.title || video.title || '未命名视频';
    var coverImage = detail.coverImage || '';
    var duration = detail.durationFormatted || formatDuration(detail.duration);
    var playCount = detail.playCount || 0;
    var videoPoolId = video.videoPoolId || detail.videoPoolId;

    // 如果有预设 HTML，使用预设并设置 data-attributes
    if (VIDEO_PRESET_HTML) {
      var html = VIDEO_PRESET_HTML;

      // 设置视频 ID 到 wrapper，视频组件会读取 data-vid 初始化播放器
      // 注意：vid 格式需要是 "vid_vid[0]"，即带下划线
      var vid = videoPoolId;
      if (vid && vid.indexOf('_') === -1) {
        vid = vid + '_' + vid[0];
      }
      html = html.replace(
        /<div class="polyv-video-wrapper nav-list not-link"/,
        '<div class="polyv-video-wrapper nav-list not-link" data-vid="' + vid + '" data-resolution="1920x1080"'
      );

      return html;
    }

    // 降级方案：使用共享的降级函数
    if (typeof buildVideoCardFallbackHTML === 'function') {
      return buildVideoCardFallbackHTML(
        videoPoolId,
        title,
        coverImage,
        duration || '',
        playCount,
        detail.likeCount || 0,
        detail.createdAt || '',
        idx
      );
    }

    // 如果连降级函数都没有，返回最简单的提示
    return '<div class="cp-video-card" data-video-id="' + videoPoolId + '" style="padding: 18px; border-radius: 18px; background: var(--cp-theme-surface); margin-bottom: 16px;">' +
      '<section style="font-size: 16px; font-weight: 700; color: var(--cp-theme-text-strong);">' + title + '</section>' +
      '<section style="font-size: 12px; color: var(--cp-theme-text-muted); margin-top: 8px;">' + (duration || '视频') + '</section>' +
      '</div>';
  }

  /**
   * 渲染专栏卡片 - 使用传入的预设 HTML，设置 data-attributes 让专栏组件自己初始化
   */
  function renderColumnCard(column, idx) {
    var detail = column.detail || {};
    var columnId = column.columnId || detail.columnId;
    var videos = detail.list || [];
    var totalVideos = detail.total || videos.length || 0;
    var firstVideo = videos[0] || {};
    var title = firstVideo.title || '专栏内容';
    var coverImage = firstVideo.coverImage || '';
    var totalDuration = videos.reduce(function(sum, v) { return sum + (v.duration || 0); }, 0);

    // 如果有预设 HTML，使用预设并设置 data-attributes
    if (COLUMN_PRESET_HTML) {
      var html = COLUMN_PRESET_HTML;

      // 转换视频数据格式以匹配专栏组件期望的格式
      // 专栏组件期望: { vid, title, desc, resolution }
      var formattedVideos = videos.map(function(v) {
        return {
          vid: v.videoPoolId || v.vid,
          title: v.title,
          desc: v.description || v.desc || '',
          resolution: v.resolution || '1920x1080'
        };
      });

      // 设置专栏组件需要的 data-attributes
      // 专栏运行时脚本会读取这些属性并渲染内容
      var videosJson = JSON.stringify(formattedVideos).replace(/"/g, '&quot;');

      // 1. 设置内部 polyv-column-root 的 data-column-id 等属性
      html = html.replace(
        /<div class="polyv-column-root"[^>]*>/,
        '<div class="polyv-column-root" data-column-id="' + columnId + '" data-videos="' + videosJson + '" data-current-index="0" data-total="' + totalVideos + '" data-page="1" data-page-size="10" style="display:block;width:100%;">'
      );

      // 2. 设置外层 section 的 data-column-rid，保障导出/回填时可直接读取
      // 匹配 <section ... data-column-rid="" ...> 或 <section ... data-column-rid="..." ...>
      html = html.replace(
        /(<section[^>]*)data-column-rid="[^"]*"/,
        '$1data-column-rid="' + columnId + '"'
      );

      return html;
    }

    // 降级方案：使用共享的降级函数
    if (typeof buildColumnCardFallbackHTML === 'function') {
      return buildColumnCardFallbackHTML(
        columnId,
        totalVideos,
        title,
        coverImage,
        formatDuration(totalDuration),
        idx
      );
    }

    // 如果连降级函数都没有，返回最简单的提示
    return '<div class="cp-column-card" data-column-id="' + columnId + '" style="padding: 18px; border-radius: 18px; background: var(--cp-theme-surface); margin-bottom: 16px;">' +
      '<section style="font-size: 16px; font-weight: 700; color: var(--cp-theme-text-strong);">' + title + '</section>' +
      '<section style="font-size: 12px; color: var(--cp-theme-text-muted); margin-top: 8px;">共 ' + totalVideos + ' 节课程</section>' +
      '</div>';
  }

  /**
   * 加载分类内容（视频和专栏）- 使用详细接口
   */
  function loadCategoryContent(container, categoryId) {
    container.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">加载中...</div>';

    fetchCategoryItemsDetailed(categoryId, 1, 10, function (err, data) {
      if (err || !data || !data.list || !data.list.length) {
        container.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无内容</div>';
        return;
      }

      var items = data.list;

      // 区分视频和专栏
      var videos = items.filter(function (i) { return normItemType(i.itemType) === 'video'; });
      var columns = items.filter(function (i) { return normItemType(i.itemType) === 'column'; });

      var html = '<div style="display: flex; flex-direction: column; gap: 0;">';

      // 渲染视频卡片
      videos.forEach(function (video, idx) {
        html += renderVideoCard(video, idx);
      });

      // 渲染专栏卡片
      columns.forEach(function (column, idx) {
        html += renderColumnCard(column, idx + videos.length);
      });

      html += '</div>';

      container.innerHTML = html || '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无内容</div>';

      // 初始化视频播放器
      container.querySelectorAll('.polyv-video-wrapper').forEach(function (el) {
        var vid = el.getAttribute('data-vid');
        if (vid) {
          initVideoPlayer(el);
        }
      });

      // 初始化专栏组件
      container.querySelectorAll('.polyv-column-root').forEach(function (el) {
        var columnId = el.getAttribute('data-column-id');
        if (columnId) {
          initColumnComponent(el);
        }
      });

      // 绑定降级方案的点击事件（降级方案使用 .cp-video-card 和 .cp-column-card）
      container.querySelectorAll('.cp-video-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var videoId = this.getAttribute('data-video-id');
          if (videoId && window.PolyvPlayer) {
            window.PolyvPlayer.play(videoId);
          }
        });
      });

      container.querySelectorAll('.cp-column-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var columnId = this.getAttribute('data-column-id');
          if (columnId) {
            console.log('打开专栏:', columnId);
          }
        });
      });
    });
  }

  /** 分类视频列表分页大小（与后台 items/detailed 一致） */
  var CP_VIDEO_LIST_PAGE_SIZE = 10;

  function cpVideoListHasMorePages(loadedPage, pageSize, total, lastBatchLen) {
    if (total > 0) {
      return loadedPage * pageSize < total;
    }
    return lastBatchLen >= pageSize;
  }

  function ensureCpVideoListTabsPanelsScroll(contentRoot) {
    if (!contentRoot || !contentRoot.querySelector) return null;
    var panels = contentRoot.querySelector('.cp-content-panels');
    if (!panels) return null;
    if (!panels.style.maxHeight) {
      panels.style.maxHeight = 'calc(100vh - 120px)';
    }
    if (!panels.style.overflowY) {
      panels.style.overflowY = 'auto';
    }
    if (!panels.style.overflowX) {
      panels.style.overflowX = 'hidden';
    }
    return panels;
  }

  function bindCpVideoListItemClickDelegation(listEl) {
    if (!listEl || listEl._cpVlistClickDeleg) return;
    listEl._cpVlistClickDeleg = true;
    listEl.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var v = t.closest('.cp-video-item');
      if (v && listEl.contains(v)) {
        var videoId = v.getAttribute('data-video-id');
        if (videoId) {
          var u = PLAYER_WATCH_DOMAIN + '/front/video/view?vid=' + videoId;
          window.open(u, '_blank');
        }
        return;
      }
      var c = t.closest('.cp-column-item');
      if (c && listEl.contains(c)) {
        var columnId = c.getAttribute('data-column-id');
        if (columnId) {
          window.open(WATCH_DOMAIN + '/column/' + columnId, '_blank');
        }
      }
    });
  }

  function bindCpVideoListTabsInfiniteScroll(contentRoot) {
    var panels = ensureCpVideoListTabsPanelsScroll(contentRoot);
    if (!panels || panels._cpVlistInfinite) return;
    panels._cpVlistInfinite = true;
    var NEAR = 80;
    var throttleMs = 200;
    var lastT = 0;
    panels.addEventListener('scroll', function () {
      var now = Date.now();
      if (now - lastT < throttleMs) return;
      lastT = now;
      var activePanel = contentRoot.querySelector('.cp-content-panel.active');
      if (!activePanel || !panels.contains(activePanel)) return;
      var listEl = activePanel.querySelector('.cp-video-list');
      if (!listEl) return;
      if (panels.scrollTop + panels.clientHeight < panels.scrollHeight - NEAR) return;
      if (listEl.getAttribute('data-cp-loading') === '1') return;
      var cid = listEl.getAttribute('data-cp-category-id');
      if (!cid) return;
      var page = parseInt(listEl.getAttribute('data-cp-loaded-page') || '1', 10);
      var total = parseInt(listEl.getAttribute('data-cp-total') || '0', 10);
      var lastLen = parseInt(listEl.getAttribute('data-cp-last-batch-len') || '0', 10);
      if (!cpVideoListHasMorePages(page, CP_VIDEO_LIST_PAGE_SIZE, total, lastLen)) return;
      listEl.setAttribute('data-cp-loading', '1');
      var footer = listEl.querySelector('.cp-vlist-loading-more');
      if (!footer) {
        footer = document.createElement('div');
        footer.className = 'cp-vlist-loading-more';
        footer.setAttribute('style', 'text-align:center;padding:12px;color:var(--cp-theme-text-muted);font-size:12px;');
        footer.textContent = '加载中...';
        listEl.appendChild(footer);
      }
      fetchCategoryItemsDetailed(cid, page + 1, CP_VIDEO_LIST_PAGE_SIZE, function (err, data) {
        if (footer && footer.parentNode) {
          footer.parentNode.removeChild(footer);
        }
        listEl.setAttribute('data-cp-loading', '0');
        if (err || !data || !data.list || !data.list.length) return;
        var offset = listEl.querySelectorAll('.cp-video-item, .cp-column-item').length;
        var built = buildVideoListRowsFromRawList(data.list, offset);
        if (built.empty) return;
        listEl.insertAdjacentHTML('beforeend', built.html);
        listEl.setAttribute('data-cp-loaded-page', String(page + 1));
        if (data.total != null) {
          listEl.setAttribute('data-cp-total', String(data.total));
        }
        listEl.setAttribute('data-cp-last-batch-len', String(data.list.length));
      });
    });
  }

  function buildVideoListRowsFromRawList(rawList, idxOffset) {
    var off = idxOffset || 0;
    var videos = rawList.filter(function (i) { return normItemType(i.itemType) === 'video'; });
    var columns = rawList.filter(function (i) { return normItemType(i.itemType) === 'column'; });
    var videosHtml = videos.map(function (video, idx) {
      var detail = video.detail || {};
      var vTitle = escapeHtmlForText(detail.title || '未命名视频');
      var duration = detail.durationFormatted || formatDuration(detail.duration);
      var date = formatDate(detail.createdAt || '');
      var gradient = getGradient(off + idx);
      var cover = detail.coverImage
        ? 'background: url(' + detail.coverImage + ') center/cover;'
        : 'background: ' + gradient + ';';
      return '<div class="cp-video-item" data-video-id="' + (video.videoPoolId || detail.videoPoolId || '') + '" style="display: flex; gap: 12px; padding: 12px; margin-bottom: 12px; background: #fff; border-radius: 12px; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">' +
        '<div class="cp-video-thumb" style="width: 120px; height: 68px; ' + cover + ' border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 24px; flex-shrink: 0;">▶</div>' +
        '<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center;">' +
        '<div style="font-size: 15px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 6px; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">' + vTitle + '</div>' +
        '<div style="font-size: 12px; color: var(--cp-theme-text-muted);">时长 ' + escapeHtmlForText(duration || '--:--') + (date ? (' · ' + escapeHtmlForText(date)) : '') + '</div>' +
        '</div>' +
        '</div>';
    }).join('');
    var columnsHtml = columns.map(function (item, idx) {
      var detail = item.detail || {};
      var list = detail.list || [];
      var first = list[0] || {};
      var colTitle = escapeHtmlForText(first.title || '专栏内容');
      var colTotal = detail.total || list.length || 0;
      var colId = item.columnId || detail.columnId || item.rid || '';
      var gradient = getGradient(off + videos.length + idx);
      var cover = first.coverImage
        ? 'background: url(' + first.coverImage + ') center/cover;'
        : 'background: ' + gradient + ';';
      return '<div class="cp-column-item" data-column-id="' + colId + '" style="display: flex; gap: 12px; padding: 12px; margin-bottom: 12px; background: #fff; border-radius: 12px; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">' +
        '<div class="cp-column-thumb" style="width: 120px; height: 68px; ' + cover + ' border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 20px; font-weight: 600; flex-shrink: 0;">📚</div>' +
        '<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center;">' +
        '<div style="font-size: 15px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 6px; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">' + colTitle + '</div>' +
        '<div style="font-size: 12px; color: var(--cp-theme-text-muted);">专栏 · 共 ' + colTotal + ' 节</div>' +
        '</div>' +
        '</div>';
    }).join('');
    return {
      html: videosHtml + columnsHtml,
      videos: videos,
      empty: !videos.length && !columns.length
    };
  }

  /**
   * 将分类视频列表渲染进指定 .cp-video-list 容器（多 Tab / 单列表共用）
   */
  function loadCategoryVideoListInto(listEl, categoryId, titleEl) {
    if (!listEl) return;
    var id = String(categoryId == null ? '' : categoryId).trim();
    if (!id) return;
    listEl.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">加载中...</div>';

    fetchCategoryItemsDetailed(id, 1, CP_VIDEO_LIST_PAGE_SIZE, function (err, data) {
      if (err || !data || !data.list) {
        listEl.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无视频</div>';
        listEl.removeAttribute('data-cp-category-id');
        return;
      }

      var built = buildVideoListRowsFromRawList(data.list, 0);
      if (built.empty) {
        listEl.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无内容</div>';
        listEl.removeAttribute('data-cp-category-id');
        return;
      }

      listEl.innerHTML = built.html;
      listEl.setAttribute('data-cp-category-id', id);
      listEl.setAttribute('data-cp-loaded-page', '1');
      listEl.setAttribute('data-cp-total', String(data.total != null ? data.total : 0));
      listEl.setAttribute('data-cp-last-batch-len', String(data.list.length));
      listEl.setAttribute('data-cp-loading', '0');

      var first = built.videos[0];
      var firstName = first && first.categoryName ? first.categoryName : '';
      if (titleEl && firstName) {
        titleEl.textContent = firstName;
      }

      bindCpVideoListItemClickDelegation(listEl);
      var contentRoot = listEl.closest('.' + POLYV_CATEGORY_CONTENT_CLASS);
      if (contentRoot) {
        ensureCpVideoListTabsPanelsScroll(contentRoot);
        bindCpVideoListTabsInfiniteScroll(contentRoot);
      }
    });
  }

  /**
   * 加载分类视频列表（与编辑器中的 category-video-list 渲染保持一致）
   */
  function loadCategoryVideoListContent(root, categoryId) {
    var titleEl = root.querySelector('.cp-content-title span:last-child');
    var listEl = root.querySelector('.cp-video-list');
    loadCategoryVideoListInto(listEl, categoryId, titleEl);
  }

  var CONTENT_TAB_ACTIVE_BG = 'var(--cp-theme-primary)';
  var CONTENT_TAB_ACTIVE_COLOR = '#fff';
  var CONTENT_TAB_IDLE_BG = 'color-mix(in srgb, var(--cp-theme-primary) 10%, white)';
  var CONTENT_TAB_IDLE_COLOR = 'var(--cp-theme-text-strong)';

  function styleContentTabs(root, activeIndex) {
    root.querySelectorAll('.cp-content-tab').forEach(function (tab) {
      var on = tab.getAttribute('data-tab-index') === activeIndex;
      tab.classList.toggle('active', on);
      tab.style.background = on ? CONTENT_TAB_ACTIVE_BG : CONTENT_TAB_IDLE_BG;
      tab.style.color = on ? CONTENT_TAB_ACTIVE_COLOR : CONTENT_TAB_IDLE_COLOR;
    });
    root.querySelectorAll('.cp-content-panel').forEach(function (panel) {
      var on = panel.getAttribute('data-tab-index') === activeIndex;
      panel.classList.toggle('active', on);
      panel.style.display = on ? 'block' : 'none';
    });
  }

  /**
   * 根据子分类重建 Tab + 面板（父级 data-category-id 已配置时）
   */
  function renderVideoListTabsFromChildrenRuntime(root, children) {
    var barStyle = 'display: flex; gap: 8px; margin-bottom: 16px; overflow-x: auto; flex-wrap: wrap; align-items: center;';
    var btnBase = 'padding: 8px 16px; border: none; border-radius: 20px; font-size: 14px; cursor: pointer; white-space: nowrap;';
    var btnOn = btnBase + 'background: var(--cp-theme-primary); color: #fff;';
    var btnOff = btnBase + 'background: color-mix(in srgb, var(--cp-theme-primary) 10%, white); color: var(--cp-theme-text-strong);';
    var tabsHtml = '<div class="cp-content-tabs" style="' + barStyle + '">';
    var panelsHtml = '<div class="cp-content-panels" style="max-height: calc(100vh - 120px); overflow-y: auto; overflow-x: hidden;">';
    for (var i = 0; i < children.length; i++) {
      var c = children[i];
      var active = i === 0;
      tabsHtml += '<button type="button" class="cp-content-tab' + (active ? ' active' : '') + '" data-tab-index="' + i + '" data-category-id="' + c.categoryId + '" style="' + (active ? btnOn : btnOff) + '">' + escapeHtmlForText(c.categoryName) + '</button>';
      panelsHtml += '<div class="cp-content-panel' + (active ? ' active' : '') + '" data-tab-index="' + i + '" style="' + (active ? '' : 'display: none;') + '"><div class="cp-video-list"></div></div>';
    }
    tabsHtml += '</div>';
    panelsHtml += '</div>';
    root.innerHTML = tabsHtml + panelsHtml;
  }

  function bindCategoryVideoListTabClicks(root) {
    if (root._cpVlistTabDelegation) {
      return;
    }
    root._cpVlistTabDelegation = true;
    root.addEventListener(
      'click',
      function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var tab = t.closest('.cp-content-tab');
        if (!tab || !root.contains(tab)) return;
        e.preventDefault();
        e.stopPropagation();
        var idx = tab.getAttribute('data-tab-index');
        if (!idx) return;
        styleContentTabs(root, idx);
        var cid = (tab.getAttribute('data-category-id') || '').trim();
        var panel = root.querySelector('.cp-content-panel[data-tab-index="' + idx + '"]');
        var listEl = panel && panel.querySelector('.cp-video-list');
        if (cid && listEl) {
          loadCategoryVideoListInto(listEl, cid, null);
        }
      },
      true
    );
  }

  /**
   * 多 Tab 分类视频列表：父级 data-category-id → 拉子分类生成 Tab；切换 Tab 加载对应子分类视频列表
   */
  function initCategoryVideoListTabs(root) {
    var parentId = root.getAttribute('data-category-id');
    if (parentId) {
      fetchCategoryTree(parentId, function (err, children) {
        if (err || !children || !children.length) {
          root.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">所选父分类下暂无子分类，请重新配置</div>';
          return;
        }
        renderVideoListTabsFromChildrenRuntime(root, children);
        ensureCpVideoListTabsPanelsScroll(root);
        bindCpVideoListTabsInfiniteScroll(root);
        bindCategoryVideoListTabClicks(root);
        var first = root.querySelector('.cp-content-tab');
        if (first) {
          var idx0 = first.getAttribute('data-tab-index') || '0';
          styleContentTabs(root, idx0);
          var cid0 = (first.getAttribute('data-category-id') || '').trim();
          var panel0 = root.querySelector('.cp-content-panel[data-tab-index="' + idx0 + '"]');
          var listEl0 = panel0 && panel0.querySelector('.cp-video-list');
          if (cid0 && listEl0) {
            loadCategoryVideoListInto(listEl0, cid0, null);
          }
        }
      });
      return;
    }

    ensureCpVideoListTabsPanelsScroll(root);
    bindCpVideoListTabsInfiniteScroll(root);
    bindCategoryVideoListTabClicks(root);
    var initial = root.querySelector('.cp-content-tab.active') || root.querySelector('.cp-content-tab');
    if (initial) {
      var idx0 = initial.getAttribute('data-tab-index') || '0';
      styleContentTabs(root, idx0);
      var cid0 = (initial.getAttribute('data-category-id') || '').trim();
      var panel0 = root.querySelector('.cp-content-panel[data-tab-index="' + idx0 + '"]');
      var listEl0 = panel0 && panel0.querySelector('.cp-video-list');
      if (cid0 && listEl0) {
        loadCategoryVideoListInto(listEl0, cid0, null);
      }
    }
  }

  /**
   * 打开分类详情页面（全屏覆盖层）- 运行时脚本使用
   */
  function openCategoryDetailPage(root, categoryId, categoryName) {
    // 获取容器（优先使用 body）
    var container = document.body;

    // 创建覆盖层
    var overlay = document.createElement('div');
    overlay.className = 'cp-category-detail-overlay';
    overlay.innerHTML = '<div style="' +
      'position: fixed;' +
      'top: 0;' +
      'left: 0;' +
      'right: 0;' +
      'bottom: 0;' +
      'background: var(--cp-theme-surface, #ffffff);' +
      'z-index: 9999;' +
      'display: flex;' +
      'flex-direction: column;' +
      'overflow: hidden;' +
      '">' +
      '<div style="' +
        'display: flex;' +
        'align-items: center;' +
        'gap: 12px;' +
        'padding: 16px 20px;' +
        'border-bottom: 1px solid color-mix(in srgb, var(--cp-theme-primary) 10%, #e5e7eb);' +
        'background: var(--cp-theme-surface, #ffffff);' +
        'flex-shrink: 0;' +
      '">' +
        '<button class="cp-back-btn" style="' +
          'display: flex;' +
          'align-items: center;' +
          'gap: 6px;' +
          'padding: 8px 14px;' +
          'background: color-mix(in srgb, var(--cp-theme-primary) 8%, #f3f4f6);' +
          'border: none;' +
          'border-radius: 8px;' +
          'cursor: pointer;' +
          'color: var(--cp-theme-primary, #3b82f6);' +
          'font-size: 14px;' +
          'font-weight: 500;' +
        '">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M19 12H5M12 19l-7-7 7-7"/>' +
          '</svg>' +
          '返回' +
        '</button>' +
        '<h2 style="' +
          'flex: 1;' +
          'margin: 0;' +
          'font-size: 18px;' +
          'font-weight: 600;' +
          'color: var(--cp-theme-text-strong, #111827);' +
        '">' + categoryName + '</h2>' +
        '<span class="cp-detail-count" style="' +
          'font-size: 13px;' +
          'color: var(--cp-theme-text-muted, #6b7280);' +
        '">加载中...</span>' +
      '</div>' +
      '<div class="cp-detail-scroll-area" style="' +
        'flex: 1;' +
        'overflow-y: auto;' +
        'padding: 20px;' +
        'background: color-mix(in srgb, var(--cp-theme-primary) 2%, #f9fafb);' +
      '">' +
        '<div class="cp-detail-list" style="' +
          'display: flex;' +
          'flex-direction: column;' +
          'gap: 16px;' +
          'max-width: 800px;' +
          'margin: 0 auto;' +
        '"></div>' +
        '<div class="cp-detail-loading" style="' +
          'text-align: center;' +
          'padding: 30px;' +
          'color: var(--cp-theme-text-muted, #6b7280);' +
          'font-size: 14px;' +
        '">' +
          '<span class="loading-text">滚动加载更多...</span>' +
        '</div>' +
        '<div class="cp-detail-no-more" style="' +
          'display: none;' +
          'text-align: center;' +
          'padding: 30px;' +
          'color: var(--cp-theme-text-muted, #6b7280);' +
          'font-size: 14px;' +
        '">' +
          '没有更多内容了' +
        '</div>' +
      '</div>' +
    '</div>';

    container.appendChild(overlay);

    // 绑定返回按钮
    var backBtn = overlay.querySelector('.cp-back-btn');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        overlay.remove();
      });
    }

    // 加载数据
    loadDetailContent(overlay, categoryId, 1);
  }

  /**
   * 加载详情内容（分页）
   */
  function loadDetailContent(overlay, categoryId, page) {
    var listEl = overlay.querySelector('.cp-detail-list');
    var countEl = overlay.querySelector('.cp-detail-count');
    var loadingEl = overlay.querySelector('.cp-detail-loading');
    var noMoreEl = overlay.querySelector('.cp-detail-no-more');

    if (!listEl) return;

    fetchCategoryItemsDetailed(categoryId, page, 10, function (err, data) {
      if (err || !data || !data.list) {
        if (page === 1) {
          listEl.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无内容</div>';
        }
        if (loadingEl) loadingEl.style.display = 'none';
        return;
      }

      var items = data.list;
      var total = data.total || 0;

      // 更新计数
      if (countEl) {
        countEl.textContent = '共 ' + total + ' 个内容';
      }

      // 渲染项目
      items.forEach(function (item, idx) {
        var itemEl = renderDetailItem(item, idx);
        if (itemEl) {
          listEl.appendChild(itemEl);
        }
      });

      // 更新加载状态
      var hasMore = listEl.children.length < total;
      if (loadingEl) {
        loadingEl.style.display = hasMore ? 'block' : 'none';
      }
      if (noMoreEl) {
        noMoreEl.style.display = hasMore ? 'none' : 'block';
      }

      // 绑定滚动加载
      if (hasMore) {
        var scrollArea = overlay.querySelector('.cp-detail-scroll-area');
        if (scrollArea) {
          scrollArea.addEventListener('scroll', function onScroll() {
            var scrollTop = scrollArea.scrollTop;
            var scrollHeight = scrollArea.scrollHeight;
            var clientHeight = scrollArea.clientHeight;

            if (scrollTop + clientHeight >= scrollHeight - 100) {
              scrollArea.removeEventListener('scroll', onScroll);
              loadDetailContent(overlay, categoryId, page + 1);
            }
          });
        }
      }
    });
  }

  /**
   * 渲染详情项目
   */
  function renderDetailItem(item, idx) {
    var gradients = [
      'linear-gradient(135deg, #5B6EF5, #8895F8)',
      'linear-gradient(135deg, #4ECDC4, #6EE7DE)',
      'linear-gradient(135deg, #FF6B6B, #FF8E8E)',
      'linear-gradient(135deg, #45B7D1, #74C7E3)',
      'linear-gradient(135deg, #96CEB4, #B4DEC9)',
      'linear-gradient(135deg, #FFEAA7, #FFF5D6)',
      'linear-gradient(135deg, #DDA0DD, #E8C5E8)',
      'linear-gradient(135deg, #98D8C8, #B8E8D8)'
    ];
    var gradient = gradients[idx % gradients.length];

    var div = document.createElement('div');

    if (normItemType(item.itemType) === 'video') {
      var detail = item.detail || {};
      var title = detail.title || item.title || '未命名视频';
      var duration = formatDuration(detail.duration);
      var playCount = detail.playCount || 0;
      var coverImage = detail.coverImage || '';
      var videoPoolId = item.videoPoolId || detail.videoPoolId || '';

      div.innerHTML = '<div class="cp-detail-item cp-detail-video" data-video-id="' + videoPoolId + '" style="' +
        'display: flex;' +
        'gap: 16px;' +
        'padding: 16px;' +
        'background: var(--cp-theme-surface, #ffffff);' +
        'border-radius: 12px;' +
        'cursor: pointer;' +
        'transition: all 0.2s;' +
        'border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 8%, #e5e7eb);' +
        'box-shadow: 0 1px 3px rgba(0,0,0,0.05);' +
      '">' +
        '<div class="cp-detail-thumb" style="' +
          'width: 160px;' +
          'height: 90px;' +
          'border-radius: 8px;' +
          'overflow: hidden;' +
          'flex-shrink: 0;' +
          'background: ' + (coverImage ? 'url(' + coverImage + ') center/cover' : gradient) + ';' +
          'display: flex;' +
          'align-items: center;' +
          'justify-content: center;' +
        '">' +
          (coverImage ? '' : '<div style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 28px;">▶</div>') +
        '</div>' +
        '<div class="cp-detail-info" style="' +
          'flex: 1;' +
          'min-width: 0;' +
          'display: flex;' +
          'flex-direction: column;' +
          'justify-content: center;' +
        '">' +
          '<div class="cp-detail-title" style="' +
            'font-size: 16px;' +
            'font-weight: 600;' +
            'color: var(--cp-theme-text-strong, #111827);' +
            'overflow: hidden;' +
            'text-overflow: ellipsis;' +
            'white-space: nowrap;' +
            'margin-bottom: 8px;' +
          '">' + title + '</div>' +
          '<div class="cp-detail-meta" style="' +
            'display: flex;' +
            'gap: 16px;' +
            'font-size: 13px;' +
            'color: var(--cp-theme-text-muted, #6b7280);' +
          '">' +
            '<span>' + (duration || '视频') + '</span>' +
            '<span>' + playCount + ' 次观看</span>' +
          '</div>' +
        '</div>' +
      '</div>';
    } else if (normItemType(item.itemType) === 'column') {
      var detail = item.detail || {};
      var videos = detail.list || [];
      var totalVideos = detail.total || videos.length || 0;
      var firstVideo = videos[0] || {};
      var title = firstVideo.title || '专栏内容';
      var columnId = item.columnId || detail.columnId || item.rid || '';

      div.innerHTML = '<div class="cp-detail-item cp-detail-column" data-column-id="' + columnId + '" style="' +
        'display: flex;' +
        'gap: 16px;' +
        'padding: 16px;' +
        'background: var(--cp-theme-surface, #ffffff);' +
        'border-radius: 12px;' +
        'cursor: pointer;' +
        'transition: all 0.2s;' +
        'border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 8%, #e5e7eb);' +
        'box-shadow: 0 1px 3px rgba(0,0,0,0.05);' +
      '">' +
        '<div class="cp-detail-thumb" style="' +
          'width: 160px;' +
          'height: 90px;' +
          'border-radius: 8px;' +
          'overflow: hidden;' +
          'flex-shrink: 0;' +
          'background: ' + gradient + ';' +
          'display: flex;' +
          'align-items: center;' +
          'justify-content: center;' +
          'color: #fff;' +
          'font-size: 14px;' +
          'font-weight: 600;' +
        '">' +
          '<div style="text-align: center;">' +
            '<div style="font-size: 24px; margin-bottom: 4px;">' + totalVideos + '</div>' +
            '<div style="font-size: 12px; opacity: 0.9;">节课程</div>' +
          '</div>' +
        '</div>' +
        '<div class="cp-detail-info" style="' +
          'flex: 1;' +
          'min-width: 0;' +
          'display: flex;' +
          'flex-direction: column;' +
          'justify-content: center;' +
        '">' +
          '<div class="cp-detail-title" style="' +
            'font-size: 16px;' +
            'font-weight: 600;' +
            'color: var(--cp-theme-text-strong, #111827);' +
            'overflow: hidden;' +
            'text-overflow: ellipsis;' +
            'white-space: nowrap;' +
            'margin-bottom: 8px;' +
          '">' + title + '</div>' +
          '<div class="cp-detail-meta" style="' +
            'font-size: 13px;' +
            'color: var(--cp-theme-text-muted, #6b7280);' +
          '">' +
            '共 ' + totalVideos + ' 节课程 · 专栏' +
          '</div>' +
        '</div>' +
      '</div>';
    } else {
      return null;
    }

    // 获取元素并绑定点击事件
    var itemEl = div.firstElementChild;
    if (itemEl) {
      // 使用 onclick 属性绑定跳转事件
      if (normItemType(item.itemType) === 'video') {
        var videoId = item.videoPoolId || (item.detail && item.detail.videoPoolId) || '';
        if (videoId) {
          itemEl.onclick = function() {
            var url = PLAYER_WATCH_DOMAIN + '/front/video/view?vid=' + videoId;
            window.open(url, '_blank');
          };
        }
      } else if (normItemType(item.itemType) === 'column') {
        var colId = item.columnId || (item.detail && item.detail.columnId) || item.rid || '';
        if (colId) {
          itemEl.onclick = function() {
            var url = WATCH_DOMAIN + '/column/' + colId;
            window.open(url, '_blank');
          };
        }
      }
    }

    return itemEl;
  }

  /**
   * 格式化时长
   */
  function formatDuration(seconds) {
    if (!seconds || seconds <= 0) return '';
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor((seconds % 3600) / 60);
    var secs = Math.floor(seconds % 60);

    if (hours > 0) {
      return hours + ':' + (minutes < 10 ? '0' : '') + minutes + ':' + (secs < 10 ? '0' : '') + secs;
    }
    return minutes + ':' + (secs < 10 ? '0' : '') + secs;
  }

  function escapeAttr(s) {
    if (!s) return '';
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  }

  function escapeHtmlForText(s) {
    if (!s) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * 分组展示：子项点击打开详情（与网格/列表一致）
   */
  function bindLevel2SectionSubitemClicks(root) {
    if (root.getAttribute('data-cp-level2-bound')) return;
    root.setAttribute('data-cp-level2-bound', '1');
    root.addEventListener('click', function (e) {
      var sub = e.target.closest('.cp-category-subitem');
      if (!sub) return;
      var cid = sub.getAttribute('data-category-id');
      var name = sub.getAttribute('data-category-name') || '';
      if (!name && sub.textContent) {
        name = sub.textContent.trim();
      }
      if (cid) {
        openCategoryDetailPage(root, parseInt(cid, 10), name);
      }
    });
  }

  /**
   * 侧边栏四级子项点击兜底绑定（用于静态页预渲染内容）
   */
  function bindLevel3SidebarSubitemClicks(root) {
    var main = root.querySelector('.cp-category-main');
    if (!main) return;
    if (main.getAttribute('data-cp-sidebar-sub-bound')) return;
    main.setAttribute('data-cp-sidebar-sub-bound', '1');
    main.addEventListener('click', function (e) {
      var sub = e.target.closest('.cp-category-subitem');
      if (!sub) return;
      var cid = sub.getAttribute('data-category-id');
      var name = sub.getAttribute('data-category-name') || '';
      if (!name && sub.textContent) {
        name = sub.textContent.trim();
      }
      if (cid) {
        openCategoryDetailPage(root, parseInt(cid, 10), name);
      }
    });
  }

  /**
   * 初始化分类组件
   */
  function initCategoryComponent(root) {
    var categoryType = root.getAttribute('data-category-type');
    var categoryId = root.getAttribute('data-category-id');

    // 如果设置了具体分类ID，加载该分类
    if (categoryId) {
      // 加载子分类或内容
      if (categoryType === 'level1-tabs') {
        fetchCategoryTree(categoryId, function (err, categories) {
          if (!err && categories.length) {
            renderCategoryTabs(root, categories);
          }
        });
      } else if (categoryType === 'level1-grid') {
        fetchCategoryTree(categoryId, function (err, categories) {
          if (!err && categories.length) {
            renderCategoryGrid(root, categories);
          }
        });
      } else if (categoryType === 'level1-list') {
        fetchCategoryTree(categoryId, function (err, categories) {
          if (!err && categories.length) {
            renderCategoryList(root, categories);
          }
        });
      } else if (categoryType === 'level3-sidebar') {
        // 先做一次兜底绑定，保证静态预渲染内容可点击
        bindLevel3SidebarSubitemClicks(root);
        fetchCategoryTree(categoryId, function (err, categories) {
          if (!err && categories.length) {
            renderCategorySidebar(root, categories);
            bindLevel3SidebarSubitemClicks(root);
          }
        });
      } else if (categoryType === 'level2-section') {
        fetchCategoryTree(categoryId, function (err, level2List) {
          if (err || !level2List.length) {
            root.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无分类</div>';
            return;
          }
          var subStyle = 'padding: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 8%, white); border-radius: 8px; text-align: center; font-size: 14px; color: var(--cp-theme-text-strong); cursor: pointer; border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 15%, white);';
          var titleStyle = 'font-size: 16px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 12px;';
          var gridStyle = 'display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;';
          var pending = level2List.length;
          var sections = new Array(level2List.length);
          level2List.forEach(function (level2, idx) {
            fetchCategoryTree(level2.categoryId, function (err2, level3List) {
              var tiles = !err2 && level3List ? level3List : [];
              var tilesHtml = tiles.map(function (t) {
                return '<div class="cp-category-subitem" data-category-id="' + t.categoryId + '" data-category-name="' + escapeAttr(t.categoryName) + '" style="' + subStyle + '">' + escapeHtmlForText(t.categoryName) + '</div>';
              }).join('');
              sections[idx] = '<div class="cp-category-section" style="margin-bottom: 20px;"><div class="cp-category-section-title" style="' + titleStyle + '">' + escapeHtmlForText(level2.categoryName) + '</div><div class="cp-category-subgrid" style="' + gridStyle + '">' + tilesHtml + '</div></div>';
              pending--;
              if (pending === 0) {
                root.innerHTML = sections.join('');
                bindLevel2SectionSubitemClicks(root);
              }
            });
          });
        });
      }
    } else {
      // 加载所有根分类
      fetchCategoryTree(null, function (err, categories) {
        if (err) {
          root.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">加载失败，请刷新重试</div>';
          return;
        }
        if (!categories.length) {
          root.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无分类</div>';
          return;
        }

        if (categoryType === 'level1-tabs') {
          renderCategoryTabs(root, categories);
        } else if (categoryType === 'level1-grid') {
          renderCategoryGrid(root, categories);
        } else if (categoryType === 'level1-list') {
          renderCategoryList(root, categories);
        } else if (categoryType === 'level2-section') {
          // 未配置分类 ID 时：演示用根分类分组（点击子项进详情）
          var sectionsHtml = categories.slice(0, 3).map(function (cat, idx) {
            return '<div class="cp-category-section" style="margin-bottom: 20px;">' +
              '<div class="cp-category-section-title" style="font-size: 16px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 12px;">' + escapeHtmlForText(cat.categoryName) + '</div>' +
              '<div class="cp-category-subgrid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">' +
              '<div class="cp-category-subitem" data-category-id="' + cat.categoryId + '" data-category-name="' + escapeAttr(cat.categoryName) + '" style="padding: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 8%, white); border-radius: 8px; text-align: center; font-size: 14px; color: var(--cp-theme-text-strong); cursor: pointer; border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 15%, white);">查看内容</div>' +
              '</div>' +
              '</div>';
          }).join('');
          root.innerHTML = sectionsHtml;
          bindLevel2SectionSubitemClicks(root);
        } else if (categoryType === 'level3-sidebar') {
          renderCategorySidebar(root, categories);
          bindLevel3SidebarSubitemClicks(root);
        }
      });
    }
  }

  /**
   * 初始化内容列表组件
   */
  function initCategoryContentComponent(root) {
    var contentType = root.getAttribute('data-content-type');
    if (contentType === 'video-list-tabs') {
      initCategoryVideoListTabs(root);
      return;
    }
    var categoryId = root.getAttribute('data-category-id');
    if (!categoryId) {
      root.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">请配置分类ID</div>';
      return;
    }
    if (contentType === 'video-list') {
      loadCategoryVideoListContent(root, categoryId);
      return;
    }
    loadCategoryContent(root, categoryId);
  }

  // 页面加载完成后初始化所有分类组件
  function initAll() {
    // 设置 API 主机（优先使用注入的值）
    if (!window.__CP_API_HOST__) {
      window.__CP_API_HOST__ = API_HOST;
    }

    // 初始化分类根组件
    document.querySelectorAll('.' + POLYV_CATEGORY_ROOT_CLASS).forEach(function (root) {
      initCategoryComponent(root);
    });

    // 初始化分类内容组件
    document.querySelectorAll('.' + POLYV_CATEGORY_CONTENT_CLASS).forEach(function (content) {
      initCategoryContentComponent(content);
    });
  }

  // 立即执行或等待 DOMContentLoaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
</script>`;
};

type CategoryContentView = {
  model: any;
  el: HTMLElement;
};

/** 分类内容多 Tab：编辑器内切换展示（与运行时 initCategoryVideoListTabs 样式一致） */
function handlePolyvCategoryContentTabClick(
  view: CategoryContentView,
  e: MouseEvent | undefined,
  target: HTMLElement | undefined,
  grapesEditor?: any
): boolean {
  const tabEl = target?.closest?.('.cp-content-tab') as HTMLElement | undefined;
  if (!tabEl) return false;
  const attrs = view.model.getAttributes?.() || {};
  if (attrs['data-content-type'] !== 'video-list-tabs') return false;
  e?.preventDefault?.();
  e?.stopPropagation?.();
  const root = view.el;
  const idx = tabEl.getAttribute('data-tab-index');
  if (!idx) return true;
  root.querySelectorAll('.cp-content-tab').forEach((t) => {
    const el = t as HTMLElement;
    const on = el.getAttribute('data-tab-index') === idx;
    el.classList.toggle('active', on);
    el.style.background = on
      ? 'var(--cp-theme-primary)'
      : 'color-mix(in srgb, var(--cp-theme-primary) 10%, white)';
    el.style.color = on ? '#fff' : 'var(--cp-theme-text-strong)';
  });
  const gjsEd =
    grapesEditor ||
    (typeof view.model?.em?.getEditor === 'function'
      ? view.model.em.getEditor()
      : null);
  syncCpVideoListTabsPanelDisplay(root, idx, gjsEd);

  const cidStr = (tabEl.getAttribute('data-category-id') || '').trim();
  const idxStr = tabEl.getAttribute('data-tab-index') || '0';
  if (cidStr && /^\d+$/.test(cidStr)) {
    const cid = parseInt(cidStr, 10);
    const tidx = parseInt(idxStr, 10);
    const label = (tabEl.textContent || '').trim();
    void renderCategoryVideoListTabPanelInEditor(
      view.model,
      Number.isNaN(tidx) ? 0 : tidx,
      cid,
      label,
      gjsEd
    ).then(() => {
      syncCpVideoListTabsPanelDisplay(root, idx, gjsEd);
    });
  }
  return true;
}

/** 编辑器内分类视频列表点击跳转（与预览页 loadCategoryVideoListContent 行为一致） */
const PLAYER_WATCH_DOMAIN_FOR_EDITOR =
  import.meta.env.VITE_PLAYER_WATCH_DOMAIN || 'develop-3-my.polyv.net';
const WATCH_DOMAIN_FOR_EDITOR =
  import.meta.env.VITE_WATCH_DOMAIN ||
  import.meta.env.WATCH_DOMAIN ||
  'https://test-watch.cuplayer.com';

function resolveEditorPlayerWatchUrl(vid: string) {
  // 私有化运行时优先（含协议），云端回退构建期 host + https
  const runtimeWatch = resolveWatchDomain();
  if (runtimeWatch && runtimeWatch !== 'https://test-m.kingswayvideo.com') {
    return `${runtimeWatch.replace(/\/$/, '')}/front/video/view?vid=${encodeURIComponent(vid)}`;
  }
  return `https://${PLAYER_WATCH_DOMAIN_FOR_EDITOR}/front/video/view?vid=${encodeURIComponent(vid)}`;
}

function resolveEditorColumnWatchUrl(columnId: number | string) {
  const runtimeWatch = resolveWatchDomain();
  if (runtimeWatch && runtimeWatch !== 'https://test-m.kingswayvideo.com') {
    return `${runtimeWatch.replace(/\/$/, '')}/column/${columnId}`;
  }
  return `${WATCH_DOMAIN_FOR_EDITOR}/column/${columnId}`;
}

type CategoryRootView = {
  model: any;
  el: HTMLElement;
};

/** 子分类项点击：打开详情 */
function handlePolyvCategorySubitemClick(
  view: CategoryRootView,
  e: MouseEvent | undefined,
  target: HTMLElement | undefined
): boolean {
  const sub = target?.closest?.('.cp-category-subitem') as
    | HTMLElement
    | undefined;
  if (!sub) return false;
  e?.preventDefault?.();
  e?.stopPropagation?.();
  const cid = sub.getAttribute('data-category-id');
  let name = sub.getAttribute('data-category-name') || '';
  if (!name && sub.textContent) {
    name = sub.textContent.trim();
  }
  if (cid) {
    void openCategoryDetailPage(view.model, parseInt(cid, 10), name);
  }
  return true;
}

/** 一级 Tab 切换 */
function handlePolyvCategoryLevel1TabClick(
  view: CategoryRootView,
  e: MouseEvent | undefined,
  target: HTMLElement | undefined
): boolean {
  const tabEl = target?.closest?.('.cp-category-tab') as
    | HTMLElement
    | undefined;
  if (!tabEl) return false;
  const attrs = view.model.getAttributes?.() || {};
  const categoryType = attrs['data-category-type'] || '';
  if (categoryType !== 'level1-tabs') return false;
  e?.preventDefault?.();
  e?.stopPropagation?.();
  const root = view.el;
  const tabsContainer = root.querySelector('.cp-category-tabs');
  if (tabsContainer) {
    tabsContainer.querySelectorAll('.cp-category-tab').forEach((t) => {
      const el = t as HTMLElement;
      el.classList.remove('active');
      el.style.background =
        'color-mix(in srgb, var(--cp-theme-primary) 10%, white)';
      el.style.color = 'var(--cp-theme-text-strong)';
    });
    tabEl.classList.add('active');
    tabEl.style.background = 'var(--cp-theme-primary)';
    tabEl.style.color = '#fff';
  }
  const tid = tabEl.getAttribute('data-category-id');
  if (tid) {
    void renderLevel1TabsContentForCategory(view.model, parseInt(tid, 10));
  }
  return true;
}

/** 宫格卡片点击进详情（图标区域不处理） */
function handlePolyvCategoryLevel1GridCardClick(
  view: CategoryRootView,
  e: MouseEvent | undefined,
  target: HTMLElement | undefined
): boolean {
  const cardEl = target?.closest?.('.cp-category-card') as
    | HTMLElement
    | undefined;
  if (!cardEl) return false;
  const attrs = view.model.getAttributes?.() || {};
  const categoryType = attrs['data-category-type'] || '';
  if (categoryType !== 'level1-grid') return false;
  if (target?.closest?.('.cp-category-icon')) {
    return true;
  }
  e?.preventDefault?.();
  e?.stopPropagation?.();
  const cid = cardEl.getAttribute('data-category-id');
  let name = cardEl.getAttribute('data-category-name') || '';
  if (!name) {
    const firstLine = cardEl.querySelector('div');
    name = firstLine?.textContent?.trim() || '';
  }
  if (cid && name) {
    void openCategoryDetailPage(view.model, parseInt(cid, 10), name);
  }
  return true;
}

/** 列表项点击进详情（图标区域不处理） */
function handlePolyvCategoryLevel1ListItemClick(
  view: CategoryRootView,
  e: MouseEvent | undefined,
  target: HTMLElement | undefined
): boolean {
  const listItemEl = target?.closest?.('.cp-category-list-item') as
    | HTMLElement
    | undefined;
  if (!listItemEl) return false;
  const attrs = view.model.getAttributes?.() || {};
  const categoryType = attrs['data-category-type'] || '';
  if (categoryType !== 'level1-list') return false;
  if (target?.closest?.('.cp-category-icon')) {
    return true;
  }
  e?.preventDefault?.();
  e?.stopPropagation?.();
  const cid = listItemEl.getAttribute('data-category-id');
  let name = listItemEl.getAttribute('data-category-name') || '';
  if (!name) {
    const flexCol = listItemEl.querySelector('[style*="flex: 1"]');
    const titleLine = flexCol?.firstElementChild as HTMLElement | undefined;
    name = titleLine?.textContent?.trim() || '';
  }
  if (cid && name) {
    void openCategoryDetailPage(view.model, parseInt(cid, 10), name);
  }
  return true;
}

/** 侧栏项切换与三级侧栏主区渲染 */
function handlePolyvCategorySidebarClick(
  view: CategoryRootView,
  e: MouseEvent | undefined,
  target: HTMLElement | undefined
): void {
  const side = target?.closest?.('.cp-category-sidebar-item') as
    | HTMLElement
    | undefined;
  if (!side) return;
  e?.preventDefault?.();
  e?.stopPropagation?.();
  const root = view.el;
  const attrs = view.model.getAttributes?.() || {};
  const categoryType = attrs['data-category-type'] || '';
  const sidebar = root.querySelector('.cp-category-sidebar');
  if (sidebar) {
    sidebar.querySelectorAll('.cp-category-sidebar-item').forEach((i) => {
      const el = i as HTMLElement;
      el.classList.remove('active');
      el.style.background = 'transparent';
      el.style.borderLeftColor = 'transparent';
      el.style.color = 'var(--cp-theme-text-muted)';
      el.style.fontWeight = '400';
    });
    side.classList.add('active');
    side.style.background = '#fff';
    side.style.borderLeftColor = 'var(--cp-theme-primary)';
    side.style.color = 'var(--cp-theme-text-strong)';
    side.style.fontWeight = '600';
  }
  if (categoryType === 'level3-sidebar') {
    const sid = side.getAttribute('data-category-id');
    if (sid) {
      void renderLevel3SidebarMainForLevel2(root, parseInt(sid, 10));
    }
  }
}

/**
 * GrapesJS 分类组件插件
 */
export function polyvCategoryPlugin(editor: any) {
  // 定义分类根组件
  editor.DomComponents.addType('polyv-category', {
    isComponent(el: HTMLElement | undefined) {
      if (!el || typeof el.getAttribute !== 'function') return false;
      if (el.getAttribute('data-gjs-type') === 'polyv-category') return true;
      return el.classList?.contains(POLYV_CATEGORY_ROOT_CLASS) ?? false;
    },
    model: {
      defaults: {
        tagName: 'section',
        droppable: false,
        attributes: {
          class:
            'custom-page-preset-section cp-theme-block ' +
            POLYV_CATEGORY_ROOT_CLASS,
          'data-gjs-type': 'polyv-category',
          'data-category-type': 'level1-tabs',
          'data-category-id': ''
        },
        style: {
          padding: '16px',
          'background-color': 'var(--cp-theme-surface)',
          'border-radius': '12px'
        }
      },
      // 组件初始化时修正属性，确保从 HTML 恢复时保留原有 data-category-type
      init() {
        const attrs = this.getAttributes?.() || {};
        console.log('attrs', attrs);
        const htmlCategoryType = attrs['data-category-type'];
        const htmlCategoryId = attrs['data-category-id'];
        const htmlLevel2Id = attrs['data-category-level2-id'];
        const htmlLevel2Name = attrs['data-category-level2-name'];
        // 如果 HTML 中有值但与默认值不同，修正回来
        if (htmlCategoryType && htmlCategoryType !== 'level1-tabs') {
          this.addAttributes({ 'data-category-type': htmlCategoryType });
        }
        if (htmlCategoryId && htmlCategoryId !== '') {
          this.addAttributes({ 'data-category-id': htmlCategoryId });
        }
        if (htmlLevel2Id != null && htmlLevel2Id !== '') {
          this.addAttributes({
            'data-category-level2-id': String(htmlLevel2Id)
          });
        }
        if (htmlLevel2Name != null && htmlLevel2Name !== '') {
          this.addAttributes({
            'data-category-level2-name': String(htmlLevel2Name)
          });
        }
      }
    },
    view: {
      events: {
        click: 'onClick',
        dblclick: 'onDblclick'
      },
      onClick(this: any, e?: MouseEvent) {
        const target = e?.target as HTMLElement | undefined;
        const view = this as CategoryRootView;
        if (handlePolyvCategorySubitemClick(view, e, target)) return;
        if (handlePolyvCategoryLevel1TabClick(view, e, target)) return;
        if (handlePolyvCategoryLevel1GridCardClick(view, e, target)) return;
        if (handlePolyvCategoryLevel1ListItemClick(view, e, target)) return;
        handlePolyvCategorySidebarClick(view, e, target);
      },
      onDblclick(this: any, e?: MouseEvent) {
        const target = e?.target as HTMLElement;
        // 必须先判断：双击分类行内图片时交给 image 组件（素材弹窗），勿 stopPropagation
        if (target?.closest('.cp-category-icon')) {
          return;
        }

        e?.preventDefault?.();
        e?.stopPropagation?.();

        // 打开分类选择弹窗
        editor.runCommand('open-category-dialog', {
          component: this.model
        });
      }
    }
  });

  // 定义分类内容组件
  editor.DomComponents.addType('polyv-category-content', {
    isComponent(el: HTMLElement | undefined) {
      if (!el || typeof el.getAttribute !== 'function') return false;
      if (el.getAttribute('data-gjs-type') === 'polyv-category-content')
        return true;
      return el.classList?.contains(POLYV_CATEGORY_CONTENT_CLASS) ?? false;
    },
    model: {
      defaults() {
        return {
          tagName: 'section',
          droppable: false,
          attributes: {
            class:
              'custom-page-preset-section cp-theme-block ' +
              POLYV_CATEGORY_CONTENT_CLASS,
            'data-gjs-type': 'polyv-category-content',
            'data-content-type': 'video-list',
            'data-category-id': ''
          },
          style: {
            padding: '16px',
            'background-color': 'var(--cp-theme-surface)',
            'border-radius': '12px'
          }
        };
      }
    },
    view: {
      init(this: any) {
        const model = this.model;
        const ed = editor;
        const bindScroll = () => {
          const attrs = model.getAttributes?.() || {};
          if (attrs['data-content-type'] === 'video-list-tabs') {
            setupCpVideoListTabsInfiniteScrollInEditor(model, ed);
          }
        };
        requestAnimationFrame(bindScroll);
        this.listenTo?.(model, 'change:attributes', bindScroll);
      },
      events: {
        click: 'onClick',
        dblclick: 'onDblclick'
      },
      onClick(this: any, e?: MouseEvent) {
        const target = e?.target as HTMLElement | undefined;
        const view = this as CategoryContentView;
        if (handlePolyvCategoryContentTabClick(view, e, target, editor)) return;
        const videoItem = target?.closest?.('.cp-video-item') as
          | HTMLElement
          | undefined;
        if (videoItem) {
          e?.preventDefault?.();
          e?.stopPropagation?.();
          const vid = videoItem.getAttribute('data-video-id') || '';
          if (vid) {
            window.open(resolveEditorPlayerWatchUrl(vid), '_blank');
          }
          return;
        }
        const columnItem = target?.closest?.('.cp-column-item') as
          | HTMLElement
          | undefined;
        if (columnItem) {
          e?.preventDefault?.();
          e?.stopPropagation?.();
          const columnId = columnItem.getAttribute('data-column-id') || '';
          if (columnId) {
            window.open(resolveEditorColumnWatchUrl(columnId), '_blank');
          }
          return;
        }
      },
      onDblclick(this: any, e?: MouseEvent) {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        editor.runCommand('open-category-dialog', {
          component: this.model
        });
      }
    }
  });
}
