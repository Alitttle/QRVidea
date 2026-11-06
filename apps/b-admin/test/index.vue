<template>
  <div v-loading="loading" class="p-user-system">
    <!-- 表格筛选器 -->
    <select-filter
      ref="filter"
      @search="search"
      @filter-change="(evt) => (searchParams = evt)"
    />

    <div class="p-user-system__container">
      <!-- 表格上方操作栏 -->
      <div class="p-user-system__select">
        <div>
          <plv-button
            class="plv-mr-16"
            size="medium"
            type="operate"
            :value="$t('userList.importData')"
            @click="openImportDataDialog"
          />
          <plv-button
            class="plv-mr-16"
            size="medium"
            type="operate"
            :value="$t('userList.exportList')"
            @click="exportList"
          />
        </div>
        <div class="p-user-system__custom-btn" @click="openCustomListDialog">
          <plv-icon icon="uncollapse" class="p-user-system__custom-btn__icon" />
          <span>{{ $t('userList.customList') }}</span>
        </div>
      </div>

      <!-- 表格主体 -->
      <plv-table
        ref="userTable"
        class="p-user-system__table"
        :row-key="(rowData) => rowData.viewerUnionId"
        :data-source.sync="dataSource"
        :empty-text="emptyText"
        use-custom-column
        column-local-record-key="user-list-table-column"
        :custom-column-group="customColumnGroup"
        :collapse-color="false"
        bottom-sticky
        @pageDataChange="getData"
      >
        <plv-table-column
          width="48px"
          :title="$t('userList.select')"
          type="multiple"
          fixed="left"
          :multiple-value.sync="orderSn"
        />

        <plv-table-column
          :title="$t('userList.wechatNick')"
          prop="wxNickName"
          min-width="202px"
        >
          <template slot-scope="{ rowData }">
            <div
              class="p-user-system__table-user-info plv-flex-row plv-flex-vertical-center"
              @click="checkDetail(rowData.viewerUnionId)"
            >
              <template v-if="rowData.wxNickName">
                <img
                  :src="rowData.wxAvatar || viewerPng"
                  width="28"
                  height="28"
                  style="border-radius: 50%; margin-right: 12px"
                />
                <div class="plv-text-singleline">{{ rowData.wxNickName }}</div>
              </template>
              <template v-else>-</template>
            </div>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.workWechatInfo')"
          prop="qwNickname"
          min-width="202px"
        >
          <template slot-scope="{ rowData }">
            <div class="plv-flex-row plv-flex-vertical-center">
              <template v-if="rowData.qwNickname">
                <img
                  :src="rowData.qwAvatar || viewerPng"
                  width="28"
                  height="28"
                  style="border-radius: 50%; margin-right: 12px"
                />
                <div class="plv-text-singleline">{{ rowData.qwNickname }}</div>
              </template>
              <template v-else>-</template>
            </div>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.userInfo')"
          prop="viewerUnionId"
          width="230px"
        >
          <template slot-scope="{ rowData }">
            <div class="plv-flex-row plv-flex-vertical-center">
              <img
                :src="rowData.wxAvatar || viewerPng"
                width="28"
                height="28"
                style="border-radius: 50%; margin-right: 12px"
              />
              <div
                class="p-user-system__table-user-info"
                @click="checkDetail(rowData.viewerUnionId)"
              >
                <plv-tooltip
                  :content="String(rowData.nickname)"
                  visible-on-text-overflow
                  theme="dark"
                  :disabled="!rowData.nickname"
                >
                  <div class="plv-text-singleline">
                    {{ rowData.nickname || '-' }}
                  </div>
                </plv-tooltip>
                <plv-tooltip
                  :content="String(rowData.viewerUnionId)"
                  visible-on-text-overflow
                  theme="dark"
                  :disabled="!rowData.viewerUnionId"
                >
                  <div class="plv--sub-text-container">
                    <span class="plv-sub-text">ID:</span>
                    <span class="plv-text-singleline plv-sub-text">
                      {{ `${rowData.viewerUnionId}` || '-' }}
                    </span>
                    <IconIcCopy
                      class="plv-copy-icon__ctrl"
                      size="12"
                      color="#969BA5"
                      @click.stop="copyId(rowData.viewerUnionId)"
                    />
                  </div>
                </plv-tooltip>
              </div>
            </div>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.wechatOpenId')"
          prop="wxOpenId"
          min-width="176px"
        >
          <template slot-scope="{ rowData }">
            <plv-tooltip
              :content="String(rowData.wxOpenId)"
              visible-on-text-overflow
              theme="dark"
              :disabled="!rowData.wxOpenId"
            >
              <div class="plv-text-multiline">
                {{ rowData.wxOpenId || '-' }}
              </div>
            </plv-tooltip>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.phone')"
          prop="mobile"
          min-width="128px"
        >
          <template slot-scope="{ rowData }">
            {{ rowData.mobile || '-' }}
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userSystem.filterForm.externalViewerId')"
          prop="externalViewerId"
          min-width="176px"
        >
          <template slot-scope="{ rowData }">
            {{ rowData.externalViewerId || '-' }}
          </template>
        </plv-table-column>

        <plv-table-column title="UnionID" prop="wxUnionId" min-width="176px">
          <template slot-scope="{ rowData }">
            <plv-tooltip
              :content="String(rowData.wxUnionId)"
              visible-on-text-overflow
              theme="dark"
              :disabled="!rowData.wxUnionId"
            >
              <div class="plv-text-multiline">
                {{ rowData.wxUnionId || '-' }}
              </div>
            </plv-tooltip>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.registerTime')"
          prop="createTime"
          min-width="132px"
        >
          <template slot-scope="{ rowData }">
            {{ rowData.createTime | formatDate('yyyy-MM-dd HH:mm') }}
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userSystem.filterForm.status')"
          prop="status"
          min-width="132px"
        >
          <template slot-scope="{ rowData }">
            <div class="c-user-list__status-cell">
              <span
                class="c-user-list__status-dot"
                :class="{
                  'c-user-list__status-dot--normal':
                    rowData.status === 'NORMAL',
                  'c-user-list__status-dot--forbidden':
                    rowData.status === 'FORBIDDEN'
                }"
              ></span>
              {{
                rowData.status === 'NORMAL'
                  ? $t('userSystem.filterForm.statusNormal')
                  : $t('userSystem.filterForm.statusForbidden')
              }}
            </div>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.name')"
          prop="name"
          width="116px"
        >
          <template slot-scope="{ rowData }">
            <plv-tooltip
              :content="String(rowData.name)"
              visible-on-text-overflow
              theme="dark"
              :disabled="!rowData.name"
            >
              <div class="plv-text-multiline">{{ rowData.name || '-' }}</div>
            </plv-tooltip>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.lastestPhone')"
          prop="lastCollectMobile"
          min-width="154px"
          :header-tips="$t('userList.lastestPhoneTips')"
          header-tips-icon="question-circle"
          :header-tips-options="{
            theme: 'dark',
            style: 'font-size: 16px; margin-left: 4px'
          }"
        >
          <template slot-scope="{ rowData }">
            <plv-tooltip
              :content="String(rowData.lastCollectMobile)"
              visible-on-text-overflow
              theme="dark"
              :disabled="!rowData.lastCollectMobile"
            >
              <div class="plv-text-multiline">
                {{ rowData.lastCollectMobile || '-' }}
              </div>
            </plv-tooltip>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.email')"
          prop="email"
          min-width="154px"
        >
          <template slot-scope="{ rowData }">
            <plv-tooltip
              :content="String(rowData.email)"
              visible-on-text-overflow
              theme="dark"
              :disabled="!rowData.email"
            >
              <div class="plv-text-multiline">{{ rowData.email || '-' }}</div>
            </plv-tooltip>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.area')"
          prop="area"
          min-width="140px"
        >
          <template slot-scope="{ rowData }">
            <plv-tooltip
              :content="String(rowData.area)"
              visible-on-text-overflow
              theme="dark"
              :disabled="!rowData.area"
            >
              <div class="plv-text-multiline">{{ rowData.area || '-' }}</div>
            </plv-tooltip>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.recentIP')"
          prop="latestAccessIp"
          min-width="136px"
        >
          <template slot-scope="{ rowData }">
            <plv-tooltip
              :content="String(rowData.latestAccessIp)"
              visible-on-text-overflow
              theme="dark"
              :disabled="!rowData.latestAccessIp"
            >
              <div class="plv-text-multiline">
                {{ rowData.latestAccessIp || '-' }}
              </div>
            </plv-tooltip>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.deviceModel')"
          prop="device"
          min-width="136px"
        >
          <template slot-scope="{ rowData }">
            {{ rowData.device || '-' }}
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.userSource')"
          prop="source"
          min-width="132px"
        >
          <template slot-scope="{ rowData }">
            {{ rowData.source || '-' }}
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.watchDuration')"
          prop="watchDuration"
          min-width="140px"
        >
          <template slot-scope="{ rowData }">
            <span v-if="rowData.watchDuration >= 3600">
              {{
                Math.floor(rowData.watchDuration / 3600) +
                $t('userList.hour') +
                Math.floor((rowData.watchDuration % 3600) / 60) +
                $t('userList.minute') +
                (rowData.watchDuration % 60) +
                $t('userList.second')
              }}
            </span>
            <span v-else-if="rowData.watchDuration >= 60">
              {{
                Math.floor(rowData.watchDuration / 60) +
                $t('userList.minute') +
                (rowData.watchDuration % 60) +
                $t('userList.second')
              }}
            </span>
            <span v-else>
              {{
                rowData.watchDuration != 0
                  ? rowData.watchDuration + $t('userList.second')
                  : '0'
              }}
            </span>
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.channelWatch')"
          prop="watchChannelCount"
          min-width="104px"
        >
          <template slot-scope="{ rowData }">
            {{ rowData.watchChannelCount || '-' }}
          </template>
        </plv-table-column>

        <plv-table-column
          :title="$t('userList.tags')"
          prop="labelNames"
          min-width="212px"
        >
          <template slot-scope="{ rowData }">
            <div v-if="!rowData.labelNames">-</div>
            <div v-else class="p-user-system__table__label">
              <plv-tooltip
                v-for="(label, idx) in rowData.labelNames.slice(0, 2)"
                :key="idx"
                :content="label"
                visible-on-text-overflow
                theme="dark"
              >
                <plv-tag
                  class="p-user-system__table__label__item"
                  :class="{
                    'p-user-system__table__label__item--line2': isLabelLenOver8(
                      rowData.labelNames
                    )
                  }"
                >
                  {{ label }}
                </plv-tag>
              </plv-tooltip>
              <plv-tag
                v-if="rowData.labelNames.length > 2"
                class="p-user-system__table__label__item p-user-system__table__label__count"
              >
                {{
                  $t('userList.total') +
                  getLabelCount(rowData.labelNames) +
                  $t('userList.item')
                }}
              </plv-tag>
            </div>
          </template>
        </plv-table-column>

        <!-- 右侧操作栏 -->
        <plv-table-column
          key="operation"
          :title="$t('common.operate')"
          fixed="right"
          width="132px"
          type="operation"
        >
          <template slot-scope="scope">
            <plv-button
              class="plv-mr-16 plv-text-nowrap"
              link-btn
              @click="openAssociateLabelDialog(scope.rowData.viewerUnionId)"
            >
              {{ $t('userList.addTag') }}
            </plv-button>
            <plv-button
              class="plv-text-nowrap"
              link-btn
              @click="checkDetail(scope.rowData.viewerUnionId)"
            >
              {{ $t('userList.view') }}
            </plv-button>
          </template>
        </plv-table-column>

        <template #bottomLeft>
          <div class="p-user-system__table__bottom-left">
            <span>{{ $t('userList.selected') }} {{ orderSn.length }}</span>

            <plv-button
              size="medium"
              type="operate"
              :value="$t('userList.addTag')"
              :disabled="orderSn.length === 0"
              @click="setLabel"
            />

            <plv-dropdown
              v-if="!isSubAccountLogin"
              @command="handleDisableUser"
            >
              <plv-button
                class="p-user-system__table__disable-user"
                size="medium"
                type="operate"
              >
                <span>{{ $t('userList.disableUserLabel') }}</span>
                <plv-icon icon="arrow-down" />
              </plv-button>

              <plv-dropdown-menu slot="dropdown">
                <plv-dropdown-item
                  v-if="searchParams.status !== 'FORBIDDEN'"
                  command="FORBIDDEN"
                >
                  {{ $t('userList.disableUser') }}
                </plv-dropdown-item>
                <plv-dropdown-item
                  v-if="searchParams.status !== 'NORMAL'"
                  command="NORMAL"
                >
                  {{ $t('userList.enableUser') }}
                </plv-dropdown-item>
              </plv-dropdown-menu>
            </plv-dropdown>
          </div>
        </template>
      </plv-table>
    </div>

    <!-- 添加标签弹窗 -->
    <associate-label-dialog
      ref="associateLabelDialog"
      :get-list="getLabelList"
      :add-label="addLabel"
      @save="associateLabel"
    />

    <!-- 导入数据弹窗 -->
    <import-data-dialog ref="importDataDialog" @refresh="getData" />

    <!-- 用户设置弹窗 -->
    <!-- <user-setting-dialog ref="userSettingDialog" /> -->
  </div>
</template>

<script>
import { dataExportMixin } from '@/mixins/data-export';
import SelectFilter from './components/select-filter.vue';
import AssociateLabelDialog from '@/components/associate-label-dialog';
import { getSourceText, customColumnGroup } from './list-options';
import ImportDataDialog from './components/import-data-dialog.vue';
// import UserSettingDialog from '../user-setting/index.vue';
import debounce from 'lodash/debounce';
import viewerPng from '@/assets/images/default-avatar.png';
import { IconIcCopy } from '@/components/Icons/map';
import { subAccountRuleMixin } from '@/mixins/sub-account/mixin';

export default {
  components: {
    SelectFilter,
    AssociateLabelDialog,
    ImportDataDialog,
    IconIcCopy
    // UserSettingDialog,
  },

  mixins: [dataExportMixin, subAccountRuleMixin],

  data() {
    return {
      list: [],
      pageSize: 10,
      orderSn: [],
      loading: false,
      tagDialogVisible: false,
      selectLabels: [],

      searchParams: {},

      dataSource: {
        contents: [],
        pageNumber: 1,
        pageSize: 10,
        totalItems: 0
      },
      customColumnGroup
    };
  },

  computed: {
    viewerPng() {
      return viewerPng;
    },

    emptyText() {
      return this.dataSource.totalItems >= 10000
        ? this.$t('userList.overflowTips')
        : this.$t('67a39834582ad99a');
    },
    // 列表分页项
    listPaginationLayout() {
      return ['prev', 'pager', 'next', 'total', 'sizes', 'jumper'];
    }
  },
  created() {
    this.checkColumnKey();
  },

  async mounted() {
    await this.getData();

    if (this.$route.query.autoOpenSetting === 'Y') {
      this.openUserSettingDialog();
    }
  },

  methods: {
    // 默认选中列
    checkColumnKey() {
      const columnKey = localStorage.getItem('user-list-table-column');
      if (!columnKey) {
        localStorage.setItem(
          'user-list-table-column',
          JSON.stringify([
            'multiple',
            'wxNickName',
            'qwNickname',
            'viewerUnionId',
            'mobile',
            'createTime',
            'status',
            'name',
            'lastCollectMobile',
            'email',
            'area',
            'latestAccessIp',
            'device',
            'source',
            'watchDuration',
            'watchChannelCount',
            'labelNames',
            'operation'
          ])
        );
      }
    },
    async copyId(id) {
      await navigator.clipboard.writeText(id);
      this.$toast.success(this.$t('copySuccess'));
    },
    async getData() {
      this.loading = true;
      const params =
        Object.keys(this.searchParams).length === 0
          ? this.$refs.filter.getParams()
          : Object.assign({}, this.searchParams);

      try {
        if (params.labelIds) {
          params.labelIds = params.labelIds.join(',');
        }

        // 上一次接口请求超出10000条时，不请求接口，并提示使用导出功能
        if (this.dataSource.pageSize * this.dataSource.pageNumber > 10000) {
          this.dataSource.contents = [];
          return;
        }

        const ret = await this.$store.dispatch('userSystem/getUserList', {
          ...params,
          needPage: true,
          pageSize: this.dataSource.pageSize,
          pageNumber: this.dataSource.pageNumber
        });

        ret.contents.forEach((item) => {
          item.source = getSourceText(item.source);
        });

        this.dataSource = {
          contents: ret.contents,
          pageNumber: ret.pageNumber,
          pageSize: ret.pageSize,
          // totalItems: ret.totalItems,
          // 后端那边最多只支持10000条，大于10000条数据时，设置多1条数据，用于显示多一页
          totalItems: ret.totalItems >= 10000 ? 10001 : ret.totalItems
        };
      } catch (error) {
        console.error(error);
      } finally {
        this.loading = false;
      }
    },

    search: debounce(
      async function (params) {
        this.searchParams = params;
        this.orderSn = [];
        this.dataSource.pageNumber = 1;
        await this.getData();
      },
      500,
      { leading: true, trailing: false }
    ),

    exportList() {
      this.asyncDownload(this.exportUserSystemList, () => {
        return this.$store.dispatch('userSystem/exportUserList', {
          ...this.searchParams,
          exportAll: true
        });
      });
    },

    checkDetail(id) {
      this.$router.push(`/user-system/user-list/user-detail?id=${id}`);
    },

    setLabel() {
      if (this.orderSn.length > 9999) {
        this.$toast.warning(this.$t('userList.settingTips'));
        return;
      }
      this.openAssociateLabelDialog();
    },

    openCustomListDialog() {
      this.$refs.userTable.openCustomColumn();
    },

    openAssociateLabelDialog(viewerUnionId) {
      const userIds = viewerUnionId ? [viewerUnionId] : this.orderSn;
      this.$refs.associateLabelDialog.show({ id: userIds });
    },

    async getLabelList(pageNumber = 0, pageSize = 10, keyword) {
      const ret = await this.$store.dispatch('userSystem/getlabelList', {
        label: keyword,
        needPage: true,
        pageNumber,
        pageSize
      });
      if (ret.contents) {
        ret.contents.forEach((item) => {
          item.name = item.label;
        });
      }
      return ret;
    },

    async associateLabel({ id, list }) {
      try {
        await this.$store.dispatch('userSystem/setLabelForUser', {
          viewerUnionIds: id,
          labelIds: list
        });
      } catch (error) {
        console.warn(error);
        this.$toast.warning('关联标签失败');
        return;
      }
      this.$refs.associateLabelDialog.close();
      this.$toast.success(this.$t('userList.addTagTips'));
      this.getData();
    },

    async addLabel(label) {
      return await this.$store.dispatch('userSystem/addLabel', {
        label
      });
    },

    async setLabelResult() {
      if (this.selectLabels.length === 0) {
        this.$toast.warning(this.$t('userList.selectTagTips'));
        return;
      }
      await this.$store.dispatch('userSystem/setLabelForUser', {
        labelIds: this.selectLabels,
        viewerUnionIds: this.orderSn
      });
      this.$toast.success(this.$t('userList.addTagTips'));
      this.tagDialogVisible = false;
    },

    async getOptionsCallback(config, callback) {
      try {
        const ret = await this.$store.dispatch('userSystem/getlabelList', {
          label: config.labelName,
          needPage: true,
          pageNumber: config.pageNumber,
          pageSize: config.pageSize
        });
        ret.contents = ret.contents.map((item) => {
          return {
            label: item.label,
            value: item.id
          };
        });
        callback(undefined, ret);
      } catch (error) {
        callback(error);
      }
    },

    openImportDataDialog() {
      const params =
        Object.keys(this.searchParams).length === 0
          ? this.$refs.filter.getParams()
          : Object.assign({}, this.searchParams);

      if (params.labelIds) {
        params.labelIds = params.labelIds.join(',');
      }
      this.$refs.importDataDialog.open(params);
    },

    getLabelCount(labels) {
      if (!labels?.length) return 0;
      return labels.length;
    },

    isLabelLenOver8(labels) {
      if (!labels?.length) return false;
      const len = labels
        .slice(0, 2)
        .reduce((acc, curr) => acc + curr.length, 0);
      return labels.length > 2 && len > 8;
    },

    openUserSettingDialog() {
      this.$router.push({
        path: '/user-system/user-operation/user-settings'
      });
    },

    async handleDisableUser(status) {
      if (this.orderSn.length > 9999) {
        this.$toast.warning(this.$t('userList.settingTips'));
        return;
      }

      if (this.orderSn.length === 0) {
        this.$toast.warning(this.$t('userList.selectUserTips'));
        return;
      }

      await this.$store.dispatch('userSystem/updateUserStatus', {
        viewerUnionIds: this.orderSn,
        status
      });

      this.$toast.success(
        status === 'FORBIDDEN'
          ? this.$t('userList.disableUserTips')
          : this.$t('userList.enableUserTips')
      );
      this.getData();
      this.orderSn = [];
    }
  }
};
</script>

<style lang="scss">
.p-user-system__select {
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;

  .plv-admin-icon-uncollapse {
    font-size: 24px;
  }

  .plv-select {
    opacity: 0;
    top: -36px;
  }

  .plv-button {
    vertical-align: middle;
  }
}

.p-user-system__custom-btn {
  display: flex;
  align-items: center;
  height: 32px;
  color: #4e5969;
  font-size: 14px;
  cursor: pointer;
}

.p-user-system__custom-btn__icon {
  font-size: 18px;
  display: flex;
  margin-right: 4px;
}

.p-user-system__table {
  .plv-table-header {
    .plv-table-header__th {
      background-color: #f2f3f5;
      font-size: 14px;
      font-weight: 500;
      color: #4e5969;
    }
  }

  .plv-table-body.plv-table-body--collapse tr[row-type='even'] {
    background-color: #f9fafd;
  }

  .plv-table-body .plv-table-body__td .plv-table-body__td__cell {
    color: #1d2129;
    font-family: 'PingFang SC';
  }

  .plv-table-header__th__cell--tips {
    display: flex;
    align-items: center;
  }
}

.p-user-system__table__label {
  overflow: hidden;
  max-height: 52px;
}

.p-user-system__table__label__item {
  height: 20px;
  line-height: 20px;
  border-radius: 2px;
  padding: 1px 6px;
  background: #f2f3f5;
  border-color: #f2f3f5;
  color: #545c6b;
  font-size: 12px;
  margin: 6px 6px 0 0;
  border: none;
  max-width: 106px;
  display: inline-block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;

  &:first-child {
    margin-top: 0;
  }
}

.p-user-system__table__label__count {
  margin-top: 0;
  margin-right: 0;
  max-width: 68px;
}

.p-user-system__table__label__item--line2 {
  margin-top: 0;
}

.p-user-system__table__bottom-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.p-user-system__table__disable-user {
  display: flex;
  align-items: center;
  padding-right: 8px !important;

  .plv-icon {
    font-size: 24px;
  }
}

.plv--sub-text-container {
  display: flex;
  align-items: center;
  margin-top: 4px;
}

// 单行超出。。。
.plv-text-singleline {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  text-overflow: ellipsis;
  -webkit-line-clamp: 1;
  overflow: hidden;
  width: 118px;
}

.plv-sub-text {
  color: #969ba5;
  font-size: 12px;
  margin-right: 4px;
}

.c-user-list__status-cell {
  display: flex;
  align-items: center;
}

.c-user-list__status-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 8px;

  &.c-user-list__status-dot--normal {
    background-color: #3f76fc;
  }

  &.c-user-list__status-dot--forbidden {
    background-color: #ff6264;
  }
}

.p-user-system {
  position: relative;
}

.p-user-system__table__bottom-left {
  padding-left: 16px;
}

.plv-copy-icon__ctrl {
  display: none;
}

.p-user-system__table-user-info {
  cursor: pointer;
}

.p-user-system__table-user-info:hover {
  .plv-copy-icon__ctrl {
    display: block !important;
    cursor: pointer;
  }
}
</style>
