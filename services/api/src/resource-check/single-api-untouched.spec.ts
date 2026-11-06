/**
 * 🔴 红线守护 —— `resource-check` 里**既有单个版**方法一字未动（计划 §11.2 / CONTEXT.md D20）
 *
 * 原文（§11.2）：
 *   > ⚠️ **不得改动既有单个版方法**（`getResourceItemState` / `getSpaceItemState` /
 *   > `getFlowItemState` / `getResourceItemStateWithCache`）的行为——`main-info` 与上传前
 *   > `space-check` 都在用。
 *
 * 为什么要用「与 master 逐字比对」而不是只跑行为测试：
 *  批量能力（§11.2）是**新增**方法，它与单个版共用一批私有实现（`resolveResourceItemState` /
 *  `resolveLegacyResourceItemState` / `getPcsSnapshotResState` / `getTodayChange` /
 *  `getResourceItemStateVO` / `determineState` / `convertFromUser`）。
 *  一旦为了批量去「顺手统一」这些私有实现，单个版的行为就会**静默漂移**——
 *  而单个版正被 `GET /secure/uploadvideo_v2/main-info`（用量页）与上传前 `space-check`
 *  （拦超额上传）使用，漂移会直接改到线上客户看到的数字。
 *
 * 判据与 `test/unit/payment-code-untouched.spec.ts` 同风格：只跟 **master** 比，不跟上一轮比。
 * 比对粒度是**方法体**（不是整个文件）：新增批量方法、改 import、加注释都允许，
 * 只要这些既有方法的方法体（空白归一后）与 master 一致即可。
 *
 * 失败时怎么办：**不要改本测试去适应**，按任务书要求报主代理（这属于「产品代码改了既有行为」）。
 */
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';

const REPO_ROOT = join(__dirname, '..', '..');
const TARGET_FILE = 'src/resource-check/user-resource-available-service.ts';

/** §11.2 点名的四个公开方法（硬红线：一个都不许动） */
const PUBLIC_SINGLE_APIS = [
  'getResourceItemState',
  'getSpaceItemState',
  'getFlowItemState',
  'getResourceItemStateWithCache',
];

/** 单个版依赖的私有实现（批量路径与它共用 → 改了就是静默改行为） */
const SHARED_PRIVATE_HELPERS = [
  'resolveResourceItemState',
  'resolveLegacyResourceItemState',
  'getPcsSnapshotResState',
  'getTodayChange',
  'getResourceItemStateVO',
  'determineState',
  'convertFromUser',
  'getLegacyAvailable',
  'getLegacyTotal',
  'ensureUserId',
];

/** 在字符串/注释之外做分隔符配对，返回匹配到的结束下标 */
const matchDelimiter = (
  source: string,
  start: number,
  open: string,
  close: string,
): number => {
  let depth = 0;
  let index = start;
  let quote: string | null = null;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (quote) {
      if (char === '\\') {
        index += 2;
        continue;
      }
      if (char === quote) {
        quote = null;
      }
      index += 1;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      index += 1;
      continue;
    }
    if (char === '/' && next === '/') {
      const lineEnd = source.indexOf('\n', index);
      index = lineEnd < 0 ? source.length : lineEnd + 1;
      continue;
    }
    if (char === '/' && next === '*') {
      const blockEnd = source.indexOf('*/', index);
      index = blockEnd < 0 ? source.length : blockEnd + 2;
      continue;
    }
    if (char === open) {
      depth += 1;
    } else if (char === close) {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
    index += 1;
  }
  return -1;
};

/**
 * 取出某个方法的方法体（`{...}` 全段）。
 * 只认「行首（可带 private/async 等修饰符）+ 方法名 + (」的声明位置，
 * 所以 `this.getResourceItemState(...)` 这种调用点不会被误认成声明。
 */
const extractMethodBody = (source: string, methodName: string): string | null => {
  const pattern = new RegExp(
    `(?:^|\\n)[ \\t]*(?:private[ \\t]+|protected[ \\t]+|public[ \\t]+)?(?:static[ \\t]+)?(?:async[ \\t]+)?${methodName}[ \\t]*\\(`,
    'g',
  );
  let matched: RegExpExecArray | null;
  while ((matched = pattern.exec(source)) !== null) {
    const parenStart = matched.index + matched[0].length - 1;
    const parenEnd = matchDelimiter(source, parenStart, '(', ')');
    if (parenEnd < 0) {
      continue;
    }
    const bodyStart = source.indexOf('{', parenEnd);
    if (bodyStart < 0) {
      continue;
    }
    const bodyEnd = matchDelimiter(source, bodyStart, '{', '}');
    if (bodyEnd < 0) {
      continue;
    }
    return source.slice(bodyStart, bodyEnd + 1);
  }
  return null;
};

/** 空白归一：只抓语义变化，不因 prettier 重排版误报 */
const normalize = (body: string): string => body.replace(/\s+/g, ' ').trim();

const readBaseline = (): string => {
  for (const ref of ['master', 'origin/master']) {
    try {
      return execSync(`git show ${ref}:${TARGET_FILE}`, {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch {
      // 试下一个候选
    }
  }
  throw new Error(
    `找不到 master / origin/master 里的 ${TARGET_FILE}，无法验证「单个版未被动」这条红线。` +
      '请在 polyv-cuplayer-node 的 DevWorktree 里跑本测试。',
  );
};

const currentSource = readFileSync(join(REPO_ROOT, TARGET_FILE), 'utf8');
const baselineSource = readBaseline();

describe(`🔴 单个版红线：${TARGET_FILE} 的既有方法必须与 master 逐字一致`, () => {
  describe('§11.2 点名的四个公开方法', () => {
    for (const methodName of PUBLIC_SINGLE_APIS) {
      it(`${methodName} 的方法体与 master 一致（main-info / 上传前 space-check 在用）`, () => {
        const baselineBody = extractMethodBody(baselineSource, methodName);
        const currentBody = extractMethodBody(currentSource, methodName);

        expect({ 方法: methodName, master里有: !!baselineBody }).toEqual({
          方法: methodName,
          master里有: true,
        });
        expect({ 方法: methodName, 当前分支里有: !!currentBody }).toEqual({
          方法: methodName,
          当前分支里有: true,
        });
        expect(normalize(currentBody as string)).toBe(
          normalize(baselineBody as string),
        );
      });
    }
  });

  describe('单个版共用的私有实现（改它 = 静默改单个版行为）', () => {
    for (const methodName of SHARED_PRIVATE_HELPERS) {
      it(`${methodName} 的方法体与 master 一致`, () => {
        const baselineBody = extractMethodBody(baselineSource, methodName);
        const currentBody = extractMethodBody(currentSource, methodName);

        if (!baselineBody) {
          // master 里没有这个私有方法（说明它本来就是本轮新增的）→ 不属于红线对象
          return;
        }
        expect({ 方法: methodName, 当前分支里有: !!currentBody }).toEqual({
          方法: methodName,
          当前分支里有: true,
        });
        expect(normalize(currentBody as string)).toBe(normalize(baselineBody));
      });
    }
  });

  it('批量能力是**新增**方法，不是把单个版改造成批量（四个公开方法仍在，且仍是 public）', () => {
    for (const methodName of PUBLIC_SINGLE_APIS) {
      const declaration = currentSource.match(
        new RegExp(`(?:^|\\n)[ \\t]*(private|protected)[ \\t]+(?:async[ \\t]+)?${methodName}[ \\t]*\\(`),
      );
      expect({ 方法: methodName, 被降级为私有: !!declaration }).toEqual({
        方法: methodName,
        被降级为私有: false,
      });
    }
  });

  it('单个版仍走「单个 customerId」的 PCS 接口（行为级守护见 user-resource-available-service.batch.spec.ts）', () => {
    const singleBody = extractMethodBody(currentSource, 'getPcsSnapshotResState') ?? '';

    expect(singleBody).toMatch(/getResourceItemStateWithRetry/);
    expect(singleBody).not.toMatch(/getMultiResourceItemStateDetail/);
  });
});
