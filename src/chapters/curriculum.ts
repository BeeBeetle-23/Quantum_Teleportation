export type SectionId =
  | 'hook'
  | 'ch01'
  | 'ch02'
  | 'ch03'
  | 'ch04'
  | 'ch05'
  | 'ch06'
  | 'ch07';

export interface ChapterMeta {
  id: SectionId;
  stopNumber: string;
  shortTitle: string;
  title: string;
  levelBadge: string;
  teaser: string;
  accentColor: string;
  comingSoon: boolean;
}

export const CURRICULUM: ChapterMeta[] = [
  {
    id: 'hook',
    stopNumber: '00',
    shortTitle: 'Hook',
    title: 'The Impossible Delivery',
    levelBadge: 'Prologue',
    teaser: 'Alice has a fragile secret that hates printers and hates shipping.',
    accentColor: '#FF5C7A',
    comingSoon: false,
  },
  {
    id: 'ch01',
    stopNumber: '01',
    shortTitle: 'Qubits',
    title: 'Chapter 01 · The Quantum World',
    levelBadge: 'Level 01',
    teaser: 'Bits pick a side. Qubits live in a mix—until you peek.',
    accentColor: '#3A9BFF',
    comingSoon: false,
  },
  {
    id: 'ch02',
    stopNumber: '02',
    shortTitle: 'Math',
    title: 'Chapter 02 · The Mathematics',
    levelBadge: 'Level 02',
    teaser: 'Meet arrows, phase clocks, and spin states around the Bloch sphere.',
    accentColor: '#FFD23F',
    comingSoon: false,
  },
  {
    id: 'ch03',
    stopNumber: '03',
    shortTitle: 'Entangle',
    title: 'Chapter 03 · Entanglement',
    levelBadge: 'Level 03',
    teaser: 'Two qubits, one shared coin flip—still zero faster-than-light texting.',
    accentColor: '#7B5CFF',
    comingSoon: false,
  },
  {
    id: 'ch04',
    stopNumber: '04',
    shortTitle: 'Protocol',
    title: 'Chapter 04 · The Protocol',
    levelBadge: 'Level 04',
    teaser: 'Three qubits, two classical bits, and why no-cloning survives.',
    accentColor: '#FF5C7A',
    comingSoon: false,
  },
  {
    id: 'ch05',
    stopNumber: '05',
    shortTitle: 'Lab',
    title: 'Chapter 05 · Teleportation Lab',
    levelBadge: 'Level 05',
    teaser: 'Send your own mystery qubit—and see what breaks without the text.',
    accentColor: '#14C9A0',
    comingSoon: false,
  },
  {
    id: 'ch06',
    stopNumber: '06',
    shortTitle: 'Quiz',
    title: 'Chapter 06 · Test Your Understanding',
    levelBadge: 'Level 06',
    teaser: 'Catch subtle physics traps before you earn your teleport badge.',
    accentColor: '#FF5C7A',
    comingSoon: false,
  },
  {
    id: 'ch07',
    stopNumber: '07',
    shortTitle: 'Beyond',
    title: 'Chapter 07 · Beyond Teleportation',
    levelBadge: 'Level 07',
    teaser: 'Swap entanglement across repeaters to build a quantum internet.',
    accentColor: '#7B5CFF',
    comingSoon: false,
  },
];

export const CHAPTER_BY_ID: Record<SectionId, ChapterMeta> = CURRICULUM.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SectionId, ChapterMeta>,
);
