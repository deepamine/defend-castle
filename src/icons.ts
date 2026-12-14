import { spriteUrl, SpriteName } from './sprites';
// 화면 버튼과 HUD에 쓰는 작은 그림 아이콘 (이모지 대신). 24x24 SVG를 글자처럼 줄에 끼워 쓴다.
// 글(texts.ko.json)에서는 [[이름]]으로 넣는다. 예: "[[parts]] +{gold}"

// 2026-12-15 UI v6: 그림과 같은 세계의 네 색(먹, 종이, 종이 그늘, 올리브와 강철)만 쓴다. 놋쇠, 벽돌, 파랑, 초록, 빨강을 뺐다
const K = '#26302a'; // 먹 선
const BRASS = '#efe6d0', BRASS_D = '#8a8f86', BRICK = '#6b6f4a', BLUE = '#8a8f86', BLUE_L = '#e2d6b8';
const PAPER = '#efe6d0', STEEL = '#c9c6b6', STEEL_D = '#8a8f86', ORANGE = '#e2d6b8', RED = '#26302a', GREEN = '#6b6f4a';

const sw = `stroke="${K}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`;

export const ICONS: Record<string, string> = {
  // 별: 놋쇠
  star: `<path d="M12 2.5l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.1l-5.8 3.2 1.2-6.5L2.6 9.3l6.5-.8z" fill="${BRASS}" ${sw}/>`,
  // 부품: 육각 너트
  parts: `<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" fill="${BRASS}" ${sw}/><circle cx="12" cy="12" r="3.6" fill="${BRASS_D}" ${sw}/>`,
  // 설정: 스패너
  wrench: `<path d="M14.5 3.2a5 5 0 0 0-4.9 6.4L3.4 15.8a2 2 0 0 0 2.8 2.8l6.2-6.2a5 5 0 0 0 6.4-4.9l-3 1.6-2.3-.7-.7-2.3z" fill="${STEEL}" ${sw}/>`,
  sound: `<path d="M3.5 9h4l5-4v14l-5-4h-4z" fill="${PAPER}" ${sw}/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" ${sw}/>`,
  mute: `<path d="M3.5 9h4l5-4v14l-5-4h-4z" fill="${PAPER}" ${sw}/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="${RED}" stroke-width="2.4" stroke-linecap="round"/>`,
  // 도시락: 뚜껑과 보자기 매듭
  box: `<rect x="3" y="8" width="18" height="12" rx="2" fill="${BRICK}" ${sw}/><path d="M3 12h18" ${sw}/><path d="M12 8c-3-4-6-3-4 0M12 8c3-4 6-3 4 0" fill="${ORANGE}" ${sw}/>`,
  lock: `<rect x="5" y="10.5" width="14" height="10" rx="2" fill="${BRASS}" ${sw}/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" ${sw}/><circle cx="12" cy="15.5" r="1.5" fill="${K}"/>`,
  unlock: `<rect x="5" y="10.5" width="14" height="10" rx="2" fill="${BRASS}" ${sw}/><path d="M8 10.5V7.5a4 4 0 0 1 7.8-1.2" fill="none" ${sw}/><circle cx="12" cy="15.5" r="1.5" fill="${K}"/>`,
  // 보스: 붉은 눈 로봇 머리
  boss: `<path d="M12 2v3" ${sw}/><circle cx="12" cy="2.5" r="1.3" fill="${RED}"/><rect x="4" y="5" width="16" height="13" rx="3" fill="${STEEL_D}" ${sw}/><rect x="6.5" y="9" width="11" height="4" rx="2" fill="${K}"/><circle cx="9.5" cy="11" r="1.4" fill="${RED}"/><circle cx="14.5" cy="11" r="1.4" fill="${RED}"/><path d="M8 15.5h8M7 18v3M17 18v3" ${sw}/>`,
  // 수리점: 공구함
  shop: `<path d="M9 7V5h6v2" fill="none" ${sw}/><rect x="3" y="7" width="18" height="13" rx="2" fill="${BRICK}" ${sw}/><path d="M3 12h18" ${sw}/><rect x="10" y="10.5" width="4" height="3" fill="${BRASS}" ${sw}/>`,
  // 기술: 회로판
  tree: `<rect x="4" y="4" width="16" height="16" rx="2" fill="#2f6b4a" ${sw}/><path d="M8 8h4v4h4M8 16h3l2-4M16 16v-1" fill="none" stroke="${BRASS}" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="8" r="1.4" fill="${BRASS}"/><circle cx="8" cy="16" r="1.4" fill="${BRASS}"/><circle cx="16" cy="16" r="1.4" fill="${BRASS}"/>`,
  // 일꾼: 안전모
  army: `<path d="M4 15a8 8 0 0 1 16 0z" fill="${ORANGE}" ${sw}/><path d="M12 7v8" ${sw}/><rect x="2.5" y="15" width="19" height="3" rx="1.5" fill="${ORANGE}" ${sw}/>`,
  ad: `<rect x="3" y="5" width="18" height="12" rx="2" fill="${K}" ${sw}/><path d="M10 8.5v5l4.5-2.5z" fill="${PAPER}"/><path d="M8 20h8M12 17v3" ${sw}/>`,
  share: `<path d="M8 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2" fill="none" ${sw}/><path d="M12 15V3M8 6.5L12 3l4 3.5" fill="none" stroke="${BLUE}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  calendar: `<rect x="3.5" y="5" width="17" height="15" rx="2" fill="${PAPER}" ${sw}/><path d="M3.5 9.5h17" ${sw}/><rect x="3.5" y="5" width="17" height="4.5" fill="${BRICK}" ${sw}/><path d="M8 3v4M16 3v4" ${sw}/><circle cx="12" cy="14.5" r="2.4" fill="${BRASS}" ${sw}/>`,
  gift: `<rect x="4" y="10" width="16" height="10" fill="${BLUE}" ${sw}/><rect x="3" y="7" width="18" height="3.5" fill="${BLUE_L}" ${sw}/><path d="M12 7v13" stroke="${BRASS}" stroke-width="2.4"/><path d="M12 7c-2-4-6-3-4 0M12 7c2-4 6-3 4 0" fill="none" ${sw}/>`,
  clipboard: `<rect x="5" y="4" width="14" height="17" rx="2" fill="${PAPER}" ${sw}/><rect x="9" y="2.5" width="6" height="3.5" rx="1" fill="${BRASS}" ${sw}/><path d="M8 10h8M8 13.5h8M8 17h5" stroke="${STEEL_D}" stroke-width="1.6" stroke-linecap="round"/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="${BRASS}" ${sw}/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" fill="none" ${sw}/><path d="M12 14v3M8 20h8l-1-3H9z" fill="${BRASS_D}" ${sw}/>`,
  // 지원 장비
  crate: `<path d="M5 9c0-5 14-5 14 0z" fill="${PAPER}" ${sw}/><path d="M5 9l5 5M19 9l-5 5M12 9v5" ${sw}/><rect x="8" y="13" width="8" height="8" fill="${BRASS}" ${sw}/><path d="M8 13l8 8" stroke="${BRASS_D}" stroke-width="1.4"/>`,
  breath: `<circle cx="12" cy="12" r="9" fill="${BLUE_L}" ${sw}/><path d="M6.5 11c2-2 4 2 6 0s4-2 5 0M6.5 14.5c2-2 4 2 6 0s4-2 5 0" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>`,
  tide: `<path d="M2 9c2.5-2.5 5 2.5 7.5 0s5-2.5 7.5 0 4 2 5 1" fill="none" stroke="${BLUE}" stroke-width="2.4" stroke-linecap="round"/><path d="M2 15c2.5-2.5 5 2.5 7.5 0s5-2.5 7.5 0 4 2 5 1" fill="none" stroke="${BLUE_L}" stroke-width="2.4" stroke-linecap="round"/><path d="M2 20.5h20" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>`,
  // 카드, 상점, 기술 칸
  nail: `<path d="M5 19l9-9" stroke="${STEEL}" stroke-width="3" stroke-linecap="round"/><rect x="12" y="4" width="8" height="8" rx="1" transform="rotate(45 16 8)" fill="${STEEL_D}" ${sw}/>`,
  nailgun: `<path d="M3 8h14l3 3v3H9l-2 6H3l1-6H3z" fill="${ORANGE}" ${sw}/><path d="M20 12.5h2" ${sw}/>`,
  harpoon: `<path d="M3 21L18 6" stroke="${STEEL_D}" stroke-width="2.4" stroke-linecap="round"/><path d="M21 3l-6 1.5 4.5 4.5z" fill="${STEEL}" ${sw}/><path d="M15 9l-2.5-.5M15 9l.5 2.5" ${sw}/>`,
  arc: `<path d="M13 2L5 13h6l-2 9 9-12h-6z" fill="${BLUE_L}" ${sw}/>`,
  torch: `<path d="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 1-8z" fill="${ORANGE}" ${sw}/><rect x="10" y="17" width="4" height="5" fill="${STEEL_D}" ${sw}/>`,
  cool: `<path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" stroke="${BLUE_L}" stroke-width="2.6" stroke-linecap="round"/><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" stroke="${K}" stroke-width="0.8" stroke-linecap="round"/>`,
  battery: `<rect x="3" y="7" width="16" height="10" rx="2" fill="${PAPER}" ${sw}/><rect x="19" y="10" width="2.5" height="4" fill="${K}"/><rect x="5" y="9" width="7" height="6" fill="${GREEN}"/><path d="M14 9.5l-1.5 3h3l-1.5 3" fill="none" stroke="${ORANGE}" stroke-width="1.4"/>`,
  boom: `<path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z" fill="${ORANGE}" ${sw}/><circle cx="12" cy="12" r="3" fill="${BRASS}"/>`,
  magnet: `<path d="M5 4v8a7 7 0 0 0 14 0V4h-4.5v8a2.5 2.5 0 0 1-5 0V4z" fill="${RED}" ${sw}/><path d="M5 4h4.5v3H5zM14.5 4H19v3h-4.5z" fill="${STEEL}" ${sw}/>`,
  wire: `<path d="M2 9h20M2 15h20" stroke="${STEEL_D}" stroke-width="1.6"/><path d="M5 6l3 6-3 6M12 6l-3 6 3 6M19 6l-3 6 3 6" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  gloves: `<path d="M4 20v-8l1-5 2 .5V11l1-6 2 .5V11h1V20z" fill="${ORANGE}" ${sw}/><path d="M13 20v-9h1V5.5l2-.5 1 6V7.5l2-.5 1 5v8z" fill="${BRASS}" ${sw}/>`,
  hammer: `<path d="M13 9L4 18a1.5 1.5 0 0 0 2 2l9-9" fill="${BRASS_D}" ${sw}/><path d="M11 6l4-3 6 6-3 4z" fill="${STEEL}" ${sw}/>`,
  stairs: `<path d="M3 21V17h4v-4h4V9h4V5h6v16z" fill="${STEEL}" ${sw}/>`,
  hourglass: `<path d="M6 3h12M6 21h12M7 3c0 6 10 6 10 9s-10 3-10 9M17 3c0 6-10 6-10 9s10 3 10 9" fill="none" ${sw}/><path d="M9 19h6l-3-3z" fill="${BLUE_L}"/>`,
  gate: `<rect x="3" y="4" width="18" height="17" rx="1" fill="${BLUE}" ${sw}/><path d="M12 4v17M7.5 4v17M16.5 4v17M3 9h18" stroke="${K}" stroke-width="1.4"/><circle cx="13.5" cy="13" r="1" fill="${BRASS}"/>`,
  brick: `<rect x="2.5" y="5" width="19" height="14" fill="${BRICK}" ${sw}/><path d="M2.5 9.7h19M2.5 14.3h19M8 5v4.7M16 5v4.7M12 9.7v4.6M6 14.3V19M17 14.3V19" stroke="${K}" stroke-width="1.4"/>`,
  pot: `<path d="M4 10h16v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="${STEEL}" ${sw}/><path d="M3 10h18M9 7h6" ${sw}/><path d="M9 4c0 1.5 1 1.5 1 3M14 4c0 1.5 1 1.5 1 3" fill="none" stroke="${PAPER}" stroke-width="1.4" stroke-linecap="round"/>`,
  scope: `<circle cx="12" cy="12" r="8" fill="${PAPER}" ${sw}/><circle cx="12" cy="12" r="3" fill="${RED}" ${sw}/><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5" ${sw}/>`,
  rooftop: `<path d="M3 21V12h18v9z" fill="${BRICK}" ${sw}/><rect x="8" y="5" width="9" height="7" fill="${PAPER}" ${sw}/><rect x="10" y="7" width="3" height="3" fill="${BRASS}"/><path d="M6 5v7" ${sw}/>`,
  firenail: `<path d="M5 19l8-8" stroke="${STEEL}" stroke-width="3" stroke-linecap="round"/><path d="M15 3c2 2 6 4 4 8a4 4 0 0 1-7-3c1 1 2 1 2 0 0-2 0-3 1-5z" fill="${ORANGE}" ${sw}/>`,
  // 아이다: 파랗게 칠한 왼쪽 귀
  aida: `<circle cx="12" cy="11" r="7" fill="${PAPER}" ${sw}/><ellipse cx="4.8" cy="11" rx="1.8" ry="2.6" fill="${BLUE}" ${sw}/><circle cx="10" cy="10.5" r="1" fill="${K}"/><circle cx="14.5" cy="10.5" r="1" fill="${K}"/><path d="M5 20c2-2 12-2 14 0" fill="none" ${sw}/>`,
  hydraulic: `<rect x="4" y="3" width="6" height="12" rx="1" fill="${STEEL_D}" ${sw}/><rect x="5.5" y="15" width="3" height="6" fill="${STEEL}" ${sw}/><path d="M14 20l6-6M14 14h6v6" fill="none" stroke="${ORANGE}" stroke-width="2.2" stroke-linecap="round"/>`,
  roll: `<circle cx="10" cy="12" r="7" fill="${STEEL_D}" ${sw}/><path d="M10 5v14M3 12h14" stroke="${STEEL}" stroke-width="1.4"/><path d="M19 9h3M19.5 13h2.5M19 17h3" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>`,
  shock: `<path d="M3 20h18" ${sw}/><path d="M12 4l-2 6h4l-2 6" fill="none" stroke="${ORANGE}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 17a8 4 0 0 1 14 0" fill="none" stroke="${BLUE}" stroke-width="1.8"/>`,
  parts2: `<path d="M9 2.5l6.5 3.75v7.5L9 17.5l-6.5-3.75v-7.5z" fill="${BRASS}" ${sw}/><path d="M15 6.5l6.5 3.75v7.5L15 21.5l-6.5-3.75v-7.5z" fill="${BRASS}" ${sw}/><circle cx="15" cy="14" r="2.6" fill="${BRASS_D}" ${sw}/>`,
  chest: `<rect x="3" y="9" width="18" height="11" rx="1.5" fill="${BRASS_D}" ${sw}/><path d="M3 9a9 5 0 0 1 18 0" fill="${BRASS}" ${sw}/><rect x="10" y="11" width="4" height="4" fill="${STEEL}" ${sw}/>`,
  flag: `<path d="M5 21V3" ${sw}/><path d="M5 4h12l-3 4 3 4H5z" fill="${BLUE}" ${sw}/>`,
  medal: `<path d="M8 2h3l2 6h-3zM13 2h3l-2 6" fill="${BLUE}" ${sw}/><circle cx="12" cy="15" r="6" fill="${BRASS}" ${sw}/><path d="M12 11.5l1 2.2 2.3.2-1.8 1.5.6 2.3-2.1-1.3-2.1 1.3.6-2.3-1.8-1.5 2.3-.2z" fill="${BRASS_D}"/>`,
  robot: `<rect x="5" y="4" width="14" height="11" rx="2" fill="${BRASS}" ${sw}/><rect x="7.5" y="7" width="9" height="4" rx="2" fill="${K}"/><circle cx="12" cy="9" r="1.4" fill="${ORANGE}"/><path d="M8 15v5M16 15v5M5 20h6M13 20h6" ${sw}/>`,
  fist: `<path d="M5 11V7a1.5 1.5 0 0 1 3 0V6a1.5 1.5 0 0 1 3 0v0a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-7 7h-1a4 4 0 0 1-4-4v-3z" fill="${ORANGE}" ${sw}/>`,
  zero: `<circle cx="12" cy="12" r="9.5" fill="${BRASS}" ${sw}/><ellipse cx="12" cy="12" rx="3.6" ry="5.6" fill="none" stroke="${BRASS_D}" stroke-width="2.6"/>`,
};

// 그림 아이콘 (art/flat/ui/icons.png 를 자른 것). 있으면 SVG 대신 쓴다
const PIC: Record<string, string> = {
  gift: 'ui-ic-gift', clipboard: 'ui-ic-clipboard', trophy: 'ui-ic-trophy', calendar: 'ui-ic-calendar', shop: 'ui-ic-shop',
  tree: 'ui-ic-tree', parts: 'ui-ic-parts', star: 'ui-ic-star', box: 'ui-ic-box', sound: 'ui-ic-sound', mute: 'ui-ic-sound',
  wrench: 'ui-ic-wrench', zap: 'ui-ic-zap',
};

// icons6, icons-extra 칸 이름이 아이콘 이름과 다른 것
const V6_ALIAS: Record<string, string> = { box: 'lunch' };

export function icon(name: string, cls = '') {
  // PIC 에 없으면 같은 이름의 그림(tree-t1, shop-wall, booster-hp, power-meteor 등)을 찾는다
  // 새 아이콘 시트(art/flat/ui6/icons6.png)가 오면 그것을 먼저 쓴다
  // 도시락은 icons6 의 공구함 닮은 칸 대신 셋째 묶음의 두 단 도시락통(icons-extra)을 쓴다
  const v6 = spriteUrl(`ui6-ic-${V6_ALIAS[name] ?? name}` as SpriteName);
  if (v6) return `<img class="ico pic ${cls}" src="${v6}" alt="" aria-hidden="true">`;
  const pic = spriteUrl((PIC[name] ?? name) as SpriteName);
  if (pic) return `<img class="ico pic ${name === 'mute' ? 'off' : ''} ${cls}" src="${pic}" alt="" aria-hidden="true">`;
  const body = ICONS[name];
  if (!body) return '';
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

// 글 안의 [[이름]]을 아이콘으로 바꾼다
export const withIcons = (s: string) => s.replace(/\[\[(\w+)\]\]/g, (m, k) => (ICONS[k] || PIC[k] || spriteUrl(k as SpriteName) ? icon(k) : m));
// 캔버스나 공유 문구처럼 그림을 못 넣는 곳에서는 지운다
export const stripIcons = (s: string) => s.replace(/\[\[\w+\]\]\s?/g, '');
