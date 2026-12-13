// 화면에 나오는 모든 글. 글은 texts.ko.json 에서만 고친다 (edit.html 편집기로도 고칠 수 있다).
// {n} 같은 자리는 게임이 숫자나 이름으로 채운다. [[parts]] 같은 자리는 작은 그림 아이콘이 된다.
// 주소에 ?texts=preview 가 있으면 편집기가 localStorage 에 둔 고친 글을 먼저 쓴다 (미리보기).

import base from './texts.ko.json';
import { withIcons } from '../icons';

export const OVERRIDE_KEY = 'textOverrides';

type Tree = { [k: string]: string | Tree };

// { a: { b: '글' } } -> { 'a.b': '글' }
export function flatten(tree: Tree, pre = '', out: Record<string, string> = {}) {
  for (const [k, v] of Object.entries(tree)) {
    if (typeof v === 'string') out[pre + k] = v;
    else flatten(v, `${pre}${k}.`, out);
  }
  return out;
}

export const BASE = flatten(base as Tree);

let over: Record<string, string> = {};
try {
  if (new URLSearchParams(location.search).get('texts') === 'preview') over = JSON.parse(localStorage.getItem(OVERRIDE_KEY) || '{}');
} catch {
  // 저장소를 못 쓰면 기본 글
}

// 적 조직 이름은 world.foe 한 곳에만 둔다. 다른 글은 {foe} 로 부른다
const FOE = () => over['world.foe'] ?? BASE['world.foe'] ?? '';

export function t(key: string, vars?: Record<string, string | number>): string {
  let s = over[key] ?? BASE[key] ?? key;
  if (s.includes('{foe}')) s = s.replace(/\{foe\}/g, FOE());
  // [[이름]]은 작은 그림 아이콘 (src/icons.ts)
  return withIcons(vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);
}

// index.html 의 data-t, data-t-aria 칸을 채운다
export function fillStatic(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => (el.innerHTML = t(el.dataset.t!)));
  root.querySelectorAll<HTMLElement>('[data-t-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.tAria!)));
  document.title = t('game.name');
}
