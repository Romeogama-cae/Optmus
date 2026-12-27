import { useEffect, useState } from 'react';

interface HeroSlide {
  id: string;
  label: string;
  image: string;
  alt: string;
}

const SLIDES: HeroSlide[] = [
  {
    id: 'robotics',
    label: 'Automatisation & précision',
    image: '/src/assets/images/hero_tech_robotics_1797775693679.jpg',
    alt: 'Bras robotisé blanc et bleu cobalt en arrière-plan technologique',
  },
  {
    id: 'logistics',
    label: 'Stock en temps réel',
    image: '/src/assets/images/hero_tech_logistics_1797775694072.jpg',
    alt: 'Entrepôt automatisé moderne éclairé en bleu saphir',
  },
];

const SLIDE_INTERVAL_MS = 5000;

export function HeroTechStream() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      aria-hidden="false"
      role="region"
      aria-roledescription="diaporama"
      aria-label="Diaporama technologique en arrière-plan"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-[#02082A] via-[#06154B] to-[#0A2575]"
    >
      {SLIDES.map((slide, index) => {
        const isActive = index === activeIndex;
        const failed = Boolean(failedIds[slide.id]);

        if (failed) return null;

        return (
          <img
            key={slide.id}
            src={slide.image}
            alt={slide.alt}
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedIds((curr) => ({ ...curr, [slide.id]: true }))
            }
            className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-[1400ms] ease-out ${
              isActive ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
            }`}
          />
        );
      })}

      {/* Measured contrast scrim for crisp hero copy legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#02082A]/95 via-[#06154B]/78 to-[#06154B]/38"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#02082A]/70 via-transparent to-[#02082A]/35"
      />

      {/* Discreet clickable slide indicator bars */}
      <div
        aria-label="Navigation des diapositives"
        className="pointer-events-auto absolute bottom-6 right-6 z-20 flex items-center gap-2"
      >
        {SLIDES.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              aria-label={`Diapositive ${index + 1} : ${slide.label}`}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => setActiveIndex(index)}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                isActive
                  ? 'w-8 bg-[#38BDF8]'
                  : 'w-3 bg-white/40 hover:bg-white/75'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
