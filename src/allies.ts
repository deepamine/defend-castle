// 성 위 아군 종류. 지도 상점의 병사 탭에서 고용하면 모든 스테이지를 그 병사들과 시작한다.
// 성 안에 적을 떨어뜨려 얻는 아군은 지금처럼 양쪽 탑이면 궁수, 가운데 망루면 마법사.
// 숫자(공격 간격, 피해)는 game.ts 의 ALLY_STATS 에서 바꾼다.

import { t } from './content/texts';

export type AllyType = 'archer' | 'crossbow' | 'wizard' | 'pyro' | 'frost';

export interface AllyDef {
  id: AllyType;
  icon: string;
  name: string;
  desc: string;
  home: 'side' | 'mid'; // side: 양쪽 탑, mid: 가운데 망루. 자리가 없으면 다른 탑으로 간다
  max: number; // 최대 고용 수
  cost: (lv: number) => number; // lv는 이미 고용한 수
}

const a = (id: AllyType, icon: string, home: AllyDef['home'], max: number, cost: AllyDef['cost']): AllyDef => ({
  id, icon, home, max, cost, name: t(`allies.${id}.name`), desc: t(`allies.${id}.desc`),
});

export const ALLIES: AllyDef[] = [
  a('archer', 'nailgun', 'side', 4, (lv) => 60 + lv * 60),
  a('crossbow', 'harpoon', 'side', 3, (lv) => 110 + lv * 100),
  a('wizard', 'arc', 'mid', 2, (lv) => 90 + lv * 100),
  a('pyro', 'torch', 'mid', 2, (lv) => 160 + lv * 130),
  a('frost', 'cool', 'mid', 2, (lv) => 130 + lv * 120),
];
export const allyDef = (id: AllyType) => ALLIES.find((d) => d.id === id)!;
