<template>
  <div class="album-collection">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <h2 class="album-header-title">{{ t('album_collection.title') }}</h2>
        </template>
        <template #actions>
          <cuplayer-button
            type="operate"
            :loading="listLoading"
            @click="fetchAlbumList"
          >
            {{ t('album_collection.refresh') }}
          </cuplayer-button>
          <cuplayer-button type="new" @click="addAlbum">
            {{ t('album_collection.add_album') }}
          </cuplayer-button>
        </template>
      </page-section-header>
      <div class="album-main">
        <div class="content">
          <plv-table :data="tableData" :show-header="true" class="album-table">
            <plv-table-column type="selection" width="55" />
            <!-- <plv-table-column prop="thumb" title="视频缩略图">
            <template #default="scope">
              <img
                :src="getVideoCover(scope.rowData.thumb)"
                alt="thumbnail"
                class="thumbnail"
              />
            </template>
          </plv-table-column> -->
            <plv-table-column
              prop="title"
              :title="t('album_collection.col_name')"
            />
            <plv-table-column
              prop="albumId"
              :title="t('album_collection.col_album_id')"
            />
            <plv-table-column
              prop="videoCount"
              :title="t('album_collection.col_video_count')"
            />
            <plv-table-column
              prop="date"
              :title="t('album_collection.col_time')"
            />
            <plv-table-column
              prop="actions"
              :title="t('album_collection.col_actions')"
              width="400"
            >
              <template #default="{ rowData }">
                <div class="action-buttons">
                  <cuplayer-button
                    link-btn
                    @click="goToContentSetting(rowData.albumId, 'content')"
                  >
                    {{ t('album_collection.content_settings') }}
                  </cuplayer-button>
                  <cuplayer-button
                    link-btn
                    @click="goToContentSetting(rowData.albumId, 'appearance')"
                  >
                    {{ t('album_collection.appearance_settings') }}
                  </cuplayer-button>
                  <cuplayer-button
                    link-btn
                    @click="previewAlbum(rowData.albumId)"
                  >
                    {{ t('album_collection.preview_page') }}
                  </cuplayer-button>
                  <cuplayer-button
                    link-btn
                    @click="handleQrcode(rowData.albumId)"
                  >
                    {{ t('album_collection.generate_qr') }}
                  </cuplayer-button>
                  <cuplayer-button
                    link-btn
                    type="delete"
                    @click="handleDeleteAlbum(rowData.albumId, rowData.title)"
                  >
                    {{ t('album_collection.delete') }}
                  </cuplayer-button>
                </div>
              </template>
            </plv-table-column>
          </plv-table>
        </div>
        <div class="footer">
          <p class="tips">
            <strong>{{ t('album_collection.tips_title') }}</strong>
            <br />
            {{ t('album_collection.tips_line1_prefix') }}
            <a
              :href="ALBUM_DEMO_HELP_URL"
              class="demo-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ t('album_collection.demo_link_text') }}
            </a>
            <br />
            {{ t('album_collection.tips_line2') }}
          </p>
          <div v-if="billingEnabled" class="footer-buttons">
            <cuplayer-button type="buy" @click="router.push('/solutions/plans')">
              {{ t('album_collection.upgrade_plan') }}
            </cuplayer-button>
            <cuplayer-button type="buy" @click="router.push('/solutions/plans')">
              {{ t('album_collection.buy_more_albums') }}
            </cuplayer-button>
          </div>
        </div>
      </div>
    </secure-page-panel>

    <!-- 新增专辑弹窗 -->
    <AddItemDialog
      v-model="albumDialog.visible"
      :title="t('album_collection.dialog_add_title')"
      :placeholder="t('album_collection.dialog_add_placeholder')"
      :confirm-text="t('album_collection.dialog_confirm')"
      :loading="loading"
      @confirm="handleAddAlbum"
    />

    <!-- 二维码 -->
    <plv-dialog
      v-model="qrcodeDialog"
      width="1100px"
      :title="t('album_collection.dialog_qr_title')"
    >
      <cuplayer-qr-code :url="qrcodeAlbumUrl"></cuplayer-qr-code>
    </plv-dialog>
  </div>
</template>

<script lang="ts" setup>
import { ref, getCurrentInstance, onMounted } from 'vue';
import { docsUrl } from '@/constants/brand';
import {
  Table as PlvTable,
  TableColumn as PlvTableColumn,
  Toast,
  Dialog as PlvDialog
} from '@polyv/polyv-ui/lib-admin';
import AddItemDialog from '@/components/AddItemDialog.vue';
import { plvConfirm } from '@/tools/components';
import {
  createAlbumApi,
  getAlbumList,
  deleteAlbumApi,
  type Album as ApiAlbum
} from '@/apis/album';
import { getVideoCover } from '@/tools/common';
import { getVideoInfoApi } from '@/apis/secure-video';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CuplayerQrCode from '@/pages/secure-video/qr-code/index.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import router from '@/router';
import { useI18n } from '@/intl/i18n';
import { storeToRefs } from 'pinia';
import { useDeployInfoStore } from '@/store/deploy-info';
import { buildAlbumShareUrl } from '@/utils/resolveWatchShareBaseUrl';

/** 专辑帮助文档：仅在配置了自有文档站（VITE_DOCS_URL）时展示 */
const ALBUM_DEMO_HELP_URL = docsUrl('help/help-videoalbum-list.html');

interface Album {
  thumb: string;
  title: string;
  albumId: string;
  videoCount: number;
  date: string;
}

const { proxy } = getCurrentInstance()!;
const { t, currentLang } = useI18n();
const { billingEnabled } = storeToRefs(useDeployInfoStore());

const tableData = ref<Album[]>([]);
const loading = ref(false);
const listLoading = ref(false);

// 专辑弹窗状态
const albumDialog = ref({
  visible: false
});

// 格式化日期
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleString(currentLang.value.replace('_', '-'), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// 获取专辑列表
const fetchAlbumList = async () => {
  try {
    listLoading.value = true;
    const response = await getAlbumList();
    if (response.albums) {
      // 将API返回的专辑数据转换为表格数据格式
      tableData.value = await Promise.all(
        response.albums.map(async (album: ApiAlbum) => {
          const ext = JSON.parse(album.ext);
          let videoImage = undefined;
          try {
            if (ext?.coverType === 'video') {
              const response = await getVideoInfoApi(ext?.coverContent || '');
              videoImage = response.videoInfo.ext.first_image;
            }
          } catch (error) {}
          return {
            coverType: ext?.coverType || 'image',
            thumb: videoImage || ext?.coverContent || '',
            title: album.title,
            albumId: album.albumId,
            videoCount: Number(album.videoCount) || 0,
            date: formatDate(album.createdTime)
          };
        })
      );
    }
  } catch (error) {
    // 获取专辑列表失败
    console.error('获取专辑列表失败:', error);
    Toast.error(
      t('album_collection.toast_fetch_failed', {
        reason: (error as Error)?.message ?? ''
      })
    );
  } finally {
    listLoading.value = false;
  }
};

// 页面加载时获取专辑列表
onMounted(() => {
  fetchAlbumList();
});

function goToContentSetting(albumId: string, tab: string) {
  proxy.$router.push({
    path: `/secure/album/${albumId}/content-setting`,
    query: { tab }
  });
}

function addAlbum() {
  albumDialog.value.visible = true;
}

async function handleAddAlbum(albumName: string) {
  if (!albumName) {
    Toast.warning(t('album_collection.toast_name_required'));
    return;
  }
  if (albumName.length > 30) {
    Toast.warning(t('album_collection.toast_name_max'));
    return;
  }

  try {
    loading.value = true;

    // 调用创建专辑API
    const response = await createAlbumApi({ title: albumName });

    Toast.success(t('album_collection.toast_create_ok'));

    // 关闭弹窗
    albumDialog.value.visible = false;

    // 创建成功后刷新列表
    await fetchAlbumList();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('创建专辑失败:', error);
    Toast.error(
      t('album_collection.toast_create_failed', {
        reason: (error as Error)?.message ?? ''
      })
    );
  } finally {
    loading.value = false;
  }
}

// 删除专辑
async function handleDeleteAlbum(albumId: string, albumTitle: string) {
  try {
    // 使用plv确认弹窗
    await plvConfirm({
      message: t('album_collection.confirm_delete', { name: albumTitle }),
      width: '400px'
    });

    // 调用删除API
    await deleteAlbumApi(albumId);

    Toast.success(t('album_collection.toast_delete_ok'));

    // 删除成功后刷新列表
    await fetchAlbumList();
  } catch (error: any) {
    if (error.isCancelBtn || error.isCloseIcon) {
      return;
    }
    Toast.error(t('album_collection.toast_delete_failed'));
  }
}

// 生成二维码
const qrcodeDialog = ref(false);
const qrcodeAlbumUrl = ref('');

const handleQrcode = async (albumId: string) => {
  qrcodeAlbumUrl.value = await buildAlbumShareUrl(albumId);
  qrcodeDialog.value = true;
};

async function previewAlbum(albumId: string) {
  window.open(await buildAlbumShareUrl(albumId));
}
</script>

<style lang="scss" scoped>
.album-collection {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.album-collection :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
}

.album-header-title {
  margin: 0;
  color: #475569;
  font-size: 18px;
  font-weight: 600;
  line-height: 25px;
}

.album-main {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.content {
  overflow: hidden;
  display: flex;
  flex-direction: column;

  .album-table {
    overflow-y: auto;

    :deep(thead tr) {
      height: 58px;
    }

    :deep(tbody tr) {
      height: 76px;
    }

    .thumbnail {
      width: 100px;
      height: 56px;
      object-fit: cover;
    }
  }
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 16px;

  :deep(.plv-button) {
    padding: 0;
    font-size: 12px;
    font-weight: 500;
  }
}

.footer {
  margin-top: 46px;

  .tips {
    font-size: 14px;
    color: #64748B;
    line-height: 22px;
    margin-bottom: 31px;

    strong {
      font-weight: 600;
    }

    .demo-link {
      color: #0F766E;
      text-decoration: none;
    }
  }

  .footer-buttons {
    display: flex;
    gap: 15px;

    :deep(.plv-button) {
      background-color: #C2410C;
      border-color: #C2410C;
      color: #FFFFFF;
    }
  }
}

.link-container {
  display: flex;
  justify-content: center;
  gap: 20px;
}

// 二维码对话框样式
.qr-code-dialog {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;

  .qr-code-img {
    width: 200px;
    height: 200px;
    background: #FFFFFF;
    border: 1px solid #F1F5F9;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto;
  }

  .qr-code-actions {
    display: flex;
    justify-content: center;
  }
}
</style>
