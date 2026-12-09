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
