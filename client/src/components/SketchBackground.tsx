import type { CSSProperties } from 'react'

const len = (n: number) => ({ '--len': n } as CSSProperties)

/** Animated hand-drawn shapes for the auth screen background. */
export default function SketchBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#a5d8ff]/40 blur-2xl" />
      <div className="absolute -bottom-32 -right-16 w-96 h-96 rounded-full bg-[#b2f2bb]/40 blur-2xl" />
      <div className="absolute top-1/3 right-1/4 w-40 h-40 rounded-full bg-[#ffec99]/40 blur-2xl" />
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="#6965db"
              strokeOpacity="0.06"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="1200" height="800" fill="url(#grid)" />
        <g
          stroke="#6965db"
          strokeOpacity="0.28"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect
            className="sketch-draw sketch-float"
            style={len(620)}
            x="110"
            y="130"
            width="190"
            height="120"
            rx="10"
          />
          <circle className="sketch-draw sketch-float" style={len(520)} cx="1000" cy="190" r="72" />
          <path
            className="sketch-draw sketch-float"
            style={len(420)}
            d="M 300 190 C 420 110, 520 260, 660 170"
          />
          <path className="sketch-draw sketch-float" style={len(320)} d="M 900 520 L 1060 630" />
          <path
            className="sketch-draw sketch-float"
            style={len(220)}
            d="M 1060 630 L 1000 560 M 1060 630 L 985 605"
          />
          <rect
            className="sketch-draw sketch-float"
            style={len(520)}
            x="170"
            y="560"
            width="170"
            height="110"
            rx="10"
          />
          <path
            className="sketch-draw sketch-float"
            style={len(420)}
            d="M 340 615 C 500 615, 610 500, 780 560"
          />
          <path
            className="sketch-draw sketch-float"
            style={len(300)}
            d="M 760 560 L 760 500 M 760 560 L 820 540"
          />
        </g>
      </svg>
    </div>
  )
}
