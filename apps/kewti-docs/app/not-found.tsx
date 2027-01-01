import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '404 - Page Not Found',
  description: 'The documentation page you requested could not be found.',
  robots: {
    index: false,
    follow: true,
  },
};

const animationStyles = `
  /* Whole logo subtle floating breath, scanning tilt, then shrug lift */
  @keyframes kewti-scan-rig {
    0%, 7%, 57%, 91%, 100% {
      transform: translateY(0px) rotate(0deg);
    }
    21%, 26% {
      transform: translateY(-2px) rotate(-11deg);
    }
    41%, 47% {
      transform: translateY(2px) rotate(11deg);
    }
    60% {
      transform: translateY(1.5px) rotate(0deg);
    }
    66%, 83% {
      transform: translateY(-5px) rotate(-1.5deg);
    }
  }

  /* Piece 1 (left stem + top bar): subtle parallax while scanning, shrugs up-left when empty */
  @keyframes kewti-piece-1 {
    0%, 58%, 91%, 100% {
      transform: translate(0px, 0px) rotate(0deg);
    }
    21%, 26% {
      transform: translate(-1px, -1px) rotate(-1.5deg);
    }
    41%, 47% {
      transform: translate(-1px, 1px) rotate(1.5deg);
    }
    60% {
      transform: translate(0px, 1px) rotate(0deg);
    }
    66%, 83% {
      transform: translate(-5px, -7px) rotate(-8deg);
    }
  }

  /* Piece 2 (right arm + leg): leads the scan, shrugs up-right when empty */
  @keyframes kewti-piece-2 {
    0%, 58%, 91%, 100% {
      transform: translate(0px, 0px) rotate(0deg);
    }
    21%, 26% {
      transform: translate(1.5px, -1px) rotate(-1deg);
    }
    41%, 47% {
      transform: translate(1.5px, 1px) rotate(1deg);
    }
    60% {
      transform: translate(0px, 1px) rotate(0deg);
    }
    66%, 83% {
      transform: translate(6px, -8px) rotate(10deg);
    }
  }

  /* Searchlight beam: powers on with a crisp flicker, scans, then flickers out */
  @keyframes kewti-beam {
    0%, 4% { opacity: 0; }
    6% { opacity: 0.9; }
    7.5% { opacity: 0.35; }
    9.5%, 52% { opacity: 1; }
    54% { opacity: 0.25; }
    55.5% { opacity: 0.75; }
    58%, 100% { opacity: 0; }
  }

  /* Upper document icon illuminates when beam sweeps up */
  @keyframes kewti-doc-top {
    0%, 13%, 34%, 100% {
      opacity: 0.2;
      transform: translate(244px, 26px);
    }
    20%, 27% {
      opacity: 0.95;
      transform: translate(244px, 24px);
    }
  }

  /* Lower document icon illuminates when beam sweeps down */
  @keyframes kewti-doc-bottom {
    0%, 33%, 55%, 100% {
      opacity: 0.2;
      transform: translate(256px, 118px);
    }
    40%, 48% {
      opacity: 0.95;
      transform: translate(256px, 120px);
    }
  }

  /* Staggered "???" shrug marks popping in above the logo */
  @keyframes kewti-q-1 {
    0%, 60%, 89%, 100% {
      opacity: 0;
      transform: translateY(8px) scale(0.5) rotate(-14deg);
    }
    65% {
      opacity: 1;
      transform: translateY(-3px) scale(1.1) rotate(-14deg);
    }
    69%, 83% {
      opacity: 1;
      transform: translateY(0px) scale(1) rotate(-14deg);
    }
  }

  @keyframes kewti-q-2 {
    0%, 63%, 89%, 100% {
      opacity: 0;
      transform: translateY(8px) scale(0.5) rotate(-2deg);
    }
    68% {
      opacity: 1;
      transform: translateY(-4px) scale(1.1) rotate(-2deg);
    }
    72%, 83% {
      opacity: 1;
      transform: translateY(0px) scale(1) rotate(-2deg);
    }
  }

  @keyframes kewti-q-3 {
    0%, 66%, 89%, 100% {
      opacity: 0;
      transform: translateY(8px) scale(0.5) rotate(14deg);
    }
    71% {
      opacity: 1;
      transform: translateY(-3px) scale(1.1) rotate(14deg);
    }
    75%, 83% {
      opacity: 1;
      transform: translateY(0px) scale(1) rotate(14deg);
    }
  }

  .kewti-scan-rig {
    transform-origin: 68px 66px;
    animation: kewti-scan-rig 7.2s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
  }
  .kewti-piece-1 {
    transform-origin: 48px 62px;
    animation: kewti-piece-1 7.2s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
  }
  .kewti-piece-2 {
    transform-origin: 86px 74px;
    animation: kewti-piece-2 7.2s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
  }
  .kewti-beam {
    animation: kewti-beam 7.2s linear infinite;
  }
  .kewti-doc-top {
    animation: kewti-doc-top 7.2s ease-in-out infinite;
  }
  .kewti-doc-bottom {
    animation: kewti-doc-bottom 7.2s ease-in-out infinite;
  }
  .kewti-q-1,
  .kewti-q-2,
  .kewti-q-3 {
    transform-box: fill-box;
    transform-origin: center;
  }
  .kewti-q-1 {
    animation: kewti-q-1 7.2s ease-out infinite;
  }
  .kewti-q-2 {
    animation: kewti-q-2 7.2s ease-out infinite;
  }
  .kewti-q-3 {
    animation: kewti-q-3 7.2s ease-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    .kewti-scan-rig,
    .kewti-piece-1,
    .kewti-piece-2,
    .kewti-beam,
    .kewti-doc-top,
    .kewti-doc-bottom,
    .kewti-q-1,
    .kewti-q-2,
    .kewti-q-3 {
      animation: none !important;
    }
    .kewti-beam {
      opacity: 0.75;
    }
    .kewti-doc-top {
      opacity: 0.6;
      transform: translate(244px, 26px);
    }
    .kewti-doc-bottom {
      opacity: 0.6;
      transform: translate(256px, 118px);
    }
    .kewti-q-1 {
      opacity: 0.9;
      transform: rotate(-14deg);
    }
    .kewti-q-2 {
      opacity: 0.9;
      transform: rotate(-2deg);
    }
    .kewti-q-3 {
      opacity: 0.9;
      transform: rotate(14deg);
    }
  }
`;

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-16 text-center">
      <style dangerouslySetInnerHTML={{ __html: animationStyles }} />

      {/* Kewti Scanner Stage */}
      <div className="relative w-full max-w-md">
        <svg
          viewBox="0 0 360 190"
          className="mx-auto h-auto w-full max-w-[360px] text-foreground"
          role="img"
          aria-label="Kewti logo scanning documents, shrugging, and finding nothing"
        >
          <defs>
            {/* Volumetric orange scanner cone gradient */}
            <linearGradient id="kewti-beam-grad" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.42" />
              <stop offset="55%" stopColor="#f97316" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
            </linearGradient>

            {/* Subtle background coordinate dot grid */}
            <pattern
              id="kewti-dot-grid"
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1" fill="currentColor" fillOpacity="0.14" />
            </pattern>

            {/* Soft fade mask for the dot grid */}
            <radialGradient id="kewti-grid-fade" cx="55%" cy="50%" r="50%">
              <stop offset="0%" stopColor="white" stopOpacity="1" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="kewti-grid-mask">
              <rect width="360" height="190" fill="url(#kewti-grid-fade)" />
            </mask>
          </defs>

          {/* Subtle masked dot grid */}
          <rect
            width="360"
            height="190"
            fill="url(#kewti-dot-grid)"
            mask="url(#kewti-grid-mask)"
            aria-hidden="true"
          />

          {/* Staggered "???" shrug marks above the logo */}
          <g aria-hidden="true">
            <text
              x="56"
              y="42"
              textAnchor="middle"
              fill="#f97316"
              fontSize="17"
              fontWeight="800"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              className="kewti-q-1"
            >
              ?
            </text>
            <text
              x="86"
              y="29"
              textAnchor="middle"
              fill="#f97316"
              fontSize="22"
              fontWeight="800"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              className="kewti-q-2"
            >
              ?
            </text>
            <text
              x="118"
              y="26"
              textAnchor="middle"
              fill="#f97316"
              fontSize="18"
              fontWeight="800"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              className="kewti-q-3"
            >
              ?
            </text>
          </g>

          {/* Simple Document Icon #1 (Upper Scan Target) */}
          <g className="kewti-doc-top" aria-hidden="true">
            <path
              d="M 0,4 A 4,4 0 0 1 4,0 L 22,0 L 34,12 L 34,38 A 4,4 0 0 1 30,42 L 4,42 A 4,4 0 0 1 0,38 Z"
              fill="none"
              stroke="#f97316"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M 22,0 L 22,12 L 34,12"
              fill="none"
              stroke="#f97316"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <line
              x1="8"
              y1="21"
              x2="26"
              y2="21"
              stroke="currentColor"
              strokeOpacity="0.5"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="8"
              y1="28"
              x2="26"
              y2="28"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="8"
              y1="35"
              x2="18"
              y2="35"
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>

          {/* Simple Document Icon #2 (Lower Scan Target) */}
          <g className="kewti-doc-bottom" aria-hidden="true">
            <path
              d="M 0,4 A 4,4 0 0 1 4,0 L 22,0 L 34,12 L 34,38 A 4,4 0 0 1 30,42 L 4,42 A 4,4 0 0 1 0,38 Z"
              fill="none"
              stroke="#f97316"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M 22,0 L 22,12 L 34,12"
              fill="none"
              stroke="#f97316"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <line
              x1="8"
              y1="21"
              x2="26"
              y2="21"
              stroke="currentColor"
              strokeOpacity="0.5"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="8"
              y1="28"
              x2="26"
              y2="28"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="8"
              y1="35"
              x2="18"
              y2="35"
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>

          {/* Exact 2-Piece Kewti Logo + Attached Light Beam */}
          <g transform="translate(36, 42) scale(0.86)">
            <g className="kewti-scan-rig">
              {/* Piece 1: Left vertical stem + upper sloped wing */}
              <g className="kewti-piece-1">
                <polygon
                  points="18,43 92,15 92,43 45,61.5 45,105 18,105"
                  fill="currentColor"
                />
              </g>

              {/* Piece 2: Right leg + horizontal emitter arm */}
              <g className="kewti-piece-2">
                {/* Volumetric orange scanner beam emitted from the right face */}
                <g className="kewti-beam" aria-hidden="true">
                  <polygon
                    points="122,52 297,24 297,108 122,80"
                    fill="url(#kewti-beam-grad)"
                  />
                  {/* Crisp emitter edge */}
                  <line
                    x1="122"
                    y1="53"
                    x2="122"
                    y2="79"
                    stroke="#f97316"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </g>

                <polygon
                  points="52,67 90,52 122,52 122,80 81,80 99,105 72,105"
                  fill="currentColor"
                />
              </g>
            </g>
          </g>
        </svg>
      </div>

      {/* 404 Copy */}
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
        Page not found
      </h1>

      <p className="mt-3 max-w-md text-sm text-fd-muted-foreground sm:text-base">
        Kewti scanned the docs and came up empty. This page doesn&apos;t exist
        or may have moved.
      </p>

      {/* Navigation Link */}
      <div className="mt-8">
        <Link
          href="/docs"
          className="inline-flex rounded-sm bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600"
        >
          Back to Docs
        </Link>
      </div>
    </main>
  );
}