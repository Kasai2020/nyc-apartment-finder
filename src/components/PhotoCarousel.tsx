import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { Photo } from './ui';

type Props = { photos: string[]; alt: string };

export default function PhotoCarousel({ photos, alt }: Props) {
  const [i, setI] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = photos.length;

  useEffect(() => setI(0), [photos.join('|')]);

  const go = (d: number) => setI((x) => (n ? (x + d + n) % n : 0));

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false);
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, n]);

  const swipe = {
    onTouchStart: (e: TouchEvent) => {
      touchX.current = e.touches[0].clientX;
    },
    onTouchEnd: (e: TouchEvent) => {
      if (touchX.current === null) return;
      const dx = e.changedTouches[0].clientX - touchX.current;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
      touchX.current = null;
    },
  };

  if (!n) {
    return <Photo srcs={[]} alt={alt} className="aspect-[16/10] w-full rounded-xl" />;
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-slate-200" {...swipe}>
        <Photo
          srcs={[photos[i]]}
          alt={`${alt} photo ${i + 1}`}
          className="aspect-[16/10] w-full cursor-zoom-in"
          onClick={() => setLightbox(true)}
        />
        {n > 1 && (
          <>
            <NavButton side="left" onClick={() => go(-1)} />
            <NavButton side="right" onClick={() => go(1)} />
          </>
        )}
        <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
          {i + 1} / {n}
        </span>
      </div>

      {n > 1 && (
        <div className="scroll-thin mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {photos.map((p, idx) => (
            <button
              key={p}
              onClick={() => setI(idx)}
              className={`h-14 w-20 shrink-0 overflow-hidden rounded-md ring-2 transition ${
                idx === i ? 'ring-blue-500' : 'ring-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <Photo srcs={[p]} alt={`${alt} thumbnail ${idx + 1}`} className="h-full w-full" />
            </button>
          ))}
        </div>
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-[3000] flex animate-fade-in items-center justify-center bg-black/90"
          onClick={() => setLightbox(false)}
          {...swipe}
        >
          <img
            src={photos[i]}
            alt={`${alt} photo ${i + 1}`}
            referrerPolicy="no-referrer"
            className="max-h-[90vh] max-w-[94vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {n > 1 && (
            <>
              <NavButton side="left" big onClick={() => go(-1)} />
              <NavButton side="right" big onClick={() => go(1)} />
            </>
          )}
          <button
            className="absolute right-4 top-4 rounded-full bg-white/10 px-3 py-1.5 text-lg text-white hover:bg-white/20"
            onClick={() => setLightbox(false)}
            aria-label="Close"
          >
            ✕
          </button>
          <span className="absolute bottom-4 text-sm font-medium text-white/80">
            {i + 1} / {n}
          </span>
        </div>
      )}
    </div>
  );
}

function NavButton({ side, onClick, big }: { side: 'left' | 'right'; onClick: () => void; big?: boolean }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-black/50 font-bold text-white transition hover:bg-black/70 ${
        side === 'left' ? 'left-2' : 'right-2'
      } ${big ? 'h-12 w-12 text-2xl' : 'h-8 w-8 text-lg'}`}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
    >
      {side === 'left' ? '‹' : '›'}
    </button>
  );
}
