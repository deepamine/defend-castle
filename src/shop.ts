// 웨이브 사이 상점(반복 구매)과 기술 트리(가지마다 순서대로 한 번씩)

export interface ShopItem {
  id: string;
  icon: string;
  name: string;
  desc: string;
  max: number; // 최대 단계, 0이면 제한 없음
  cost: (lv: number) => number; // lv는 이미 산 횟수
}

export const SHOP: ShopItem[] = [
  { id: 'repair', icon: '🔧', name: '성 수리', desc: '성 체력 30 회복', max: 0, cost: () => 25 },
  { id: 'wall', icon: '🧱', name: '성벽 보강', desc: '최대 체력 +25 (그만큼 회복)', max: 4, cost: (lv) => 60 + lv * 40 },
  { id: 'cap', icon: '🏰', name: '탑 증축', desc: '양쪽 탑 아군 정원 +1', max: 3, cost: (lv) => 70 + lv * 50 },
  { id: 'arrow', icon: '🎯', name: '강한 화살', desc: '화살 피해 +30%', max: 3, cost: (lv) => 60 + lv * 45 },
];

export interface SkillNode {
  id: string;
  icon: string;
  name: string;
  desc: string;
  cost: number;
}

export interface Branch {
  name: string;
  color: string;
  nodes: SkillNode[];
}

export const TREE: Branch[] = [
  {
    name: '투척',
    color: '#ff9f43',
    nodes: [
      { id: 't1', icon: '💪', name: '강한 팔', desc: '던지는 힘 +15%, 낙하 피해 +20%', cost: 50 },
      { id: 't2', icon: '🎳', name: '볼링공', desc: '던진 적끼리 부딪힐 때 피해 1.5배', cost: 100 },
      { id: 't3', icon: '🦾', name: '괴력', desc: '중갑병도 높이 들어 던질 수 있음', cost: 150 },
      { id: 't4', icon: '🌋', name: '지진 착지', desc: '세게 떨어지면 주변 적에게 충격파', cost: 210 },
    ],
  },
  {
    name: '성 방어',
    color: '#54a0ff',
    nodes: [
      { id: 'd1', icon: '🪨', name: '돌벽', desc: '성이 받는 피해 -15%', cost: 50 },
      { id: 'd2', icon: '🛠️', name: '자동 수리', desc: '웨이브 중 초당 체력 0.2 회복', cost: 100 },
      { id: 'd3', icon: '🫕', name: '끓는 기름', desc: '성벽에 붙은 적에게 초당 피해 8', cost: 150 },
      { id: 'd4', icon: '🏯', name: '철옹성', desc: '최대 체력 +40, 받는 피해 -15%', cost: 210 },
    ],
  },
  {
    name: '아군과 마법',
    color: '#a55eea',
    nodes: [
      { id: 'a1', icon: '🏹', name: '명사수', desc: '궁수 연사 속도 +30%', cost: 50 },
      { id: 'a2', icon: '🔮', name: '마법사 탑', desc: '가운데 망루에 적을 넣으면 마법사(1명)', cost: 110 },
      { id: 'a3', icon: '🔥', name: '불화살', desc: '화살이 맞은 자리에 작은 폭발', cost: 150 },
      { id: 'a4', icon: '🧙', name: '대마법사', desc: '마법사 정원 2명, 마법 피해 1.5배', cost: 210 },
    ],
  },
];
