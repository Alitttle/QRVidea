/**
 * PQYO-22908 需求3：专栏防录屏 e2e（真连 dev server，载体 = 仓内既有 test/jest-e2e.json）。
 * 运行：E2E_COLUMN_RID=xxxx E2E_COLUMN_VID=xxxx [E2E_API_BASE=http://127.0.0.1:3010]
 *       npm run test:e2e -- column-anti-record
 * 未设置 E2E_COLUMN_RID 时整组 skip（测试数据由 TestRunner 按 docs/e2e-checklist.md 准备）。
 *
 * 契约来源：docs/execution-plan.md §2.3 / §2.4 + §6 验收路径。
 */
export {};

const BASE = process.env.E2E_API_BASE || 'http://127.0.0.1:3010';
const RID = process.env.E2E_COLUMN_RID || '';
const VID = process.env.E2E_COLUMN_VID || '';
const TOKEN = process.env.E2E_VIEWER_TOKEN || '';
const NICKNAME = process.env.E2E_NICKNAME || 'e2e观众';

const enabled = Boolean(RID && VID);
const d = enabled ? describe : describe.skip;

jest.setTimeout(20000);

const v1Code = (id: string) =>
  encodeURIComponent(JSON.stringify({ v: 1, rid: RID, id }));

d('column anti-record e2e (PQYO-22908 需求3)', () => {
  it('GET /video-column/:rid 带出 antiRecord（enabled 布尔）', async () => {
    const res = await fetch(`${BASE}/video-column/${RID}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.data).toBeDefined();
    expect(typeof body.data.antiRecord?.enabled).toBe('boolean');
  });

  it('GET /video-column/:rid/videos 视频项带 antiRecordEnabled 布尔', async () => {
    const res = await fetch(`${BASE}/video-column/${RID}/videos?page=1&pageSize=5`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(Array.isArray(body.data.list)).toBe(true);
    for (const item of body.data.list) {
      expect(typeof item.antiRecordEnabled).toBe('boolean');
    }
  });

  it('validUrl 旧昵称载荷：status 恒为 1（回归护栏）', async () => {
    const url = `${BASE}/video/marquee/validate?vid=${VID}&verificationcode=${encodeURIComponent(
      NICKNAME,
    )}&code=${encodeURIComponent(NICKNAME)}`;
    const res = await fetch(url);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.status).toBe(1);
    expect(['on', 'off']).toContain(body.show);
  });

  it('validUrl v:1 专栏上下文载荷：status 恒为 1；专栏开启则 show=on', async () => {
    const detail = await (await fetch(`${BASE}/video-column/${RID}`)).json() as any;
    const columnEnabled = Boolean(detail?.data?.antiRecord?.enabled);

    const url = `${BASE}/video/marquee/validate?vid=${VID}&code=${v1Code(
      NICKNAME,
    )}`;
    const res = await fetch(url);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.status).toBe(1);
    if (columnEnabled) {
      expect(body.show).toBe('on');
    }
  });

  it('预取接口缺 token → 401', async () => {
    const res = await fetch(
      `${BASE}/video-column/${RID}/anti-record-identity`,
    );
    expect(res.status).toBe(401);
  });

  it('预取接口带 token → 200 且 identity 为字符串', async () => {
    if (!TOKEN) return; // 无登录 token 时由 checklist 人工验证
    const res = await fetch(
      `${BASE}/video-column/${RID}/anti-record-identity`,
      { headers: { 'x-auth-token': TOKEN } },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(typeof body.data.identity).toBe('string');
  });
});
