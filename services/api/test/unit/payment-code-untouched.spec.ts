/**
 * 红线守护测试 —— **支付相关代码一字不动**（Operator 2026-09-10 指令）
 *
 * 背景：`GET /payment/package-service-context`（PC 支付页在用，PQYO-20211）**不在本期范围**（D2）。
 * D16 统一 pendingPackage 口径时，第二轮的做法是给支付侧共用的
 * `src/resource-check/pending-package.util.ts` 加 `scope: 'main-info' | 'wait-open'` 参数——
 * 这在技术上「保持了支付行为不变」，但它**改动了支付代码与支付函数的签名**，
 * 一旦口径分支写错就会直接改到线上支付页的返回。Operator 判定：回退，改为
 * **新写一个独立函数**（`pending-package-main-info.util.ts` 的 `resolveMainInfoPendingPackage`），
 * main-info 与到期提醒共用新函数，支付侧文件回到 master 一字不差。
 *
 * 本文件把这条指令变成**可执行的红线**：
 *  ① `git diff --quiet master -- <支付侧两个文件>` 退出码必须是 0（= 与 master 一字不差）；
 *  ② 这两个文件的源码里不得出现 `scope` / `PendingPackageScope` / `wait-open` / `main-info`
 *     —— 防止将来又有人把「口径参数」塞回支付代码；
 *  ③ 支付侧的既有单测 `package-service-context.service.spec.ts` 同样必须是 master 版本
 *     —— 防止有人为了让支付代码改动变绿而偷偷放宽支付测试。
 *
 * 判据只跟 `master` 比，不跟上一轮比：master 是支付代码的唯一权威基线。
 */
import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const REPO_ROOT = join(__dirname, '..', '..');

/** 支付侧产品代码：本期必须与 master 一字不差 */
const PAYMENT_SOURCES = [
  'src/resource-check/pending-package.util.ts',
  'src/resource-check/package-service-context.service.ts',
];

/** 支付侧既有单测：同样不许改（改了就是在放宽红线） */
const PAYMENT_SPEC = 'src/resource-check/package-service-context.service.spec.ts';

/** 不许出现在支付代码里的字样（口径参数一旦回来，就会改到支付页行为） */
const FORBIDDEN_IN_PAYMENT_CODE: Array<{ name: string; pattern: RegExp }> = [
  { name: 'scope', pattern: /\bscope\b/i },
  { name: 'PendingPackageScope', pattern: /PendingPackageScope/ },
  { name: "'wait-open'", pattern: /wait-open/ },
  { name: "'main-info'", pattern: /main-info/ },
];

const run = (command: string): string =>
  execSync(command, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });

/** 基线：优先本地 master（本仓 worktree 从 master 切出），退回 origin/master */
const resolveBaseline = (): string => {
  for (const ref of ['master', 'origin/master']) {
    try {
      execSync(`git rev-parse --verify --quiet ${ref}^{commit}`, {
        cwd: REPO_ROOT,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      return ref;
    } catch {
      // 试下一个候选
    }
  }
  throw new Error(
    '找不到 master / origin/master 基线，无法验证「支付代码未被动」这条红线。' +
      '请在 polyv-cuplayer-node 的 DevWorktree 里跑本测试（需要能解析到 master ref）。',
  );
};

/**
 * 跑 `git diff --quiet <baseline> -- <files>`，返回退出码（0 = 一字不差，1 = 有差异）。
 * execSync 在非 0 退出时会抛异常，异常对象上带 status，这里把它翻译成退出码，
 * 并把真实 diff 放进错误信息，失败时能直接看到「谁动了支付代码的哪一行」。
 */
const diffExitCode = (baseline: string, files: string[]): number => {
  const command = `git diff --quiet ${baseline} -- ${files.join(' ')}`;
  try {
    execSync(command, { cwd: REPO_ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
    return 0;
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 1) {
      const detail = (() => {
        try {
          return run(`git diff ${baseline} -- ${files.join(' ')}`);
        } catch {
          return '(取 diff 失败)';
        }
      })();
      throw new Error(
        `红线被破坏：\`${command}\` 退出码 1（以下文件与 ${baseline} 不一致）。\n` +
          '支付相关代码本期一字不动（Operator 指令 / D2 支付不在范围内）。\n' +
          `修复方式：git checkout ${baseline} -- ${files.join(' ')}\n` +
          `--- 实际 diff ---\n${detail}`,
      );
    }
    // 128 之类：git 本身出错（不是「有差异」），原样抛出让用例失败
    throw error;
  }
};

const baseline = resolveBaseline();

describe(`支付代码红线：${PAYMENT_SOURCES.join(' , ')} 必须与 ${baseline} 一字不差`, () => {
  it('两个支付侧文件都还在（红线守护的对象没被删掉）', () => {
    for (const file of [...PAYMENT_SOURCES, PAYMENT_SPEC]) {
      expect({ file, exists: existsSync(join(REPO_ROOT, file)) }).toEqual({
        file,
        exists: true,
      });
    }
  });

  it(`git diff --quiet ${baseline} -- 支付侧两个源码文件 → 退出码 0`, () => {
    expect(diffExitCode(baseline, PAYMENT_SOURCES)).toBe(0);
  });

  it(`git diff --quiet ${baseline} -- 支付侧既有单测 → 退出码 0（不许放宽支付测试来迁就改动）`, () => {
    expect(diffExitCode(baseline, [PAYMENT_SPEC])).toBe(0);
  });

  describe('支付侧源码里不许出现口径参数（防止 scope 又被塞回去）', () => {
    for (const file of PAYMENT_SOURCES) {
      for (const forbidden of FORBIDDEN_IN_PAYMENT_CODE) {
        it(`${file} 不含 ${forbidden.name}`, () => {
          const source = readFileSync(join(REPO_ROOT, file), 'utf8');

          expect(source).not.toMatch(forbidden.pattern);
        });
      }
    }
  });

  it('支付侧的判定函数仍是 master 那个签名（第一个参数就是 records，没有多出口径参数）', () => {
    const utilSource = readFileSync(join(REPO_ROOT, PAYMENT_SOURCES[0]), 'utf8');

    expect(utilSource).toMatch(
      /export function resolvePendingPackageFromWaitOpenRecords\(\s*records:/,
    );
    // 口径参数不许以「第二个实参 / 默认值」的形式回来
    expect(utilSource).not.toMatch(
      /resolvePendingPackageFromWaitOpenRecords\([^)]*=[^)]*['"](?:main-info|wait-open)['"]/,
    );
    // main-info 的 packageName 口径不许渗进支付 util
    expect(utilSource).not.toMatch(/packageName/);
  });

  it('main-info 口径住在**独立**的新文件里（不是靠改支付代码实现的）', () => {
    const newUtilPath = join(
      REPO_ROOT,
      'src/resource-check/pending-package-main-info.util.ts',
    );

    expect(existsSync(newUtilPath)).toBe(true);
    expect(readFileSync(newUtilPath, 'utf8')).toMatch(
      /export function resolveMainInfoPendingPackage\(/,
    );
  });
});
