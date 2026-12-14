import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Alice } from '../components/characters/Alice';
import { Bob } from '../components/characters/Bob';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ArrowDownIcon, ArrowRightIcon, PostcardIcon, ResetIcon } from '../components/ui/Icons';
import { Slider } from '../components/ui/Slider';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import { useReducedMotion } from '../lib/useReducedMotion';
import { useProgressStore } from '../store/progress';
import type { SectionId } from './curriculum';

gsap.registerPlugin(ScrollTrigger);

interface HookProps {
  onAdvance: (targetId: SectionId, origin?: { x: number; y: number }) => void;
  ctaLabel?: string;
}

const TITLE_TILES = [
  { char: 'T', bg: '#3A9BFF' },
  { char: 'E', bg: '#FF9A1F' },
  { char: 'L', bg: '#FFF8EC' },
  { char: 'E', bg: '#FF5C7A' },
  { char: 'P', bg: '#14C9A0' },
  { char: 'O', bg: '#FFD23F' },
  { char: 'R', bg: '#3A9BFF' },
  { char: 'T', bg: '#FF9A1F' },
  { char: '\n', bg: 'transparent' },
  { char: 'C', bg: '#7B5CFF' },
  { char: 'A', bg: '#3DDC84' },
  { char: 'N', bg: '#FFD23F' },
  { char: 'V', bg: '#FF5C7A' },
  { char: 'A', bg: '#3A9BFF' },
  { char: 'S', bg: '#14C9A0' },
];

export function Hook({ onAdvance, ctaLabel = 'Show me how' }: HookProps) {
  const reducedMotion = useReducedMotion();
  const completeSection = useProgressStore((s) => s.completeSection);

  const rootRef = useRef<HTMLElement>(null);
  const scene2StageRef = useRef<HTMLDivElement>(null);
  const scene4PathRef = useRef<SVGPathElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);

  // Scene 2 state: classical postcard copy
  const [postcardCopied, setPostcardCopied] = useState(false);

  // Scene 3 state: mystery orb copy attempt
  const [copyAttempts, setCopyAttempts] = useState(0);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'glitching' | 'popped'>('idle');
  const copyTimerRef = useRef<number | null>(null);

  // Scene 4 state: distance handle (0..100)
  const [distance, setDistance] = useState(12);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;

    const ctx = gsap.context(() => {
      if (scene2StageRef.current) {
        gsap.fromTo(
          scene2StageRef.current,
          { scale: 0.96, y: 18 },
          {
            scale: 1,
            y: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: scene2StageRef.current,
              start: 'top 85%',
              end: 'top 40%',
              scrub: 0.4,
            },
          },
        );
      }

      if (scene4PathRef.current) {
        const len = scene4PathRef.current.getTotalLength();
        gsap.set(scene4PathRef.current, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(scene4PathRef.current, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: scene4PathRef.current,
            start: 'top 85%',
            end: 'top 35%',
            scrub: 0.5,
          },
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const handleQuantumCopy = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopyAttempts((c) => c + 1);
    if (reducedMotion) {
      setCopyStatus('popped');
      return;
    }
    setCopyStatus('glitching');
    copyTimerRef.current = window.setTimeout(() => {
      setCopyStatus('popped');
    }, 520);
  };

  const handleResetQuantumCopy = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopyStatus('idle');
    setCopyAttempts(0);
  };

  const handleContinue = () => {
    completeSection('hook');
    const rect = ctaRef.current?.getBoundingClientRect();
    onAdvance(
      'ch01',
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  };

  // Orb decay math for Scene 4
  const orbHealth = Math.max(0, 1 - distance / 100);
  const orbLost = distance >= 98;
  const orbXPercent = 12 + (distance / 100) * 76;
  const orbWobbleY = Math.sin((distance / 100) * Math.PI * 3.5) * 14;

  return (
    <section
      id="section-hook"
      ref={rootRef}
      aria-label="Prologue: The Impossible Delivery"
      className="paper-grid relative pb-20"
    >
      {/* SCENE 1: TITLE */}
      <div className="min-h-[92vh] flex flex-col items-center justify-center px-4 pt-20 pb-12 text-center">
        <Badge color="#FFD23F" className="mb-6">
          Interactive Course · Quantum Communication
        </Badge>

        <h1 className="sr-only">Teleport Canvas</h1>
        <div
          aria-hidden="true"
          className="flex flex-col items-center gap-2 sm:gap-2.5 max-w-full mb-6"
        >
          {[TITLE_TILES.slice(0, 8), TITLE_TILES.slice(9)].map((row, rowIdx) => (
            <div key={rowIdx} className="flex flex-nowrap items-center justify-center gap-1 sm:gap-2.5">
              {row.map((tile, idx) => {
                const animIdx = rowIdx === 0 ? idx : idx + 9;
                return (
                  <motion.span
                    key={idx}
                    initial={reducedMotion ? false : { y: -28, rotate: animIdx % 2 === 0 ? -8 : 8, opacity: 0 }}
                    animate={{ y: 0, rotate: animIdx % 2 === 0 ? -2 : 2, opacity: 1 }}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 320, damping: 18, delay: animIdx * 0.035 }
                    }
                    style={{ backgroundColor: tile.bg }}
                    className="inline-flex items-center justify-center w-9 h-11 sm:w-15 sm:h-18 rounded-[10px] sm:rounded-[16px] border-[2.5px] sm:border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A] sm:shadow-[4px_4px_0px_#1E1B3A] font-display text-xl sm:text-4xl font-bold text-[#1E1B3A] select-none shrink-0"
                  >
                    {tile.char}
                  </motion.span>
                );
              })}
            </div>
          ))}
        </div>

        <p className="font-display text-xl sm:text-3xl font-semibold text-[#1E1B3A] max-w-xl mb-10 leading-snug">
          How do you send something that can&apos;t be copied?
        </p>

        <div className="flex flex-col items-center gap-2 text-[#55507A]">
          <span className="font-mono text-xs font-bold uppercase tracking-widest">
            Scroll to begin
          </span>
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#FFFFFF] border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A] scroll-cue-motion text-[#1E1B3A]">
            <ArrowDownIcon className="w-5 h-5" />
          </span>
        </div>
      </div>

      {/* SCENE 2: CLASSICAL COPY WORKS */}
      <div className="max-w-4xl mx-auto px-4 py-14 sm:py-20">
        <div ref={scene2StageRef}>
          <Card tone="surface" className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <Badge color="#14C9A0">Scene 01 · Normal Mail</Badge>
              {postcardCopied && (
                <button
                  type="button"
                  onClick={() => setPostcardCopied(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
                >
                  <ResetIcon className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-6 py-4">
              {/* Alice side */}
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-end gap-2">
                  <Alice expression={postcardCopied ? 'happy' : 'neutral'} size={96} />
                  <div className="flex flex-col items-center">
                    <PostcardIcon className="w-14 h-10" />
                    <span className="font-mono text-[11px] font-bold text-[#55507A] mt-1">
                      ORIGINAL
                    </span>
                  </div>
                </div>
                <SpeechBubble speaker="Alice" tail="top" className="w-full max-w-xs">
                  {postcardCopied
                    ? 'Classical stuff is cheap. Copy, paste, done.'
                    : 'I need to send Bob this postcard. Easy—watch this.'}
                </SpeechBubble>
              </div>

              {/* Center wire + action */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative w-full md:w-40 h-14 flex items-center justify-center">
                  <div className="w-full border-t-[3px] border-dashed border-[#1E1B3A]" />
                  {postcardCopied && (
                    <motion.div
                      initial={reducedMotion ? false : { x: -56, scale: 0.8, opacity: 0 }}
                      animate={{ x: 0, scale: 1, opacity: 1 }}
                      transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 20 }}
                      className="absolute"
                    >
                      <PostcardIcon className="w-12 h-9" />
                    </motion.div>
                  )}
                </div>
                <Button
                  variant="warning"
                  onClick={() => setPostcardCopied(true)}
                  disabled={postcardCopied}
                >
                  {postcardCopied ? 'COPIED!' : 'COPY'}
                </Button>
              </div>

              {/* Bob side */}
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-end gap-2">
                  <div className="w-14 h-12 flex flex-col items-center justify-center">
                    {postcardCopied ? (
                      <>
                        <PostcardIcon className="w-14 h-10" />
                        <span className="font-mono text-[11px] font-bold text-[#14C9A0] mt-1">
                          EXACT COPY
                        </span>
                      </>
                    ) : (
                      <div className="w-14 h-10 rounded-[7px] border-[2.5px] border-dashed border-[#55507A]/60 flex items-center justify-center font-mono text-xs text-[#55507A]">
                        empty
                      </div>
                    )}
                  </div>
                  <Bob expression={postcardCopied ? 'happy' : 'neutral'} size={96} />
                </div>
                <SpeechBubble speaker="Bob" tail="top" className="w-full max-w-xs">
                  {postcardCopied
                    ? 'Got it! And you still kept yours.'
                    : 'Standing by. Send a copy whenever.'}
                </SpeechBubble>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* SCENE 3: THE MYSTERY ORB ("?") CANNOT BE COPIED */}
      <div className="max-w-4xl mx-auto px-4 py-14 sm:py-20">
        <Card tone="warm" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <Badge color="#FF5C7A">Scene 02 · The Mystery Orb</Badge>
            {copyAttempts > 0 && (
              <button
                type="button"
                onClick={handleResetQuantumCopy}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
              >
                <ResetIcon className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-6 py-4">
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-end gap-3">
                <Alice
                  expression={copyStatus === 'idle' ? 'neutral' : 'shocked'}
                  size={96}
                />
                {/* Mystery Orb */}
                <motion.div
                  animate={
                    copyStatus === 'glitching' && !reducedMotion
                      ? { x: [0, -6, 6, -5, 5, 0], rotate: [0, -6, 6, -4, 0] }
                      : { x: 0, rotate: 0 }
                  }
                  transition={{ duration: 0.4 }}
                  className="relative flex flex-col items-center"
                >
                  <div className="w-16 h-16 rounded-full bg-superposition border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A] flex items-center justify-center">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] font-display text-lg font-bold text-[#1E1B3A]">
                      ?
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#55507A] mt-1.5">
                    MYSTERY ORB
                  </span>
                </motion.div>
              </div>

              <SpeechBubble speaker="Alice" tail="top" className="w-full max-w-xs">
                {copyStatus === 'idle'
                  ? "Now I've got an unknown orb. I don't even know what's inside. Let's copy it anyway."
                  : 'The universe says no copies.'}
              </SpeechBubble>
            </div>

            {/* Copy button + failing static copy */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative w-full md:w-44 h-16 flex items-center justify-center">
                <div className="w-full border-t-[3px] border-dashed border-[#1E1B3A]" />
                {copyStatus === 'glitching' && (
                  <motion.div
                    initial={{ scale: 0.9, opacity: 1 }}
                    animate={{ scale: [1, 1.15, 0.3], opacity: [1, 0.7, 0] }}
                    transition={{ duration: 0.48 }}
                    className="absolute w-14 h-14 rounded-full bg-[#FFD23F] border-[3px] border-dashed border-[#1E1B3A] flex items-center justify-center font-mono font-bold text-sm text-[#1E1B3A]"
                  >
                    ERR!
                  </motion.div>
                )}
                {copyStatus === 'popped' && (
                  <span
                    role="status"
                    className="absolute px-3 py-1 rounded-full bg-[#FF5C7A] border-[2.5px] border-[#1E1B3A] shadow-[2px_2px_0px_#1E1B3A] font-mono text-xs font-bold text-[#1E1B3A]"
                  >
                    POP! NO CLONES
                  </span>
                )}
              </div>

              <Button
                variant="alice"
                onClick={handleQuantumCopy}
                disabled={copyStatus === 'glitching'}
              >
                {copyStatus === 'popped' ? 'TRY COPY AGAIN' : 'COPY'}
              </Button>
            </div>

            <div className="flex flex-col items-center gap-3">
              <div className="flex items-end gap-2">
                <div className="w-16 h-16 rounded-full border-[3px] border-dashed border-[#55507A]/60 flex items-center justify-center font-mono text-xs font-bold text-[#55507A]">
                  {copyStatus === 'popped' ? '0%' : 'empty'}
                </div>
                <Bob
                  expression={copyStatus === 'popped' ? 'confused' : 'neutral'}
                  size={96}
                />
              </div>
              <SpeechBubble speaker="Bob" tail="top" className="w-full max-w-xs">
                {copyStatus === 'popped'
                  ? 'Wait—it just fizzled into static mid-air!'
                  : 'Ready for the orb copy whenever.'}
              </SpeechBubble>
            </div>
          </div>
        </Card>
      </div>

      {/* SCENE 4: MAIL THE ORB (DISTANCE / LOSS) */}
      <div className="max-w-4xl mx-auto px-4 py-14 sm:py-20">
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF9A1F">Scene 03 · Fine, Mail It</Badge>
            <button
              type="button"
              onClick={() => setDistance(12)}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B3A] mb-2">
            &ldquo;Fine, I&apos;ll just ship the original.&rdquo;
          </h2>
          <p className="text-base text-[#55507A] font-semibold mb-6">
            Drag the distance handle to mail the orb across the lab. Watch what happens on the way.
          </p>

          {/* Visual track */}
          <div className="relative bg-[#FFF8EC] border-[3px] border-[#1E1B3A] rounded-[18px] p-4 sm:p-6 mb-6 overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-bold text-sm text-[#FF5C7A]">Alice (km 0)</span>
              <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-full bg-[#FFFFFF] border-[2px] border-[#1E1B3A]">
                {orbLost ? 'SIGNAL LOST' : `Orb strength: ${Math.round(orbHealth * 100)}%`}
              </span>
              <span className="font-display font-bold text-sm text-[#14C9A0]">Bob (km 100)</span>
            </div>

            <div className="relative h-28 sm:h-32 flex items-center">
              {/* Wobbly road SVG */}
              <svg
                viewBox="0 0 600 90"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="w-full h-20"
              >
                <path
                  ref={scene4PathRef}
                  d="M 20 45 Q 95 10, 170 45 T 320 45 T 470 45 T 580 45"
                  fill="none"
                  stroke="#1E1B3A"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray="10 10"
                />
              </svg>

              {/* Moving & fading orb */}
              <div
                style={{
                  left: `${orbXPercent}%`,
                  transform: `translate(-50%, ${orbWobbleY}px)`,
                }}
                className="absolute top-1/2 -mt-7 transition-[left] duration-75 ease-linear"
              >
                {orbLost ? (
                  <div className="w-14 h-14 rounded-full border-[3px] border-dashed border-[#55507A] bg-[#FFF8EC] flex items-center justify-center font-mono text-xs font-bold text-[#55507A]">
                    gone
                  </div>
                ) : (
                  <div
                    style={{ opacity: Math.max(0.18, orbHealth) }}
                    className="w-14 h-14 rounded-full bg-superposition border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A] flex items-center justify-center"
                  >
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#FFF8EC] border-[2px] border-[#1E1B3A] font-display font-bold text-sm text-[#1E1B3A]">
                      ?
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <Alice expression={distance > 75 ? 'confused' : 'neutral'} size={72} className="shrink-0" />
                <SpeechBubble speaker="Alice" tail="left" className="flex-1 sm:max-w-[230px]">
                  {distance < 40
                    ? 'Packing it carefully... off it goes.'
                    : distance < 90
                      ? 'Uh oh—bumps and noise are eating it.'
                      : 'It didn’t survive the trip.'}
                </SpeechBubble>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto sm:flex-row-reverse">
                <Bob expression={distance >= 85 ? 'waiting' : 'neutral'} size={72} className="shrink-0" />
                <SpeechBubble speaker="Bob" tail="right" className="flex-1 sm:max-w-[230px]">
                  {distance >= 85
                    ? '...Alice? Did it arrive?'
                    : 'I see it coming down the road!'}
                </SpeechBubble>
              </div>
            </div>
          </div>

          <Slider
            label="Shipping distance"
            value={distance}
            min={0}
            max={100}
            step={1}
            onChange={setDistance}
            valueDisplay={`${distance} km`}
            leftHint="0 km (Alice)"
            rightHint="100 km (Bob)"
            trackBackground="linear-gradient(90deg, #3DDC84 0%, #FFD23F 55%, #FF5C7A 100%)"
          />
        </Card>
      </div>

      {/* SCENE 5: CLIFFHANGER */}
      <div className="max-w-3xl mx-auto px-4 py-16 sm:py-24 text-center">
        <Card tone="warm" shadow="lg" className="p-7 sm:p-12">
          <div className="flex items-center justify-center gap-5 sm:gap-8 mb-6">
            <Alice expression="shocked" facing="right" size={104} />
            <Bob expression="shocked" facing="left" size={104} />
          </div>

          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A] leading-tight mb-4">
            What if the orb never has to travel at all?
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-lg mx-auto mb-8">
            Can&apos;t copy it. Can&apos;t mail it. Time to learn what this thing actually is.
          </p>

          <Button
            ref={ctaRef}
            variant="sky"
            size="lg"
            onClick={handleContinue}
          >
            {ctaLabel}
            <ArrowRightIcon className="w-5 h-5" />
          </Button>
        </Card>
      </div>
    </section>
  );
}
