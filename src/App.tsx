import { lazy, Suspense } from 'react';

const WorldExperience = lazy(() => import('./scenes/WorldExperience'));

export default function App() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#141210] text-[#F2EBDC] font-mono">
          <div className="w-7 h-7 border-2 border-[#C29F5B]/30 border-t-[#C29F5B] rounded-full animate-spin mb-3" />
          <p className="text-[10px] tracking-[0.26em] uppercase text-[#C29F5B]">
            Loading Game World
          </p>
        </div>
      }
    >
      <WorldExperience />
    </Suspense>
  );
}
