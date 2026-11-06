import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ChildUserLevel,
  canChildLoginToAdmin,
  canDeleteCustomPageOrColumn,
  filterSidebarNavForChild,
  isPathAllowedForChild,
  showStatisticsEntry,
} from '../src/utils/sub-account-nav.ts';
import type { MenuItem } from '../src/layout/components/app-nav-bar/nav-item';

const sampleNav: MenuItem[] = [
  { icon: '', activeIcon: '', path: '/secure/overview', title: '概览' },
  {
    icon: '',
    activeIcon: '',
    path: '/secure/custom-page',
    title: '超级二维码',
    children: [
      {
        icon: '',
        activeIcon: '',
        path: '/secure/custom-page/create',
        title: '创建'
      },
      {
        icon: '',
        activeIcon: '',
        path: '/secure/custom-page',
        title: '管理'
      }
    ]
  },
  {
    icon: '',
    activeIcon: '',
    path: '/secure',
    title: '视频',
    children: [
      { icon: '', activeIcon: '', path: '/secure/video', title: '视频' },
      {
        icon: '',
        activeIcon: '',
        path: '/secure/video-column',
        title: '专栏'
      },
      {
        icon: '',
        activeIcon: '',
        path: '/secure/video-recycle-bin',
        title: '回收站'
      }
    ]
  },
  {
    icon: '',
    activeIcon: '',
    path: '/account',
    title: '账号',
    children: [
      {
        icon: '',
        activeIcon: '',
        path: '/secure/sub-accounts',
        title: '子账号'
      },
      {
        icon: '',
        activeIcon: '',
        path: '/secure/change-password',
        title: '改密'
      }
    ]
  }
];

describe('sub-account-nav', () => {
  it('main account keeps full nav', () => {
    assert.equal(
      filterSidebarNavForChild(sampleNav, { isChild: 'N' }).length,
      sampleNav.length
    );
  });

  it('operator can open custom-page/column but not delete', () => {
    assert.equal(
      isPathAllowedForChild('/secure/custom-page', ChildUserLevel.OPERATOR),
      true
    );
    assert.equal(
      isPathAllowedForChild('/secure/video-column', ChildUserLevel.OPERATOR),
      true
    );
    assert.equal(
      isPathAllowedForChild('/secure/sub-accounts', ChildUserLevel.OPERATOR),
      false
    );
    assert.equal(canDeleteCustomPageOrColumn({ isChild: 'Y' }), false);
  });

  it('admin child has no custom-page/column', () => {
    assert.equal(
      isPathAllowedForChild(
        '/secure/custom-page',
        ChildUserLevel.ADMINISTRATOR
      ),
      false
    );
    const filtered = filterSidebarNavForChild(sampleNav, {
      isChild: 'Y',
      userlevel: ChildUserLevel.ADMINISTRATOR
    });
    assert.equal(
      filtered.some((i) => i.path === '/secure/custom-page'),
      false
    );
  });

  it('uploader only keeps change-password under account', () => {
    const filtered = filterSidebarNavForChild(sampleNav, {
      isChild: true,
      userlevel: ChildUserLevel.UPLOADER
    });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].children?.[0].path, '/secure/change-password');
  });

  it('editor can open video upload and category pages', () => {
    assert.equal(
      isPathAllowedForChild('/secure/upload', ChildUserLevel.EDITOR),
      true
    );
    assert.equal(
      isPathAllowedForChild('/secure/category', ChildUserLevel.EDITOR),
      true
    );
    assert.equal(
      isPathAllowedForChild('/secure/category-manage', ChildUserLevel.EDITOR),
      true
    );
    assert.equal(
      isPathAllowedForChild('/secure/sub-accounts', ChildUserLevel.EDITOR),
      false
    );
    assert.equal(
      isPathAllowedForChild('/secure/upload', ChildUserLevel.UPLOADER),
      false
    );
  });

  it('uploader/classifier/distributor/maintainer cannot login admin', () => {
    assert.equal(canChildLoginToAdmin(ChildUserLevel.UPLOADER), false);
    assert.equal(canChildLoginToAdmin(ChildUserLevel.CLASSFIER), false);
    assert.equal(canChildLoginToAdmin(ChildUserLevel.MAINTAINER), false);
    assert.equal(canChildLoginToAdmin(ChildUserLevel.DISTRIBUTOR), false);
    assert.equal(canChildLoginToAdmin(ChildUserLevel.OPERATOR), true);
    assert.equal(canChildLoginToAdmin(ChildUserLevel.EDITOR), true);
  });


  it('hides statistics when the child cannot open overview', () => {
    assert.equal(showStatisticsEntry({ isChild: 'N' }), true);
    assert.equal(showStatisticsEntry({}), true);
    assert.equal(
      showStatisticsEntry({
        isChild: 'Y',
        userlevel: ChildUserLevel.EDITOR
      }),
      false
    );
    assert.equal(
      showStatisticsEntry({
        isChild: 'Y',
        userlevel: ChildUserLevel.UPLOADER
      }),
      false
    );
    assert.equal(
      showStatisticsEntry({
        isChild: 'Y',
        userlevel: ChildUserLevel.OPERATOR
      }),
      true
    );
    assert.equal(
      showStatisticsEntry({
        isChild: 'Y',
        userlevel: ChildUserLevel.ADMINISTRATOR
      }),
      true
    );
  });
});
