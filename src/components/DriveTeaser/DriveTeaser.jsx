import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import { PlayerF1 } from '../race/Cars';
import { createCarState } from '../../lib/drift-physics';

/* The race car from /drift on a turntable. It only renders while it is on
   screen, and stands still for visitors who prefer reduced motion. */
function Turntable({ still }) {
  const group = useRef();
  const car = useMemo(() => createCarState(0, 0, 0), []);
  const carRef = useCallback(() => car, [car]);
  useFrame(({ pointer }, dt) => {
    if (still || !group.current) return;
    group.current.rotation.y += Math.min(dt, 0.05) * (0.3 + pointer.x * 0.5);
  });
  return (
    <group ref={group} rotation={[0, 0.5, 0]}>
      <PlayerF1 carRef={carRef} accent="#FF7C00" />
      <mesh position={[0, -0.06, 0]}>
        <cylinderGeometry args={[3.5, 3.6, 0.1, 64]} />
        <meshStandardMaterial color="#1b1c20" roughness={0.7} />
      </mesh>
    </group>
  );
}

export default function DriveTeaser() {
  const root = useRef(null);
  const [visible, setVisible] = useState(false);
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '80px' });
    io.observe(root.current);
    return () => io.disconnect();
  }, []);

  return (
    <Link
      ref={root}
      to="/drift"
      data-cursor="Drive"
      className="group relative block rounded-2xl border border-border overflow-hidden bg-surface no-underline"
      aria-label="Play the racing game"
    >
      <div className="h-[340px] md:h-[440px]">
        <Canvas camera={{ position: [4.6, 2.3, 5.4], fov: 40 }} dpr={[1, 1.5]} frameloop={visible ? (still ? 'demand' : 'always') : 'never'}>
          <hemisphereLight args={['#ffffff', '#26282e', 1.5]} />
          <directionalLight position={[4, 7, 3]} intensity={2.6} />
          <directionalLight position={[-6, 3, -4]} intensity={1.6} color="#9dc1ff" />
          <Turntable still={still} />
        </Canvas>
      </div>

      <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 flex flex-wrap items-end justify-between gap-4 pointer-events-none bg-gradient-to-t from-black/80 to-transparent">
        <div>
          <div className="font-bold text-text-bright" style={{ fontSize: 'clamp(20px,2.4vw,30px)', letterSpacing: '-0.02em' }}>
            Three laps, seven rivals.<br />You start fifth.
          </div>
        </div>
        <div className="text-[15px] text-text group-hover:text-text transition-colors border-b border-white/20 group-hover:border-white pb-0.5">
          Play the race
        </div>
      </div>
    </Link>
  );
}
