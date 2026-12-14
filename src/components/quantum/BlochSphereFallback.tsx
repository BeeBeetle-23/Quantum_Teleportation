import { blochToCartesian, type BlochAngles } from '../../lib/quantum/bloch';

interface BlochSphereFallbackProps {
  angles: BlochAngles;
  targetAngles?: BlochAngles | null;
}

export function BlochSphereFallback({ angles, targetAngles }: BlochSphereFallbackProps) {
  const vec = blochToCartesian(angles);
  const cx = 140;
  const cy = 140;
  const r = 92;

  // Orthographic-like angled 2.5D projection matching the 3D camera angle
  const project = (v: { x: number; y: number; z: number }) => ({
    px: cx + (v.x * 0.88 - v.y * 0.42) * r,
    py: cy - (v.z * 0.92 + v.y * 0.25) * r,
  });

  const tip = project(vec);
  const targetTip = targetAngles ? project(blochToCartesian(targetAngles)) : null;

  return (
    <svg
      viewBox="0 0 280 280"
      aria-label="2D projection of the Bloch sphere"
      className="w-full h-full bg-[#E5F2FF]"
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="#FFF8EC"
        stroke="#1E1B3A"
        strokeWidth="3.5"
      />
      {/* Equator */}
      <ellipse
        cx={cx}
        cy={cy}
        rx={r}
        ry={26}
        fill="none"
        stroke="#1E1B3A"
        strokeWidth="2.5"
        strokeDasharray="6 6"
      />
      {/* Vertical axis */}
      <line
        x1={cx}
        y1={cy - r - 10}
        x2={cx}
        y2={cy + r + 10}
        stroke="#1E1B3A"
        strokeWidth="2.5"
      />
      {/* Poles */}
      <circle cx={cx} cy={cy - r} r="8" fill="#3A9BFF" stroke="#1E1B3A" strokeWidth="2.5" />
      <text x={cx + 12} y={cy - r + 5} fontSize="13" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">
        |0&gt;
      </text>
      <circle cx={cx} cy={cy + r} r="8" fill="#FF9A1F" stroke="#1E1B3A" strokeWidth="2.5" />
      <text x={cx + 12} y={cy + r + 5} fontSize="13" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">
        |1&gt;
      </text>

      {targetTip && (
        <g>
          <line
            x1={cx}
            y1={cy}
            x2={targetTip.px}
            y2={targetTip.py}
            stroke="#3DDC84"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx={targetTip.px} cy={targetTip.py} r="8" fill="#3DDC84" stroke="#1E1B3A" strokeWidth="2.5" />
        </g>
      )}

      <line
        x1={cx}
        y1={cy}
        x2={tip.px}
        y2={tip.py}
        stroke="#1E1B3A"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx={tip.px} cy={tip.py} r="9" fill="#FF5C7A" stroke="#1E1B3A" strokeWidth="2.5" />
    </svg>
  );
}
