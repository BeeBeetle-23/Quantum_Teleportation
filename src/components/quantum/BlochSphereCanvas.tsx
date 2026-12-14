import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  blochToCartesian,
  cartesianToBloch,
  type BlochAngles,
  type BlochVector,
} from '../../lib/quantum/bloch';

interface BlochSphereCanvasProps {
  angles: BlochAngles;
  onChangeAngles?: (angles: BlochAngles) => void;
  interactive?: boolean;
  targetAngles?: BlochAngles | null;
  targetLabel?: string;
}

function blochToThree(v: BlochVector): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.z, -v.y);
}

function threeToBloch(v: THREE.Vector3): BlochVector {
  return { x: v.x, y: -v.z, z: v.y };
}

function createRingPoints(
  radius: number,
  plane: 'equator' | 'meridianX' | 'meridianZ',
  segments = 72,
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = (i / segments) * Math.PI * 2;
    const c = Math.cos(t) * radius;
    const s = Math.sin(t) * radius;
    if (plane === 'equator') pts.push(new THREE.Vector3(c, 0, s));
    else if (plane === 'meridianX') pts.push(new THREE.Vector3(c, s, 0));
    else pts.push(new THREE.Vector3(0, s, c));
  }
  return pts;
}

function InkLine({ points, color = '#1E1B3A' }: { points: THREE.Vector3[]; color?: string }) {
  const lineObj = useMemo(() => {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({ color });
    return new THREE.Line(geometry, material);
  }, [points, color]);

  useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    };
  }, [lineObj]);

  return <primitive object={lineObj} />;
}

function StateArrow({
  tip,
  color = '#FF5C7A',
  scale = 1,
}: {
  tip: THREE.Vector3;
  color?: string;
  scale?: number;
}) {
  const length = tip.length();
  const dir = useMemo(() => tip.clone().normalize(), [tip]);
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return q;
  }, [dir]);

  const shaftLen = Math.max(0.05, length - 0.18);
  const shaftMid = dir.clone().multiplyScalar(shaftLen / 2);
  const conePos = dir.clone().multiplyScalar(length - 0.09);

  return (
    <group>
      {/* Shaft */}
      <mesh position={shaftMid} quaternion={quat}>
        <cylinderGeometry args={[0.032 * scale, 0.032 * scale, shaftLen, 16]} />
        <meshBasicMaterial color="#1E1B3A" />
      </mesh>
      {/* Cone head */}
      <mesh position={conePos} quaternion={quat}>
        <coneGeometry args={[0.085 * scale, 0.2 * scale, 18]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Tip outline + knob */}
      <mesh position={tip}>
        <sphereGeometry args={[0.082 * scale, 18, 18]} />
        <meshBasicMaterial color="#1E1B3A" />
      </mesh>
      <mesh position={tip}>
        <sphereGeometry args={[0.058 * scale, 18, 18]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

function BlochScene({
  angles,
  onChangeAngles,
  interactive = true,
  targetAngles,
}: BlochSphereCanvasProps) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);
  const draggingRef = useRef(false);
  const hitMeshRef = useRef<THREE.Mesh>(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.rotateSpeed = 0.75;
    controlsRef.current = controls;

    let rafId = 0;
    const update = () => {
      controls.update();
      rafId = window.requestAnimationFrame(update);
    };
    rafId = window.requestAnimationFrame(update);

    return () => {
      window.cancelAnimationFrame(rafId);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl]);

  useEffect(() => {
    if (!interactive || !onChangeAngles) return;

    const projectPointerToSphere = (clientX: number, clientY: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      if (hitMeshRef.current) {
        const hits = raycaster.intersectObject(hitMeshRef.current, false);
        if (hits.length > 0) {
          const unit = hits[0].point.clone().normalize();
          onChangeAngles(cartesianToBloch(threeToBloch(unit)));
          return;
        }
      }
      // Fallback: intersect ray with plane through origin facing camera, then normalize to edge
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const plane = new THREE.Plane(camDir, 0);
      const out = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(plane, out) && out.lengthSq() > 0.0001) {
        out.normalize();
        onChangeAngles(cartesianToBloch(threeToBloch(out)));
      }
    };

    const onWindowMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      projectPointerToSphere(e.clientX, e.clientY);
    };

    const onWindowUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      if (controlsRef.current) {
        controlsRef.current.enabled = true;
      }
      gl.domElement.style.cursor = 'grab';
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);
    return () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
    };
  }, [camera, gl, interactive, onChangeAngles, raycaster]);

  const handleSpherePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || !onChangeAngles) return;
    e.stopPropagation();
    draggingRef.current = true;
    if (controlsRef.current) {
      controlsRef.current.enabled = false;
    }
    gl.domElement.style.cursor = 'grabbing';
    const unit = e.point.clone().normalize();
    onChangeAngles(cartesianToBloch(threeToBloch(unit)));
  };

  const tip = useMemo(() => blochToThree(blochToCartesian(angles)), [angles]);
  const targetTip = useMemo(
    () => (targetAngles ? blochToThree(blochToCartesian(targetAngles)) : null),
    [targetAngles],
  );

  const equatorPts = useMemo(() => createRingPoints(1.01, 'equator'), []);
  const meridianXPts = useMemo(() => createRingPoints(1.01, 'meridianX'), []);
  const meridianZPts = useMemo(() => createRingPoints(1.01, 'meridianZ'), []);
  const verticalAxisPts = useMemo(
    () => [new THREE.Vector3(0, -1.08, 0), new THREE.Vector3(0, 1.08, 0)],
    [],
  );
  const horizontalAxisPts = useMemo(
    () => [new THREE.Vector3(-1.08, 0, 0), new THREE.Vector3(1.08, 0, 0)],
    [],
  );

  return (
    <group>
      {/* Flat toon shell */}
      <mesh>
        <sphereGeometry args={[0.99, 36, 36]} />
        <meshBasicMaterial color="#FFF8EC" transparent opacity={0.82} />
      </mesh>

      {/* Interactive surface hit target */}
      <mesh ref={hitMeshRef} onPointerDown={handleSpherePointerDown}>
        <sphereGeometry args={[1.05, 32, 32]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Crisp dark ink gridlines & axes */}
      <InkLine points={equatorPts} />
      <InkLine points={meridianXPts} />
      <InkLine points={meridianZPts} />
      <InkLine points={verticalAxisPts} />
      <InkLine points={horizontalAxisPts} color="#55507A" />

      {/* Pole markers: North |0> sky, South |1> sun-orange */}
      <mesh position={[0, 1.04, 0]}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshBasicMaterial color="#1E1B3A" />
      </mesh>
      <mesh position={[0, 1.04, 0]}>
        <sphereGeometry args={[0.065, 16, 16]} />
        <meshBasicMaterial color="#3A9BFF" />
      </mesh>

      <mesh position={[0, -1.04, 0]}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshBasicMaterial color="#1E1B3A" />
      </mesh>
      <mesh position={[0, -1.04, 0]}>
        <sphereGeometry args={[0.065, 16, 16]} />
        <meshBasicMaterial color="#FF9A1F" />
      </mesh>

      {/* Equator landmark dots: phi=0 (|0>+|1>) and phi=180 (|0>-|1>) */}
      <mesh position={[1.03, 0, 0]}>
        <sphereGeometry args={[0.055, 14, 14]} />
        <meshBasicMaterial color="#FFD23F" />
      </mesh>
      <mesh position={[-1.03, 0, 0]}>
        <sphereGeometry args={[0.055, 14, 14]} />
        <meshBasicMaterial color="#7B5CFF" />
      </mesh>

      {/* Center origin dot */}
      <mesh>
        <sphereGeometry args={[0.045, 14, 14]} />
        <meshBasicMaterial color="#1E1B3A" />
      </mesh>

      {/* Optional true mystery point arrow */}
      {targetTip && <StateArrow tip={targetTip} color="#3DDC84" scale={0.92} />}

      {/* User / active qubit state arrow */}
      <StateArrow tip={tip} color="#FF5C7A" />
    </group>
  );
}

export default function BlochSphereCanvas(props: BlochSphereCanvasProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [2.1, 1.35, 2.25], fov: 38 }}
      style={{ width: '100%', height: '100%', touchAction: 'pan-y', cursor: 'grab' }}
    >
      <color attach="background" args={['#E5F2FF']} />
      <BlochScene {...props} />
    </Canvas>
  );
}
