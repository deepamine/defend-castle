export interface Card {
  id: string;
  icon: string;
  name: string;
  desc: string;
  stack: boolean; // 여러 번 고를 수 있는지
}

export const CARDS: Card[] = [
  { id: 'explode', icon: '💥', name: '폭발 착지', desc: '세게 떨어진 적이 폭발해 주변 적을 날려 보냅니다.', stack: false },
  { id: 'lightning', icon: '⚡', name: '연쇄 번개', desc: '세게 던진 적이 부딪히면 번개가 주변 적 3명에게 튑니다.', stack: false },
  { id: 'archer', icon: '🏹', name: '궁수 탑', desc: '적을 성 안으로 떨어뜨리면 궁수가 되어 화살을 쏩니다.', stack: false },
  { id: 'spikes', icon: '🔱', name: '가시 울타리', desc: '성 앞에 가시를 깝니다. 다가오거나 떨어진 적이 다칩니다.', stack: true },
  { id: 'multi', icon: '✌️', name: '두 손가락', desc: '두 손가락으로 적 두 명을 한꺼번에 집을 수 있습니다.', stack: false },
  { id: 'repair', icon: '🔧', name: '성 수리', desc: '성 체력을 40 회복합니다.', stack: true },
  { id: 'heavy', icon: '🪨', name: '묵직한 낙하', desc: '떨어질 때 받는 피해가 50% 늘어납니다.', stack: true },
  { id: 'slowmo', icon: '⏳', name: '집중', desc: '적을 들고 있는 동안 시간이 느려집니다.', stack: false },
];
