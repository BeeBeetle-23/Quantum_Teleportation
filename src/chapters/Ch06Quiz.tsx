import { useMemo, useRef, useState } from 'react';
import { Alice } from '../components/characters/Alice';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ArrowRightIcon, ResetIcon, StarIcon } from '../components/ui/Icons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import { CHECKPOINT_IDS, useProgressStore } from '../store/progress';
import type { SectionId } from './curriculum';

interface Ch06QuizProps {
  onAdvance: (targetId: SectionId, origin?: { x: number; y: number }) => void;
  ctaLabel?: string;
}

interface McqSpec {
  id: string;
  prompt: string;
  correct: string;
  wrong: string[];
  explanation: string;
}

const RAW_MCQS: McqSpec[] = [
  {
    id: 'q1',
    prompt: 'State 0.6|0⟩ + 0.8|1⟩: chance of measuring 1?',
    correct: '64%',
    wrong: ['80%', '36%', '40%'],
    explanation: 'Square the amplitude of |1⟩: 0.8² = 0.64, which is 64%.',
  },
  {
    id: 'q2',
    prompt: 'Flip the phase of |1⟩ in an even mix, then measure 0/1. What changes?',
    correct: "The 0/1 statistics don't change",
    wrong: [
      'It becomes 100% |1⟩',
      '0 shows up twice as often as 1',
      'The qubit becomes a classical bit',
    ],
    explanation: 'Phase spins around the equator—single-qubit 0/1 probabilities stay 50/50.',
  },
  {
    id: 'q3',
    prompt: "Why can't Alice just copy her unknown qubit?",
    correct: 'No operation can copy an arbitrary unknown quantum state',
    wrong: [
      'Copying fails only when Bob is more than 100 km away',
      'Copying only works after Alice measures both qubits',
      'Quantum wires melt if two copies exist',
    ],
    explanation: 'The no-cloning theorem forbids duplicating any arbitrary unknown quantum state.',
  },
  {
    id: 'q4',
    prompt: 'After the Bell pair is shared, what does Alice send Bob?',
    correct: 'Two classical bits',
    wrong: [
      'Her original mystery qubit',
      'A duplicate of the Bell pair',
      'One continuous phase angle',
    ],
    explanation: 'Alice measures her two qubits and sends Bob two ordinary classical bits.',
  },
  {
    id: 'q5',
    prompt: 'Before the bits arrive, what can Bob learn about the state?',
    correct: 'Nothing',
    wrong: [
      'Whether |0⟩ is more likely than |1⟩',
      'Everything except the phase angle',
      'Whether Alice already applied H',
    ],
    explanation: "Without Alice's two classical bits, Bob's outcomes are pure 50/50 noise.",
  },
  {
    id: 'q6',
    prompt: "What happens to Alice's original?",
    correct: "It's destroyed by her measurement",
    wrong: [
      'It stays intact on Alice’s bench as a backup',
      'It travels along the Bell thread intact',
      'It flips into the opposite state forever',
    ],
    explanation: "Measuring collapses Alice's qubit, which is why no-cloning is never violated.",
  },
];

const CORRECT_PROTOCOL_ORDER = [
  'Share a Bell pair between Alice and Bob',
  'Alice applies CNOT (M → A) and H on M',
  'Alice measures M & A and sends 2 classical bits',
  'Bob applies X (if bit 2 = 1) then Z (if bit 1 = 1)',
] as const;

const FIX_OPTIONS = ['None', 'X', 'Z', 'X then Z'] as const;

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function Ch06Quiz({
  onAdvance,
  ctaLabel = 'Continue to Chapter 07',
}: Ch06QuizProps) {
  const ctaRef = useRef<HTMLButtonElement>(null);

  const stars = useProgressStore((s) => s.stars);
  const earnStar = useProgressStore((s) => s.earnStar);
  const completeSection = useProgressStore((s) => s.completeSection);

  const starQuizDone = Boolean(stars[CHECKPOINT_IDS.CH06_QUIZ_COMPLETE]);

  // Shuffle options once per attempt
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const questions = useMemo(
    () =>
      RAW_MCQS.map((q) => ({
        ...q,
        options: shuffle([q.correct, ...q.wrong]),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shuffleSeed],
  );

  const initialFinalPool = useMemo(
    () => shuffle(CORRECT_PROTOCOL_ORDER),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shuffleSeed],
  );
  const finalFixOptions = useMemo(
    () => shuffle(FIX_OPTIONS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shuffleSeed],
  );

  // Step index: 0..5 = MCQs, 6 = Final challenge, 7 = Score summary
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [mcqStatus, setMcqStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [firstTryWrong, setFirstTryWrong] = useState<Record<string, boolean>>({});
  const [firstTryCorrectCount, setFirstTryCorrectCount] = useState(0);

  // Final challenge state
  const [pickedOrder, setPickedOrder] = useState<string[]>([]);
  const [finalFixPick, setFinalFixPick] = useState<string | null>(null);
  const [finalStatus, setFinalStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [finalFeedback, setFinalFeedback] = useState<string | null>(null);

  const totalItems = questions.length + 1; // 6 MCQs + 1 final challenge

  const handleChooseMcq = (opt: string) => {
    const q = questions[stepIndex];
    setSelectedOption(opt);
    if (opt === q.correct) {
      if (!firstTryWrong[q.id] && mcqStatus !== 'correct') {
        setFirstTryCorrectCount((c) => c + 1);
      }
      setMcqStatus('correct');
    } else {
      setFirstTryWrong((prev) => ({ ...prev, [q.id]: true }));
      setMcqStatus('wrong');
    }
  };

  const handleNextFromMcq = () => {
    setSelectedOption(null);
    setMcqStatus('idle');
    setStepIndex((i) => i + 1);
  };

  const handleToggleOrderStep = (stepText: string) => {
    if (finalStatus === 'correct') return;
    setFinalStatus('idle');
    setFinalFeedback(null);
    setPickedOrder((prev) =>
      prev.includes(stepText)
        ? prev.filter((item) => item !== stepText)
        : [...prev, stepText],
    );
  };

  const handleCheckFinal = () => {
    const orderCorrect =
      pickedOrder.length === CORRECT_PROTOCOL_ORDER.length &&
      pickedOrder.every((item, idx) => item === CORRECT_PROTOCOL_ORDER[idx]);
    const fixCorrect = finalFixPick === 'Z';

    if (orderCorrect && fixCorrect) {
      if (!firstTryWrong.final && finalStatus !== 'correct') {
        setFirstTryCorrectCount((c) => c + 1);
      }
      setFinalStatus('correct');
      setFinalFeedback(
        'Both parts nailed! Share Bell pair → CNOT & H → Measure & send 2 bits → Fix with Z when bit 1 = 1, bit 2 = 0.',
      );
      earnStar(CHECKPOINT_IDS.CH06_QUIZ_COMPLETE);
    } else {
      setFirstTryWrong((prev) => ({ ...prev, final: true }));
      setFinalStatus('wrong');
      if (!orderCorrect && !fixCorrect) {
        setFinalFeedback('Check both: put all 4 steps in order (Share → CNOT & H → Measure → Fix) and re-check the fix for bit 1 = 1, bit 2 = 0.');
      } else if (!orderCorrect) {
        setFinalFeedback('Part (b) is right! For part (a), click the 4 protocol steps in exact order: Share → CNOT & H → Measure → Bob fixes.');
      } else {
        setFinalFeedback('Your step order is spot on! For part (b), bit 1 = 1 triggers the phase flip (Z), and bit 2 = 0 means no X.');
      }
    }
  };

  const handleFinishQuiz = () => {
    setStepIndex(totalItems);
  };

  const handleRetake = () => {
    setShuffleSeed((s) => s + 1);
    setStepIndex(0);
    setSelectedOption(null);
    setMcqStatus('idle');
    setFirstTryWrong({});
    setFirstTryCorrectCount(0);
    setPickedOrder([]);
    setFinalFixPick(null);
    setFinalStatus('idle');
    setFinalFeedback(null);
  };

  const handleContinue = () => {
    completeSection('ch06');
    const rect = ctaRef.current?.getBoundingClientRect();
    onAdvance(
      'ch07',
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  };

  const progressValue = (Math.min(stepIndex, totalItems) / totalItems) * 100;

  return (
    <section
      id="section-ch06"
      aria-label="Chapter 06: Test Your Understanding"
      className="relative border-t-[4px] border-[#1E1B3A] bg-[#FFE8EE] py-20 sm:py-28 px-4"
    >
      <div className="max-w-3xl mx-auto space-y-10">
        {/* HEADER */}
        <header className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge color="#FF5C7A">Chapter 06 · Test Your Understanding</Badge>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A]">
            Catch the quantum traps
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-xl mx-auto">
            Six quick questions and one final boss challenge. Unlimited retries—learn by checking.
          </p>
        </header>

        <Card tone="surface" shadow="lg" className="p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge color={starQuizDone ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starQuizDone} className="w-4 h-4" />
              {starQuizDone ? 'Quiz Star Earned!' : 'Complete quiz to earn star'}
            </Badge>
            <button
              type="button"
              onClick={handleRetake}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              Restart quiz
            </button>
          </div>

          <ProgressBar
            label={
              stepIndex < questions.length
                ? `Question ${stepIndex + 1} of ${questions.length}`
                : stepIndex === questions.length
                  ? 'Final Challenge'
                  : 'Complete!'
            }
            value={progressValue}
            valueText={`${Math.min(stepIndex, totalItems)} / ${totalItems}`}
            color="#FF5C7A"
          />

          {/* QUESTIONS 1-6 */}
          {stepIndex < questions.length && (() => {
            const q = questions[stepIndex];
            return (
              <div className="space-y-4">
                <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
                  {q.prompt}
                </h3>

                <div className="grid grid-cols-1 gap-3">
                  {q.options.map((opt) => {
                    const isSelected = selectedOption === opt;
                    const variant =
                      isSelected && mcqStatus === 'correct'
                        ? 'bob'
                        : isSelected && mcqStatus === 'wrong'
                          ? 'alice'
                          : 'paper';
                    return (
                      <Button
                        key={opt}
                        variant={variant}
                        onClick={() => handleChooseMcq(opt)}
                        className="justify-start text-left h-auto py-3"
                      >
                        {opt}
                      </Button>
                    );
                  })}
                </div>

                {mcqStatus !== 'idle' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={[
                      'p-4 rounded-[16px] border-[2.5px] border-[#1E1B3A] space-y-3',
                      mcqStatus === 'correct' ? 'bg-[#E3FAEE]' : 'bg-[#FFF1D6]',
                    ].join(' ')}
                  >
                    <p className="text-sm sm:text-base font-bold text-[#1E1B3A] m-0">
                      {mcqStatus === 'correct'
                        ? `Correct! ${q.explanation}`
                        : `Not quite—give it another shot! Hint: ${q.explanation}`}
                    </p>
                    {mcqStatus === 'correct' && (
                      <Button variant="sky" size="sm" onClick={handleNextFromMcq}>
                        {stepIndex + 1 < questions.length ? 'Next question' : 'Go to final challenge'}
                        <ArrowRightIcon className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* FINAL CHALLENGE */}
          {stepIndex === questions.length && (
            <div className="space-y-6">
              <div className="space-y-2">
                <Badge color="#FFD23F">Final Challenge</Badge>
                <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
                  Put it all together
                </h3>
              </div>

              {/* Part (a): Order protocol steps */}
              <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display font-bold text-base text-[#1E1B3A] m-0">
                    (a) Click the 4 protocol steps in order (1 → 4):
                  </p>
                  {pickedOrder.length > 0 && finalStatus !== 'correct' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPickedOrder([]);
                        setFinalStatus('idle');
                        setFinalFeedback(null);
                      }}
                      className="font-mono text-xs font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer"
                    >
                      Clear order
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {initialFinalPool.map((stepText) => {
                    const orderIdx = pickedOrder.indexOf(stepText);
                    const picked = orderIdx !== -1;
                    return (
                      <button
                        key={stepText}
                        type="button"
                        onClick={() => handleToggleOrderStep(stepText)}
                        className={[
                          'flex items-center gap-3 text-left p-3 rounded-[14px] border-[2.5px] border-[#1E1B3A] cursor-pointer font-bold text-sm',
                          picked
                            ? 'bg-[#E5F2FF] shadow-[3px_3px_0px_#1E1B3A]'
                            : 'bg-[#FFFFFF]',
                        ].join(' ')}
                      >
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full border-[2px] border-[#1E1B3A] bg-[#FFD23F] font-mono text-xs font-bold shrink-0">
                          {picked ? orderIdx + 1 : '—'}
                        </span>
                        <span>{stepText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Part (b): Bit 1 = 1, bit 2 = 0 */}
              <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] space-y-3">
                <p className="font-display font-bold text-base text-[#1E1B3A] m-0">
                  (b) Alice gets <span className="font-mono">bit 1 = 1</span>, <span className="font-mono">bit 2 = 0</span>: which fix does Bob apply?
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {finalFixOptions.map((opt) => (
                    <Button
                      key={opt}
                      size="sm"
                      variant={finalFixPick === opt ? 'sky' : 'paper'}
                      onClick={() => {
                        setFinalFixPick(opt);
                        if (finalStatus !== 'correct') {
                          setFinalStatus('idle');
                          setFinalFeedback(null);
                        }
                      }}
                    >
                      {opt}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="warning"
                  disabled={pickedOrder.length !== 4 || finalFixPick === null || finalStatus === 'correct'}
                  onClick={handleCheckFinal}
                >
                  Check final challenge
                </Button>
              </div>

              {finalFeedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className={[
                    'p-4 rounded-[16px] border-[2.5px] border-[#1E1B3A] space-y-3',
                    finalStatus === 'correct' ? 'bg-[#E3FAEE]' : 'bg-[#FFF1D6]',
                  ].join(' ')}
                >
                  <p className="text-sm sm:text-base font-bold text-[#1E1B3A] m-0">
                    {finalFeedback}
                  </p>
                  {finalStatus === 'correct' && (
                    <Button variant="bob" size="sm" onClick={handleFinishQuiz}>
                      See my score
                      <ArrowRightIcon className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* SCORE SUMMARY */}
          {stepIndex >= totalItems && (
            <div className="space-y-5 text-center py-4">
              <div className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#FFD23F] border-[3px] border-[#1E1B3A] shadow-[4px_4px_0px_#1E1B3A] font-display text-2xl font-bold text-[#1E1B3A]">
                First-try score: {firstTryCorrectCount} / {totalItems} · All {totalItems} solved!
              </div>
              <p className="text-base font-bold text-[#55507A] max-w-md mx-auto">
                You spotted every classic misconception—from phase blindness to why no-cloning survives. One last stop: how do we stretch this across the planet?
              </p>
              <div className="flex justify-center">
                <Button variant="paper" size="sm" onClick={handleRetake}>
                  <ResetIcon className="w-4 h-4" />
                  Retake quiz
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* CHAPTER 06 SUMMARY + CTA */}
        <Card tone="warm" shadow="lg" className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 mb-6">
            <Alice expression="happy" size={100} className="shrink-0" />
            <SpeechBubble speaker="Alice" tail="left" className="flex-1">
              &ldquo;You&apos;ve mastered how teleportation works in one room. Now let&apos;s see what happens when Bob is 500 kilometres away.&rdquo;
            </SpeechBubble>
          </div>

          <div className="flex justify-end">
            <Button ref={ctaRef} variant="primary" size="lg" onClick={handleContinue}>
              {ctaLabel}
              <ArrowRightIcon className="w-5 h-5" />
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
