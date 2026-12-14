import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SectionId } from '../chapters/curriculum';

export const CHECKPOINT_IDS = {
  CH01_DIAL_75: 'ch01-dial-75',
  CH01_NO_UNMEASURE: 'ch01-no-unmeasure',
  CH02_FLIPPED_MIX: 'ch02-flipped-mix',
  CH02_MYSTERY_3_ROUNDS: 'ch02-mystery-3-rounds',
  CH03_GRID_CHALLENGE: 'ch03-grid-challenge',
  CH03_RUN_100_PAIRS: 'ch03-run-100-pairs',
  CH03_NOT_TELEPHONE: 'ch03-not-telephone',
  CH04_PREDICT_HH: 'ch04-predict-hh',
  CH04_BOBS_FIX: 'ch04-bobs-fix',
  CH05_TELEPORT_SUCCESS: 'ch05-teleport-success',
  CH05_SKIP_BITS: 'ch05-skip-bits',
  CH06_QUIZ_COMPLETE: 'ch06-quiz-complete',
  CH07_ONE_SWAP: 'ch07-one-swap',
  CH07_FIVE_SEGMENT_CHAIN: 'ch07-five-segment-chain',
} as const;

interface ProgressState {
  currentSection: SectionId;
  unlockedSections: SectionId[];
  completedSections: SectionId[];
  stars: Record<string, boolean>;
  setCurrentSection: (section: SectionId) => void;
  unlockSection: (section: SectionId) => void;
  completeSection: (section: SectionId) => void;
  earnStar: (checkpointId: string) => void;
  resetProgress: () => void;
}

export const useProgressStore = create<ProgressState>()(
  persist(
    (set) => ({
      currentSection: 'hook',
      unlockedSections: ['hook'],
      completedSections: [],
      stars: {},
      setCurrentSection: (section) =>
        set((state) =>
          state.currentSection === section ? state : { currentSection: section },
        ),
      unlockSection: (section) =>
        set((state) =>
          state.unlockedSections.includes(section)
            ? state
            : { unlockedSections: [...state.unlockedSections, section] },
        ),
      completeSection: (section) =>
        set((state) =>
          state.completedSections.includes(section)
            ? state
            : { completedSections: [...state.completedSections, section] },
        ),
      earnStar: (checkpointId) =>
        set((state) =>
          state.stars[checkpointId]
            ? state
            : { stars: { ...state.stars, [checkpointId]: true } },
        ),
      resetProgress: () =>
        set({
          currentSection: 'hook',
          unlockedSections: ['hook'],
          completedSections: [],
          stars: {},
        }),
    }),
    {
      name: 'teleport-canvas-progress-v1',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<ProgressState>;
        const unlocked = Array.isArray(persisted.unlockedSections) && persisted.unlockedSections.length > 0
          ? persisted.unlockedSections
          : currentState.unlockedSections;
        return {
          ...currentState,
          ...persisted,
          unlockedSections: unlocked.includes('hook') ? unlocked : ['hook', ...unlocked],
        };
      },
    },
  ),
);
