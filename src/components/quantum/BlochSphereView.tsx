import {
  Component,
  lazy,
  Suspense,
  useMemo,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import type { BlochAngles } from '../../lib/quantum/bloch';
import { BlochSphereFallback } from './BlochSphereFallback';

const LazyBlochSphereCanvas = lazy(() => import('./BlochSphereCanvas'));

function hasWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Fall back silently to static 2D projection
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface BlochSphereViewProps {
  angles: BlochAngles;
  onChangeAngles?: (angles: BlochAngles) => void;
  interactive?: boolean;
  targetAngles?: BlochAngles | null;
  heightClass?: string;
}

export function BlochSphereView({
  angles,
  onChangeAngles,
  interactive = true,
  targetAngles = null,
  heightClass = 'h-72 sm:h-80',
}: BlochSphereViewProps) {
  const webglAvailable = useMemo(() => hasWebGLSupport(), []);
  const fallbackNode = <BlochSphereFallback angles={angles} targetAngles={targetAngles} />;

  return (
    <div
      className={[
        'relative w-full rounded-[20px] border-[3px] border-[#1E1B3A] shadow-[5px_5px_0px_#1E1B3A] overflow-hidden bg-[#E5F2FF]',
        heightClass,
      ].join(' ')}
    >
      {webglAvailable ? (
        <CanvasErrorBoundary fallback={fallbackNode}>
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center font-mono text-sm font-bold text-[#1E1B3A]">
                Loading 3D sphere...
              </div>
            }
          >
            <LazyBlochSphereCanvas
              angles={angles}
              onChangeAngles={onChangeAngles}
              interactive={interactive}
              targetAngles={targetAngles}
            />
          </Suspense>
        </CanvasErrorBoundary>
      ) : (
        fallbackNode
      )}

      {/* Crisp corner pole legend */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
        <span className="px-2 py-0.5 rounded-full bg-[#3A9BFF] border-[2px] border-[#1E1B3A] font-mono text-[11px] font-bold text-[#1E1B3A]">
          N: |0&gt;
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[#FF9A1F] border-[2px] border-[#1E1B3A] font-mono text-[11px] font-bold text-[#1E1B3A]">
          S: |1&gt;
        </span>
      </div>

      <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <span className="px-2.5 py-0.5 rounded-full bg-[#FFF8EC] border-[2px] border-[#1E1B3A] font-mono text-[11px] font-bold text-[#1E1B3A]">
          {webglAvailable
            ? 'Drag sphere to aim · Drag background to spin'
            : '2D Sphere View (use sliders)'}
        </span>
      </div>
    </div>
  );
}
