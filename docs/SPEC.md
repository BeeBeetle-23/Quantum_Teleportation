## Product
A single-page, scroll-driven course. Slow build-up, concise, intuitive, NOT math-heavy. Each chapter contains only what it owns (see ownership map). Fun to learn: light gamification, real interactions, small wins. Every animation must teach something; if it is only decoration, cut it.

## Anti-slop rules (strict)
- No generic AI look: no purple-to-blue gradient hero, no glassmorphism cards, no emoji-as-icons, no three-column feature card grids, no floating decorative blobs, no stock "Welcome to the future of..." copy, no lorem ipsum.
- All copy is written for this course: short sentences, direct, a bit funny, never condescending.
- Every interactive element has a clear purpose, clear feedback, and a reset.
- Do not pad chapters. If a section doesn't teach, remove it.

## Visual direction: playful, colourful, game-like (Duolingo meets physics)
- Chunky, confident shapes. 3px dark ink outlines, 20px radius, hard offset shadows (no soft blur shadows). Buttons are "pressable": a thick bottom border that compresses on click.
- Palette (define as CSS variables in src/styles/tokens.css):
  - paper: #FFF8EC (background), ink: #1E1B3A (text/outlines)
  - |0> sky: #3A9BFF, |1> sun-orange: #FF9A1F, superposition = hard-stop split of those two (not a smooth gradient)
  - Alice coral: #FF5C7A, Bob teal: #14C9A0, entanglement thread: #7B5CFF, success green: #3DDC84, warning yellow: #FFD23F
  - Each chapter gets one accent colour from the above for its transition wipe and badge (Ch01 sky #3A9BFF, Ch02 sun yellow #FFD23F, Ch03 violet #7B5CFF, Ch04 Alice coral #FF5C7A, Ch05 Bob teal #14C9A0, Ch06 Alice coral #FF5C7A, Ch07 violet #7B5CFF).
- Type: Fredoka (headings, chunky and friendly), Nunito (body), JetBrains Mono (kets and numbers). Load via fontsource or Google Fonts.
- Characters: Alice (coral) and Bob (teal) are simple geometric blob-characters drawn in inline SVG with 2-3 expressions each. They narrate with short speech bubbles. No other mascots.
- Motion: springy, snappy (200-500ms UI, scrubbed scroll scenes for story). Respect prefers-reduced-motion (swap scenes for static states, keep interactions).

## Tech stack
Vite + React + TypeScript, Tailwind CSS (tokens mapped to the CSS variables above), GSAP + ScrollTrigger (scroll-driven scenes, pinning, scrubbed timelines), Lenis (smooth scroll, synced with ScrollTrigger), Framer Motion (UI micro-interactions), Zustand (progress state, persisted to localStorage), `three` + `@react-three/fiber` (Bloch sphere in Chapter 02 only, lazy-loaded via `React.lazy`). Keep dependencies minimal.

## Structure
src/
  chapters/ (Hook.tsx, Ch01Quantum.tsx, Ch02Math.tsx ... Ch07Beyond.tsx; one folder each if they grow)
  components/ui/ (Button, Card, SpeechBubble, Badge, Slider, ProgressBar...)
  components/characters/ (Alice.tsx, Bob.tsx)
  components/transitions/ (ChapterTransition.tsx)
  lib/quantum/ (tiny pure-TS helpers: sampling a measurement from amplitudes, later complex numbers and gates)
  store/progress.ts
  styles/tokens.css
docs/SPEC.md
Each chapter is a self-contained component built from pinned/scrubbed "scenes". The Hook and Chapters 01-07 are all active, with optional experimental gated reveal controlled by `src/config/features.ts` (`GATED_NAVIGATION`).

## Global UX
- Slim top-left progress path: 8 stops (Hook + 7 chapters), current one highlighted, completed ones get a star. Clicking a completed stop scrolls to it.
- Each chapter has 1-3 "checkpoints": small interactive challenges that award a star. Stars persist. Never block scrolling if a checkpoint isn't done (soft gate: show a nudge, not a wall).
- Chapter transitions: when a chapter ends, a full-screen colour shape wipes in from the CTA button in that chapter's accent colour, then a title card ("Chapter 02 · The Mathematics", level badge, one-line teaser) holds ~1s, then wipes out into the next chapter. Max 1.5s total, skippable by scrolling.
- Desktop first; must be fully usable on a phone (stack layouts, larger tap targets).
- Keyboard accessible, visible focus rings, aria labels on interactive widgets.

## Concept ownership map (NO overlap; a chapter must not teach what another owns)
- Hook: the problem only. Alice must send Bob something that can't be copied and can't survive being shipped. No definitions, no jargon beyond a teased "no-cloning" rule felt as a mechanic.
- Ch01 The Quantum World: bit vs qubit, superposition, amplitude -> probability (REAL, non-negative amplitudes only), measurement collapses the state. Ket labels |0> and |1> appear as names only. NO phase, NO complex numbers, NO Bloch sphere, NO gates, NO entanglement.
- Ch02 The Mathematics: state as a vector, complex amplitudes and phase, the Bloch sphere (user places and reads states). NO gates, NO two-qubit states.
- Ch03 Entanglement: two-qubit states, Bell state as a given resource (not how to build it), perfect correlations, "same random answer", why it cannot send a message by itself. NO circuit/gates.
- Ch04 The Protocol: the three qubits, the gates (H, CNOT, X, Z) introduced as protocol tools, Bell measurement, the two classical bits, Bob's corrections, and WHY no-cloning isn't violated (the original is destroyed). Walkthrough, not the hands-on lab.
- Ch05 Teleportation Lab: hands-on run of the full protocol on a user-chosen unknown state. Includes the "skip the classical bits" toggle showing Bob's side looks random until the bits arrive (this is the no-faster-than-light demonstration). Ends with a fidelity check.
- Ch06 Test Your Understanding: MCQs, scenario questions, final challenge.
- Ch07 Beyond Teleportation: real-world limits (noise, loss over distance), quantum repeaters and entanglement swapping (interactive chain of links), applications (QKD, quantum internet), what's still unsolved.
