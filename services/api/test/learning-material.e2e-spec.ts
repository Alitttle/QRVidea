/**
 * PQYO-23574：专栏学习资料 e2e（真连 dev server，载体 = 仓内既有 test/jest-e2e.json）。
 *
 * 运行：
 *   E2E_COLUMN_RID=xxxx E2E_COLUMN_ID=1 E2E_MANAGE_TOKEN=xxxx \
 *   E2E_COLUMN_VID=xxxx [E2E_MATERIAL_IDS=m1,m2] [E2E_API_BASE=http://127.0.0.1:3010] \
 *   npm run test:e2e -- learning-material
 * 未设置 E2E_COLUMN_RID / E2E_MANAGE_TOKEN 时整组 skip
 * （测试数据由 TestRunner 按 docs/e2e-checklist.md 准备）。
 *
 * 契约来源：docs/execution-plan.md §4.3.1（管理端三接口）/ §4.3.2（观看端合并 +
 * 同路由按 token 分流）/ §4.3.3（force 语义）+ 根 CONTEXT.md D1 / D7 / D10 / D11。
 *
 * 路由口径（计划未逐字钉死 `:id` vs `:rid`，按本仓惯例）：
 * - `GET  /video-column/:rid/learning-materials?vid=`（OptionalManageAuthGuard，同路由按 token 分流）
 * - `POST /video-column/:id/learning-materials`（ManageAuthGuard，:id = 数字 columnId）
 * - `POST /video-column/:id/learning-material-enabled`（ManageAuthGuard）
 * 落地若与上不一致，需同步本文件并报主代理。
 *
 * 实现落地前为红。
 */
export {};

const BASE = process.env.E2E_API_BASE || 'http://127.0.0.1:3010';
const RID = process.env.E2E_COLUMN_RID || '';
const COLUMN_ID = process.env.E2E_COLUMN_ID || '';
const VID = process.env.E2E_COLUMN_VID || '';
const MANAGE_TOKEN = process.env.E2E_MANAGE_TOKEN || '';
const MATERIAL_IDS = (process.env.E2E_MATERIAL_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const enabled = Boolean(RID && MANAGE_TOKEN);
const d = enabled ? describe : describe.skip;

jest.setTimeout(20000);

const manageHeaders = () => ({
  'x-auth-token': MANAGE_TOKEN,
  'Content-Type': 'application/json',
});

const columnPath = COLUMN_ID || RID;

d('column learning material e2e (PQYO-23574)', () => {
  // 无论用例成败都复原开关为「显示」：用例中途断言失败时，内联复原会被跳过（第六轮踩过：专栏被留在 enabled=false）
  afterAll(async () => {
    if (!enabled) return;
    try {
      await fetch(
        `${BASE}/video-column/${columnPath}/learning-material-enabled`,
        {
          method: 'POST',
          headers: manageHeaders(),
          body: JSON.stringify({ enabled: true }),
        },
      );
    } catch {
      /* 复原失败不影响测试结论 */
    }
  });

  describe('管理端（§4.3.1）', () => {
    it('GET :rid/learning-materials 带 manage token → { enabled, list }，list 项含 invalid 布尔', async () => {
      const res = await fetch(`${BASE}/video-column/${RID}/learning-materials`, {
        headers: manageHeaders(),
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(typeof body.data?.enabled).toBe('boolean');
      expect(Array.isArray(body.data?.list)).toBe(true);
      for (const item of body.data.list) {
        expect(typeof item.materialId).toBe('string');
        expect(typeof item.sortOrder).toBe('number');
        expect(typeof item.invalid).toBe('boolean');
      }
    });

    it('POST :id/learning-material-enabled → 成功且回读一致（D10 默认显示）', async () => {
      const res = await fetch(
        `${BASE}/video-column/${columnPath}/learning-material-enabled`,
        {
          method: 'POST',
          headers: manageHeaders(),
          body: JSON.stringify({ enabled: false }),
        },
      );
      // Nest 对 POST 默认 201（控制器未标 @HttpCode(200)）
      expect(res.status).toBe(201);
      const body = (await res.json()) as any;
      expect(body.success).toBe(true);

      const readBack = await fetch(
        `${BASE}/video-column/${RID}/learning-materials`,
        { headers: manageHeaders() },
      );
      const readBody = (await readBack.json()) as any;
      expect(readBody.data.enabled).toBe(false);

      // 复原动作已移到 afterAll（断言失败也能复原，避免污染后续用例 / checklist）
    });

    it('POST :id/learning-materials 全量替换 → 返回最新 list 且按 sort_order 升序', async () => {
      if (MATERIAL_IDS.length < 2) return; // 需要至少 2 个测试素材
      const res = await fetch(`${BASE}/video-column/${columnPath}/learning-materials`, {
        method: 'POST',
        headers: manageHeaders(),
        body: JSON.stringify({ materialIds: MATERIAL_IDS }),
      });
      // Nest 对 POST 默认 201
      expect(res.status).toBe(201);
      const body = (await res.json()) as any;
      expect(body.success).toBe(true);
      const orders = body.data.list.map((i: any) => i.sortOrder);
      expect(orders).toEqual(
        [...orders].sort((a: number, b: number) => a - b),
      );
      expect(body.data.list.map((i: any) => i.materialId)).toEqual(
        MATERIAL_IDS,
      );
    });

    it('缺 x-auth-token → 403（ManageAuthGuard 无 token 时 return false）', async () => {
      const res = await fetch(
        `${BASE}/video-column/${columnPath}/learning-material-enabled`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: true }),
        },
      );
      // 本仓 ManageAuthGuard 无 token 时 `return false`，Nest 映射为 403（非 401）；与 material-replace.e2e-spec.ts 同口径
      expect(res.status).toBe(403);
    });
  });

  describe('观看端（§4.3.2 / D1 / D7）', () => {
    // 前置：上面的开关用例会把 enabled 置为 false，若不复原，本组用例拿到的是空列表 →
    // 项级/D7-3 断言会「零断言通过」（第五轮评审 R5-1 的假绿）。
    // 所以本组开始前显式把开关置回 true（afterAll 仅作兜底）。
    beforeAll(async () => {
      if (!enabled) return;
      await fetch(
        `${BASE}/video-column/${columnPath}/learning-material-enabled`,
        {
          method: 'POST',
          headers: manageHeaders(),
          body: JSON.stringify({ enabled: true }),
        },
      );
    });

    it('GET :rid/learning-materials 不带 token → 观看端结构，项含 source', async () => {
      const q = VID ? `?vid=${encodeURIComponent(VID)}` : '';
      const res = await fetch(`${BASE}/video-column/${RID}/learning-materials${q}`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(typeof body.data?.enabled).toBe('boolean');
      expect(Array.isArray(body.data?.list)).toBe(true);
      // 先断样本非空：否则下面的循环零断言通过（第五轮评审 R5-1 的假绿教训）
      // 前置数据：该专栏已配 ≥1 份学习资料（见 docs/e2e-checklist.md）
      expect(body.data.list.length).toBeGreaterThan(0);
      for (const item of body.data.list) {
        expect(['video', 'column']).toContain(item.source);
        // 观看端不下发 invalid 语义
        expect(item.invalid).toBeUndefined();
      }
    });

    it('vid 命中时 source=video 的条目排在最前（D7-3）', async () => {
      if (!VID) return;
      const res = await fetch(
        `${BASE}/video-column/${RID}/learning-materials?vid=${encodeURIComponent(VID)}`,
      );
      const body = (await res.json()) as any;
      const sources: string[] = body.data.list.map((i: any) => i.source);
      const firstColumnIdx = sources.indexOf('column');
      const videoIdxs = sources
        .map((s, i) => (s === 'video' ? i : -1))
        .filter((i) => i >= 0);
      // 硬断言（避免假绿）：该 vid 的合并结果必须同时含「视频自带 PDF」与「专栏资料」，
      // 否则本用例没有可比对象（前置数据见 docs/e2e-checklist.md：该视频已配视频自带 PDF + 专栏已配资料）
      expect(videoIdxs.length).toBeGreaterThan(0);
      expect(firstColumnIdx).toBeGreaterThan(-1);
      for (const i of videoIdxs) {
        expect(i).toBeLessThan(firstColumnIdx);
      }
    });

    it('vid 缺省 → 只返回专栏资料（专栏页无视频上下文，D9）', async () => {
      const res = await fetch(`${BASE}/video-column/${RID}/learning-materials`);
      const body = (await res.json()) as any;
      for (const item of body.data.list) {
        expect(item.source).toBe('column');
      }
    });
  });
});
