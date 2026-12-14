import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { LockIcon } from '../components/ui/Icons';
import { CHAPTER_BY_ID, type SectionId } from './curriculum';

interface LockedChapterStubProps {
  id: SectionId;
}

export function LockedChapterStub({ id }: LockedChapterStubProps) {
  const meta = CHAPTER_BY_ID[id];

  return (
    <section
      id={`section-${id}`}
      aria-label={`${meta.title} (Coming soon)`}
      className="border-t-[3px] border-[#1E1B3A] bg-[#FFF8EC] pt-20 pb-10 sm:pt-20 sm:pb-12 px-4"
    >
      <div className="max-w-4xl mx-auto">
        <Card tone="warm" shadow="sm" className="p-5 sm:p-7 opacity-90">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge color={meta.accentColor}>{meta.levelBadge}</Badge>
                <Badge color="#EFE7D6">
                  <LockIcon className="w-3.5 h-3.5" />
                  Coming soon
                </Badge>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B3A]">
                {meta.title}
              </h2>
              <p className="text-sm sm:text-base font-bold text-[#55507A] m-0">
                {meta.teaser}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
