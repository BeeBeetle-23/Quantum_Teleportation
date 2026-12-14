import { CURRICULUM, type SectionId } from '../../chapters/curriculum';
import { GATED_NAVIGATION } from '../../config/features';
import { CHECKPOINT_IDS, useProgressStore } from '../../store/progress';
import { LockIcon, ResetIcon, StarIcon } from './Icons';

interface ProgressPathProps {
  onNavigate: (sectionId: SectionId) => void;
  onStartOver?: () => void;
}

export function ProgressPath({ onNavigate, onStartOver }: ProgressPathProps) {
  const currentSection = useProgressStore((s) => s.currentSection);
  const unlockedSections = useProgressStore((s) => s.unlockedSections);
  const completedSections = useProgressStore((s) => s.completedSections);
  const stars = useProgressStore((s) => s.stars);

  const totalCheckpoints = Object.keys(CHECKPOINT_IDS).length;
  const earnedStars = Object.values(CHECKPOINT_IDS).filter((id) => Boolean(stars[id])).length;

  return (
    <nav
      aria-label="Course progress"
      className="fixed top-3 left-3 z-40 max-w-[calc(100vw-24px)]"
    >
      <div className="flex items-center gap-1 sm:gap-2 px-2 sm:px-2.5 py-1.5 bg-[#FFF8EC] border-[3px] border-[#1E1B3A] rounded-full shadow-[4px_4px_0px_#1E1B3A]">
        <ol className="flex items-center gap-1 sm:gap-1.5 list-none m-0 p-0">
          {CURRICULUM.map((chapter) => {
            const isCurrent = currentSection === chapter.id;
            const isCompleted = completedSections.includes(chapter.id);
            const isGatedLocked = GATED_NAVIGATION && !unlockedSections.includes(chapter.id);
            const isLocked = isGatedLocked || (chapter.comingSoon && !unlockedSections.includes(chapter.id));
            const isClickable = GATED_NAVIGATION
              ? unlockedSections.includes(chapter.id)
              : isCompleted || !chapter.comingSoon || isCurrent;

            return (
              <li key={chapter.id} className="flex items-center">
                <button
                  type="button"
                  disabled={!isClickable}
                  onClick={() => onNavigate(chapter.id)}
                  aria-label={`${chapter.title}${isCompleted ? ' (completed)' : isCurrent ? ' (current)' : isLocked ? ' (locked)' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  style={{
                    backgroundColor: isCurrent
                      ? chapter.accentColor
                      : isCompleted
                        ? '#FFD23F'
                        : isLocked
                          ? '#EFE7D6'
                          : '#FFFFFF',
                  }}
                  className={[
                    'relative flex items-center justify-center rounded-full border-[2.5px] border-[#1E1B3A]',
                    'font-mono font-bold text-[10px] sm:text-xs transition-transform duration-150',
                    isCurrent
                      ? 'h-6 px-1.5 sm:h-8 sm:px-2.5 scale-105 shadow-[2px_2px_0px_#1E1B3A] text-[#1E1B3A]'
                      : 'w-6 h-6 sm:w-8 sm:h-8 text-[#1E1B3A]',
                    isClickable
                      ? 'cursor-pointer hover:-translate-y-0.5'
                      : 'cursor-not-allowed opacity-60',
                  ].join(' ')}
                >
                  {isLocked ? (
                    <LockIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  ) : isCompleted && !isCurrent ? (
                    <StarIcon filled className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  ) : (
                    <span>{chapter.stopNumber}</span>
                  )}
                  {isCurrent && (
                    <span className="hidden md:inline ml-1.5 font-display font-semibold text-xs whitespace-nowrap">
                      {chapter.shortTitle}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>

        <div
          aria-label={`${earnedStars} of ${totalCheckpoints} checkpoint stars earned`}
          className="flex items-center gap-1 pl-1.5 ml-0.5 border-l-[2.5px] border-[#1E1B3A] font-mono font-bold text-[11px] sm:text-xs text-[#1E1B3A]"
        >
          <StarIcon filled={earnedStars > 0} className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>
            {earnedStars}/{totalCheckpoints}
          </span>
        </div>

        {GATED_NAVIGATION && onStartOver && unlockedSections.length > 1 && (
          <button
            type="button"
            onClick={onStartOver}
            aria-label="Start over from the beginning"
            className="inline-flex items-center gap-1 pl-1.5 border-l-[2.5px] border-[#1E1B3A] font-mono font-bold text-[11px] text-[#55507A] hover:text-[#1E1B3A] cursor-pointer pr-1"
          >
            <ResetIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Start over</span>
          </button>
        )}
      </div>
    </nav>
  );
}
