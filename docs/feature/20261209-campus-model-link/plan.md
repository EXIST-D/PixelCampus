# 校园 3D 模型入口实施计划

| 项 | 内容 |
|---|---|
| 状态 | 已完成（2026-12-09，未部署） |
| 对应需求 | [spec.md](spec.md) |

入口由 `ProfilePanel` 的学生证弹窗渲染。使用标准 HTML 链接打开用户指定的模型页，缩略图复用游戏现有的小地图。布局使用该弹窗专属的样式。涉及 TypeScript、DOM、CSS、Vitest 和 Chromium 浏览器验证。

## 1. 锁定显示范围和跳转地址

- [x] 新增 `tests/integration/profile-campus-link.test.ts`。使用 happy-dom 和虚构学生证，模拟头像点击、关闭面板和打开另一位同学的资料卡。

```ts
// @vitest-environment happy-dom
import type Phaser from 'phaser';
import type { NetClient } from '@/net/client';
import type { Profile } from '@/shared/profile';
import { ProfilePanel } from '@/ui/ProfilePanel';
import { SocialUi } from '@/ui/SocialUi';
import { expect, it, vi } from 'vitest';

vi.mock('@/ui/sprites', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/ui/sprites')>(),
  drawPortrait: vi.fn(),
}));

it('只在打开自己的学生证后显示校园模型外链', () => {
  document.body.innerHTML = '<div id="hud"></div>';
  const textures = {} as Phaser.Textures.TextureManager;
  const profile: Profile = {
    v: 1, name: '测试同学', look: 0, gender: 'm', college: '测试学院',
    major: '测试专业', year: 2025, motto: '', cardNo: '1111111111',
  };
  const panel = new ProfilePanel(textures, profile, vi.fn());
  const visibleLink = () => document.querySelector<HTMLAnchorElement>(
    '.screen:not(.hidden) a[href*="twin.suyu.ink"]',
  );

  expect(visibleLink()).toBeNull();
  document.querySelector<HTMLElement>('#profile-chip')!.click();
  const link = visibleLink();
  expect(link).not.toBeNull();
  expect(link?.textContent).toContain('校园 3D 模型');
  expect(link?.href).toBe('https://twin.suyu.ink/model-v2/?echo=1&panel=mine');
  expect(link?.target).toBe('_blank');
  expect(link?.relList.contains('noopener')).toBe(true);
  expect(link?.relList.contains('noreferrer')).toBe(true);
  expect(link?.querySelector('img')?.getAttribute('src')).toBe('assets/generated/minimap.webp');

  // Phaser 会在窗口层捕获 Enter。聚焦链接时应保留浏览器的原生激活。
  const captureEnter = (event: KeyboardEvent) => { if (event.key === 'Enter') event.preventDefault(); };
  window.addEventListener('keydown', captureEnter);
  try {
    expect(link!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))).toBe(true);
  } finally {
    window.removeEventListener('keydown', captureEnter);
  }

  panel.close();
  expect(visibleLink()).toBeNull();
  const net = { status: 'offline', onStatus: vi.fn(), whois: vi.fn(), handlers: {} } as unknown as NetClient;
  const social = new SocialUi(net, textures, vi.fn());
  const other = { ...profile, uid: 10002, name: '另一位同学' };
  social.showPlayer(other.uid);
  net.handlers.whois?.(other.uid, other, 'none');
  expect(document.querySelector('.screen:not(.hidden) .card')?.textContent).toContain(other.name);
  expect(visibleLink()).toBeNull();
});
```

- [x] 运行 `npm test -- tests/integration/profile-campus-link.test.ts`。实现前应在展开自己的学生证后找不到链接。

## 2. 接入学生证弹窗

- [x] 在 `src/ui/ProfilePanel.ts` 引入 `G`（来自 `@/core/paths`）。将 `wrap` 的类名设为 `card-wrap profile-card-wrap`，用下面的代码替换现有 `wrap.append(this.card.el, btns, credit)`。

```ts
const campus = el('a', 'profile-campus-link');
campus.href = 'https://twin.suyu.ink/model-v2/?echo=1&panel=mine';
campus.target = '_blank';
campus.rel = 'noopener noreferrer';
// Phaser 会捕获 Enter，聚焦链接时保留浏览器原生跳转。
campus.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.stopPropagation(); });
const preview = el('img');
preview.src = `${G}/minimap.webp`;
preview.loading = 'lazy';
preview.alt = '';
const label = el('span', 'profile-campus-label', '校园 3D 模型');
label.append(el('span', 'profile-campus-hint', '在新标签页打开 ↗'));
campus.append(preview, label);
const row = el('div', 'profile-card-row');
row.append(this.card.el, campus);
wrap.append(row, btns, credit);
```

- [x] 在 `src/ui/styles/02-profile-chat.css` 的 `.card-wrap` 后添加专用样式。默认纵向堆叠，卡片自身用横排图文。宽度达到 600px 时，学生证与入口左右排列，入口内部为上下图文。在原有窄屏间距外预留卡片阴影的空间。

```css
.profile-card-wrap { width: min(560px, 100%); }
.profile-card-row { width: min(300px, 100%); display: flex; flex-direction: column; gap: 14px; }
.profile-card-row > .card { width: min(300px, 100%); }
.profile-campus-link { box-sizing: border-box; min-width: 0; min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 8px; background: var(--paper); color: var(--ink); border: 3px solid var(--wood); box-shadow: 0 3px 0 var(--wood-d); text-decoration: none; }
.profile-campus-link:hover, .profile-campus-link:focus-visible { background: var(--paper-d); }
.profile-campus-link:focus-visible { outline: 3px solid #8fd05a; outline-offset: 3px; }
.profile-campus-link img { display: block; flex: none; width: 72px; aspect-ratio: 11 / 8.5; object-fit: cover; background: var(--paper-d); image-rendering: pixelated; }
.profile-campus-label { font-weight: bold; }
.profile-campus-hint { display: block; font-size: 12px; font-weight: normal; }
@media (min-width: 600px) {
  .profile-card-row { width: min(500px, 100%); flex-direction: row; align-items: center; gap: 16px; }
  .profile-card-row > .card { flex: none; }
  .profile-campus-link { flex: 1; flex-direction: column; align-items: stretch; }
  .profile-campus-link img { width: 100%; }
}
```

- [x] 重跑 `npm test -- tests/integration/profile-campus-link.test.ts`，确认通过。若工作区仍保存 Mac 依赖，在独立的 Linux 验证副本用 `npm ci` 安装锁定依赖。

## 3. 浏览器验收与收尾

- [x] 桌面 Chromium 在 1280 × 800 下打开 `/?offline`，从头像和 C 键分别打开学生证。检查小卡位于右侧、缩略图加载、按 Esc 和「关闭」均可收起。用 Tab、Enter 和鼠标点击分别确认新页面首个导航包含正确的两个参数，原游戏页保持打开。开启网络记录，检查打开学生证本身没有向模型站发请求。
- [x] 用 320 × 640 窄屏及 667 × 375 触屏横屏检查缩略图、链接和原有按钮。确认弹窗没有横向滚动，关闭按钮可达。用联机测试客户端或前面的 DOM 回归检查他人资料卡。
- [x] 运行 `npm run typecheck`、`npm run build` 和 `npm test -- --maxWorkers=4 --testTimeout=30000`。若验证副本没有地图资源，先运行 `npm run assets`。记录实际测试范围和结果。
- [x] 更新 `docs/FEATURES.md`、`docs/CHANGELOG.md` 和本功能状态。发布按既有客户端发布流程进行，回滚时恢复上一版客户端。该功能没有协议、路由、存档或生成资源格式的变更。

## 验证结果

- 类型检查和生产构建通过。组合测试 123 个文件，1,356 项通过，零跳过。
- Chromium 实测 1280 × 800 桌面、320 × 640 触屏竖屏、667 × 375 触屏横屏。鼠标、触屏与 Tab / Enter 均可打开原始目标地址。
