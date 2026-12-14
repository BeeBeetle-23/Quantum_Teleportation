# Teleport Canvas

An interactive, scroll-driven course that teaches **quantum teleportation** and **entanglement swapping**. Built for the Quantum Communication track of our DAA hackathon: *show how qubits travel when they can't be copied.*

No equations to memorise. You learn by poking things: dials, spheres, shared coins, and a lot of Alice and Bob.

## The journey

| # | Section | What you do |
|---|---------|-------------|
| 0 | The Hook | Feel the problem: you can copy a postcard, but you can't copy a qubit |
| 1 | The Quantum World | Bits vs qubits, superposition, amplitudes, measurement |
| 2 | The Mathematics | States as arrows, phase, the Bloch sphere |
| 3 | Entanglement | Bell pairs, perfect correlations, the shared resource |
| 4 | The Protocol | Three qubits, gates, measurement, corrections |
| 5 | Teleportation Lab | Run the full teleportation experiment yourself |
| 6 | Test Your Understanding | MCQs, scenarios, a final challenge |
| 7 | Beyond Teleportation | Noise, quantum repeaters, entanglement swapping, applications |

Every chapter teaches only what it owns, with no repeats. The full ownership map lives in [`docs/SPEC.md`](docs/SPEC.md).

## Status

- [x] The Hook
- [x] Chapter 01: The Quantum World
- [ ] Chapter 02: The Mathematics
- [ ] Chapter 03: Entanglement
- [ ] Chapter 04: The Protocol
- [ ] Chapter 05: Teleportation Lab
- [ ] Chapter 06: Test Your Understanding
- [ ] Chapter 07: Beyond Teleportation

## Tech stack

- React + TypeScript + Vite
- Tailwind CSS
- GSAP + ScrollTrigger and Lenis for scroll-driven scenes and smooth scrolling
- Framer Motion for UI micro-interactions
- Zustand for progress (saved in the browser)
- Three.js with react-three-fiber for the Bloch sphere (Chapter 02 onward)
- Vitest for the small quantum helper library
- Fonts: Fredoka, Nunito, JetBrains Mono

## Getting started

```bash
git clone https://github.com/BeeBeetle-23/Quantum_Teleportation.git
cd Quantum_Teleportation
npm install
npm run dev
```

Other commands:

```bash
npm run build      # production build
npm run preview    # preview the production build
npx vitest run     # run the tests
```

## Project structure

```
src/
  chapters/              one component per chapter (Hook, Ch01...Ch07)
  components/
    characters/          Alice and Bob
    transitions/         chapter-to-chapter transitions
    ui/                  buttons, cards, speech bubbles, progress path
    quantum/             shared interactive pieces (dials, histograms...)
  lib/quantum/           small, tested quantum maths helpers
  store/                 learner progress
  styles/                design tokens
docs/SPEC.md             design system, stack and concept ownership map
```

## Design principles

- **Scroll-driven and hands-on.** Every animation teaches something, every interaction has a purpose.
- **Math-light.** Intuition first. Numbers appear only when they earn their place.
- **No overlap.** A concept is taught in exactly one chapter.
- **Accessible.** Keyboard operable, reduced-motion friendly, usable on a phone.

## Team

_Add team member names here._