import { t } from './content/texts';

export interface Card {
  id: string;
  icon: string;
  name: string;
  desc: string;
  stack: boolean; // 여러 번 고를 수 있는지
}

export const CARDS: Card[] = [
  { id: 'explode', icon: 'battery', name: t('cards.explode.name'), desc: t('cards.explode.desc'), stack: false },
  { id: 'lightning', icon: 'zap', name: t('cards.lightning.name'), desc: t('cards.lightning.desc'), stack: false },
  { id: 'greed', icon: 'magnet', name: t('cards.greed.name'), desc: t('cards.greed.desc'), stack: false },
  { id: 'spikes', icon: 'wire', name: t('cards.spikes.name'), desc: t('cards.spikes.desc'), stack: true },
  { id: 'multi', icon: 'gloves', name: t('cards.multi.name'), desc: t('cards.multi.desc'), stack: false },
  { id: 'repair', icon: 'hammer', name: t('cards.repair.name'), desc: t('cards.repair.desc'), stack: true },
  { id: 'heavy', icon: 'stairs', name: t('cards.heavy.name'), desc: t('cards.heavy.desc'), stack: true },
  { id: 'slowmo', icon: 'hourglass', name: t('cards.slowmo.name'), desc: t('cards.slowmo.desc'), stack: false },
];
