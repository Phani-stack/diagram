import type { CSSProperties } from 'react'

const len = (n: number) => ({ '--len': n } as CSSProperties)

/** A rich, animated hand-drawn scene for the auth screen background. */
export default function SketchBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#a5d8ff]/40 blur-2xl" />
      <div className="absolute -bottom-32 -right-16 w-96 h-96 rounded-full bg-[#b2f2bb]/40 blur-2xl" />
      <div className="absolute top-1/3 right-1/4 w-40 h-40 rounded-full bg-[#ffec99]/40 blur-2xl" />
      <div className="absolute bottom-1/4 left-1/4 w-40 h-40 rounded-full bg-[#ffc9c9]/30 blur-2xl" />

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
          strokeOpacity="0.32"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Diagram window (top-left) */}
          <g className="sketch-float-slow">
            <rect className="sketch-draw" style={len(760)} x="80" y="100" width="230" height="160" rx="12" />
            <line className="sketch-draw" style={len(230)} x1="80" y1="142" x2="310" y2="142" />
            <circle cx="100" cy="121" r="4" fill="#6965db" stroke="none" />
            <circle cx="116" cy="121" r="4" fill="#6965db" stroke="none" />
            <circle cx="132" cy="121" r="4" fill="#6965db" stroke="none" />
            <line className="sketch-draw" style={len(170)} x1="104" y1="172" x2="250" y2="172" />
            <line className="sketch-draw" style={len(130)} x1="104" y1="198" x2="210" y2="198" />
            <line className="sketch-draw" style={len(190)} x1="104" y1="224" x2="270" y2="224" />
          </g>

          {/* Lightbulb (top-right) */}
          <g className="sketch-float-slow">
            <circle className="sketch-draw" style={len(420)} cx="1000" cy="180" r="58" />
            <path className="sketch-draw" style={len(130)} d="M 976 236 L 976 266 L 1024 266 L 1024 236" />
            <line className="sketch-draw" style={len(40)} x1="986" y1="278" x2="1014" y2="278" />
            <line className="sketch-draw" style={len(40)} x1="992" y1="290" x2="1008" y2="290" />
            <line className="sketch-draw" style={len(40)} x1="1000" y1="92" x2="1000" y2="70" />
            <line className="sketch-draw" style={len(40)} x1="1058" y1="122" x2="1074" y2="106" />
            <line className="sketch-draw" style={len(40)} x1="942" y1="122" x2="926" y2="106" />
            <line className="sketch-draw" style={len(40)} x1="1080" y1="180" x2="1102" y2="180" />
            <line className="sketch-draw" style={len(40)} x1="920" y1="180" x2="898" y2="180" />
          </g>

          {/* Rocket (bottom-left) */}
          <g className="sketch-float-slow">
            <path
              className="sketch-draw"
              style={len(320)}
              d="M 220 620 C 220 560, 260 518, 280 518 C 300 518, 340 560, 340 620 L 320 660 L 240 660 Z"
            />
            <circle className="sketch-draw" style={len(130)} cx="280" cy="578" r="18" />
            <path className="sketch-draw" style={len(130)} d="M 240 640 L 208 682 L 250 670" />
            <path className="sketch-draw" style={len(130)} d="M 320 640 L 352 682 L 310 670" />
            <path className="sketch-draw" style={len(110)} d="M 264 664 L 280 702 L 296 664" />
          </g>

          {/* Cloud + pencil (bottom-right) */}
          <g className="sketch-float-slow">
            <path
              className="sketch-draw"
              style={len(420)}
              d="M 900 600 C 878 600, 868 580, 884 564 C 874 544, 900 528, 920 540 C 930 518, 966 518, 976 540 C 1002 534, 1016 560, 1000 576 C 1016 592, 1000 612, 980 606 Z"
            />
            <path className="sketch-draw" style={len(210)} d="M 940 642 L 1002 580 L 1018 596 L 956 658 Z" />
            <line className="sketch-draw" style={len(40)} x1="940" y1="642" x2="956" y2="658" />
          </g>

          {/* Connecting arrows */}
          <path className="sketch-draw" style={len(320)} d="M 312 190 C 420 150, 480 220, 560 200" />
          <path className="sketch-draw" style={len(200)} d="M 560 200 L 520 190 M 560 200 L 525 216" />
          <path className="sketch-draw" style={len(320)} d="M 900 240 C 820 300, 760 260, 700 320" />
          <path className="sketch-draw" style={len(200)} d="M 700 320 L 742 314 M 700 320 L 730 342" />

          {/* Stars */}
          <path className="sketch-draw" style={len(60)} d="M 500 100 L 500 130 M 485 115 L 515 115" />
          <path className="sketch-draw" style={len(60)} d="M 700 500 L 700 530 M 685 515 L 715 515" />
          <path className="sketch-draw" style={len(60)} d="M 150 400 L 150 430 M 135 415 L 165 415" />
          <path className="sketch-draw" style={len(60)} d="M 1100 450 L 1100 480 M 1085 465 L 1115 465" />
          <path className="sketch-draw" style={len(60)} d="M 620 640 L 620 670 M 605 655 L 635 655" />
        </g>
      </svg>
    </div>
  )
}
