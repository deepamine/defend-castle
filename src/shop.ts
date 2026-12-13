// 지도 화면의 상점(단계별 구매)과 기술 트리(가지마다 순서대로 한 번씩). 산 것은 모든 스테이지에 이어진다

import { t } from './content/texts';

export interface ShopItem {
  id: string;
  icon: string;
  name: string;
  desc: string;
  max: number; // 최대 단계, 0이면 제한 없음
  cost: (lv: number) => number; // lv는 이미 산 횟수
  army?: boolean; // 병사 탭에 보인다 (탑 자리, 마력)
}

export const SHOP: ShopItem[] = [
  { id: 'wall', icon: 'shop-wall', name: t('shop.items.wall.name'), desc: t('shop.items.wall.desc'), max: 6, cost: (lv) => 80 + lv * 70 },
  { id: 'cap', icon: 'shop-cap', name: t('shop.items.cap.name'), desc: t('shop.items.cap.desc'), max: 3, cost: (lv) => 90 + lv * 110, army: true },
  { id: 'capM', icon: 'shop-capM', name: t('shop.items.capM.name'), desc: t('shop.items.capM.desc'), max: 2, cost: (lv) => 120 + lv * 140, army: true },
  { id: 'arrow', icon: 'shop-arrow', name: t('shop.items.arrow.name'), desc: t('shop.items.arrow.desc'), max: 5, cost: (lv) => 80 + lv * 70, army: true },
  { id: 'spell', icon: 'shop-spell', name: t('shop.items.spell.name'), desc: t('shop.items.spell.desc'), max: 4, cost: (lv) => 90 + lv * 80, army: true },
  { id: 'greedy', icon: 'shop-greedy', name: t('shop.items.greedy.name'), desc: t('shop.items.greedy.desc'), max: 5, cost: (lv) => 100 + lv * 90 },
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
    name: t('tree.branches.throw'),
    color: '#ff9f43',
    nodes: [
      { id: 't1', icon: 'tree-t1', name: t('tree.nodes.t1.name'), desc: t('tree.nodes.t1.desc'), cost: 100 },
      { id: 't2', icon: 'tree-t2', name: t('tree.nodes.t2.name'), desc: t('tree.nodes.t2.desc'), cost: 200 },
      { id: 't3', icon: 'tree-t3', name: t('tree.nodes.t3.name'), desc: t('tree.nodes.t3.desc'), cost: 300 },
      { id: 't4', icon: 'tree-t4', name: t('tree.nodes.t4.name'), desc: t('tree.nodes.t4.desc'), cost: 420 },
    ],
  },
  {
    name: t('tree.branches.defense'),
    color: '#54a0ff',
    nodes: [
      { id: 'd1', icon: 'tree-d1', name: t('tree.nodes.d1.name'), desc: t('tree.nodes.d1.desc'), cost: 100 },
      { id: 'd2', icon: 'tree-d2', name: t('tree.nodes.d2.name'), desc: t('tree.nodes.d2.desc'), cost: 200 },
      { id: 'd3', icon: 'tree-d3', name: t('tree.nodes.d3.name'), desc: t('tree.nodes.d3.desc'), cost: 300 },
      { id: 'd4', icon: 'tree-d4', name: t('tree.nodes.d4.name'), desc: t('tree.nodes.d4.desc'), cost: 420 },
    ],
  },
  {
    name: t('tree.branches.allies'),
    color: '#a55eea',
    nodes: [
      { id: 'a1', icon: 'tree-a1', name: t('tree.nodes.a1.name'), desc: t('tree.nodes.a1.desc'), cost: 100 },
      { id: 'a2', icon: 'tree-a2', name: t('tree.nodes.a2.name'), desc: t('tree.nodes.a2.desc'), cost: 220 },
      { id: 'a3', icon: 'tree-a3', name: t('tree.nodes.a3.name'), desc: t('tree.nodes.a3.desc'), cost: 300 },
      { id: 'a4', icon: 'tree-a4', name: t('tree.nodes.a4.name'), desc: t('tree.nodes.a4.desc'), cost: 420 },
    ],
  },
];
