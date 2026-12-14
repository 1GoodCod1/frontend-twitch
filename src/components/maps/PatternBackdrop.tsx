import type { PatternBackdropId } from './backdrops';

/**
 * Кастомные динамические фоны-темы (линии, точки, аура, созвездия, импульс, волны, соты).
 * Автоматически окрашиваются в текущий цвет акцента (--stv-accent-rgb) и цвет базы (--color-canvas).
 */
export function PatternBackdrop({
  id,
  preview = false,
}: {
  id: PatternBackdropId;
  preview?: boolean;
}) {
  const baseBg = 'var(--color-canvas, #121A24)';

  if (id === 'aura') {
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
        <div
          className={preview ? 'absolute inset-0' : 'stv-aura-drift absolute -inset-[12%]'}
          style={{
            background: preview
              ? `
                radial-gradient(circle at 24% 28%, rgba(var(--stv-accent-rgb, 255,138,51), 0.55) 0%, transparent 56%),
                radial-gradient(circle at 78% 72%, rgba(var(--stv-secondary-rgb, 91,156,246), 0.42) 0%, transparent 58%),
                radial-gradient(circle at 62% 20%, rgba(255, 255, 255, 0.10) 0%, transparent 45%)
              `
              : `
                radial-gradient(ellipse 52% 46% at 22% 24%, rgba(var(--stv-accent-rgb, 255,138,51), 0.26) 0%, transparent 68%),
                radial-gradient(ellipse 50% 48% at 80% 74%, rgba(var(--stv-secondary-rgb, 91,156,246), 0.20) 0%, transparent 68%),
                radial-gradient(ellipse 38% 34% at 58% 18%, rgba(var(--stv-accent-rgb, 255,138,51), 0.12) 0%, transparent 62%)
              `,
          }}
        />
      </div>
    );
  }

  if (id === 'dots') {
    const step = preview ? 10 : 24;
    const dotAlpha = preview ? 0.55 : 0.28;
    const accentDotAlpha = preview ? 0.85 : 0.45;
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(circle at 28% 32%, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.32 : 0.16}), transparent 62%),
              radial-gradient(rgba(255, 255, 255, ${dotAlpha}) ${preview ? '1.15px' : '1.25px'}, transparent ${preview ? '1.15px' : '1.25px'}),
              radial-gradient(rgba(var(--stv-accent-rgb, 255,138,51), ${accentDotAlpha}) ${preview ? '1.25px' : '1.5px'}, transparent ${preview ? '1.25px' : '1.5px'})
            `,
            backgroundSize: `100% 100%, ${step}px ${step}px, ${step * 3}px ${step * 3}px`,
            backgroundPosition: `0 0, 0 0, ${step}px ${step}px`,
          }}
        />
        {!preview && (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 75% at 50% 45%, transparent 35%, var(--color-canvas, #121A24) 100%)',
            }}
          />
        )}
      </div>
    );
  }

  if (id === 'grid') {
    const cell = preview ? 14 : 44;
    const major = cell * 4;
    const lineAlpha = preview ? 0.16 : 0.065;
    const majorAlpha = preview ? 0.38 : 0.16;
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(ellipse 70% 55% at 50% 0%, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.34 : 0.16}), transparent 70%),
              linear-gradient(to right, rgba(var(--stv-accent-rgb, 255,138,51), ${majorAlpha}) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(var(--stv-accent-rgb, 255,138,51), ${majorAlpha}) 1px, transparent 1px),
              linear-gradient(to right, rgba(255, 255, 255, ${lineAlpha}) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255, 255, 255, ${lineAlpha}) 1px, transparent 1px)
            `,
            backgroundSize: `100% 100%, ${major}px ${major}px, ${major}px ${major}px, ${cell}px ${cell}px, ${cell}px ${cell}px`,
          }}
        />
        {!preview && (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 90% 80% at 50% 40%, transparent 40%, var(--color-canvas, #121A24) 100%)',
            }}
          />
        )}
      </div>
    );
  }

  if (id === 'lines') {
    const stripeGap = preview ? 9 : 22;
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(125deg, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.34 : 0.16}) 0%, transparent 48%, rgba(var(--stv-secondary-rgb, 91,156,246), ${preview ? 0.24 : 0.10}) 100%),
              repeating-linear-gradient(
                -45deg,
                rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.28 : 0.085}) 0px,
                rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.28 : 0.085}) 1px,
                transparent 1px,
                transparent ${stripeGap}px
              ),
              repeating-linear-gradient(
                -45deg,
                rgba(255, 255, 255, ${preview ? 0.10 : 0.035}) 0px,
                rgba(255, 255, 255, ${preview ? 0.10 : 0.035}) 1px,
                transparent 1px,
                transparent ${Math.round(stripeGap / 2)}px
              )
            `,
          }}
        />
      </div>
    );
  }

  if (id === 'plexus') {
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 72% 60% at 68% 28%, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.28 : 0.14}), transparent 68%)`,
          }}
        />
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 400 220"
          preserveAspectRatio="xMidYMid slice"
        >
          <g
            stroke={`rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.5 : 0.22})`}
            strokeWidth={preview ? '1.4' : '0.9'}
          >
            <line x1="28" y1="42" x2="112" y2="74" />
            <line x1="112" y1="74" x2="178" y2="34" />
            <line x1="112" y1="74" x2="152" y2="148" />
            <line x1="178" y1="34" x2="268" y2="68" />
            <line x1="268" y1="68" x2="236" y2="152" />
            <line x1="152" y1="148" x2="236" y2="152" />
            <line x1="268" y1="68" x2="358" y2="40" />
            <line x1="268" y1="68" x2="344" y2="136" />
            <line x1="236" y1="152" x2="344" y2="136" />
            <line x1="48" y1="166" x2="112" y2="74" />
            <line x1="48" y1="166" x2="152" y2="148" />
          </g>
          <g fill={`rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.95 : 0.55})`}>
            <circle cx="28" cy="42" r={preview ? '3' : '2.2'} />
            <circle cx="112" cy="74" r={preview ? '3.6' : '2.6'} />
            <circle cx="178" cy="34" r={preview ? '2.8' : '2'} />
            <circle cx="152" cy="148" r={preview ? '3.2' : '2.2'} />
            <circle cx="268" cy="68" r={preview ? '3.8' : '2.8'} />
            <circle cx="236" cy="152" r={preview ? '3' : '2.2'} />
            <circle cx="358" cy="40" r={preview ? '3' : '2'} />
            <circle cx="344" cy="136" r={preview ? '3.4' : '2.4'} />
            <circle cx="48" cy="166" r={preview ? '2.8' : '2'} />
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'radar') {
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
        <div
          className="absolute inset-0"
          style={{
            background: `
              conic-gradient(from 210deg at 50% 50%, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.36 : 0.15}) 0deg, transparent 75deg, transparent 360deg),
              radial-gradient(circle at 50% 50%, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.28 : 0.12}) 0%, transparent 55%)
            `,
          }}
        />
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 400 220"
          preserveAspectRatio="xMidYMid slice"
        >
          <g
            fill="none"
            stroke={`rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.42 : 0.16})`}
            strokeWidth={preview ? '1.3' : '0.9'}
          >
            <circle cx="200" cy="110" r="34" />
            <circle cx="200" cy="110" r="72" strokeDasharray="4 4" />
            <circle cx="200" cy="110" r="114" />
            <circle cx="200" cy="110" r="162" strokeOpacity="0.55" />
            <line x1="0" y1="110" x2="400" y2="110" strokeOpacity="0.45" />
            <line x1="200" y1="0" x2="200" y2="220" strokeOpacity="0.45" />
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'waves') {
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 80% 55% at 50% 100%, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.34 : 0.16}), transparent 68%)`,
          }}
        />
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
        >
          <g
            fill="none"
            stroke={`rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.52 : 0.2})`}
            strokeWidth={preview ? '1.5' : '1'}
          >
            <path d="M-20 55 C 90 15, 190 95, 420 38" />
            <path d="M-20 88 C 110 42, 210 132, 420 72" strokeOpacity="0.85" />
            <path d="M-20 122 C 125 78, 235 168, 420 108" strokeOpacity="0.7" />
            <path d="M-20 156 C 140 112, 260 198, 420 144" strokeOpacity="0.55" />
            <path d="M-20 190 C 155 148, 285 224, 420 180" strokeOpacity="0.4" />
          </g>
        </svg>
      </div>
    );
  }

  // 'hex' — Соты / техно-сетка
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: baseBg }}>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 72% 62% at 32% 26%, rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.35 : 0.16}), transparent 66%)`,
        }}
      />
      <svg className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id={preview ? 'stv-hex-pat-sm' : 'stv-hex-pat-lg'}
            width={preview ? '24' : '56'}
            height={preview ? '20.78' : '48.5'}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={
                preview
                  ? 'M12 0 L24 6.92 L24 13.86 L12 20.78 L0 13.86 L0 6.92 Z'
                  : 'M28 0 L56 16.16 L56 32.33 L28 48.5 L0 32.33 L0 16.16 Z'
              }
              fill="none"
              stroke={`rgba(var(--stv-accent-rgb, 255,138,51), ${preview ? 0.42 : 0.15})`}
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill={`url(#${preview ? 'stv-hex-pat-sm' : 'stv-hex-pat-lg'})`}
        />
      </svg>
      {!preview && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 75% at 50% 45%, transparent 32%, var(--color-canvas, #121A24) 100%)',
          }}
        />
      )}
    </div>
  );
}
