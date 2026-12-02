// src/components/TeddyMascot.jsx
import React from 'react';

/**
 * Frameless, full-body kawaii teddy mascot wearing a royal-blue WMD uniform
 * with the WMD logo patch on the left chest. Each `danceVariant` ('kavita' |
 * 'shakti' | 'linda') drives distinct whole-body animations in CSS.
 */
function TeddyMascot({ danceVariant = 'kavita', label = 'WMD Teddy Mascot' }) {
  return (
    <svg
      className={`am-teddy-svg am-teddy-svg--${danceVariant}`}
      viewBox="0 0 120 140"
      role="img"
      aria-label={label}
    >
      {/* Soft ground shadow that pulses as the teddy jumps */}
      <ellipse className="teddy-shadow" cx="60" cy="133" rx="28" ry="5" fill="rgba(30, 27, 75, 0.12)" />

      {/* Whole-body dance container */}
      <g className="teddy-body-group">
        {/* Left Leg */}
        <g className="teddy-leg-left">
          <rect x="39" y="102" width="16" height="24" rx="8" fill="#d99b66" stroke="#7c4a21" strokeWidth="2.5" />
          <ellipse cx="47" cy="124" rx="10" ry="6.5" fill="#c6834b" stroke="#7c4a21" strokeWidth="2.5" />
          <ellipse cx="47" cy="124" rx="5" ry="3" fill="#f6d5b0" />
        </g>

        {/* Right Leg */}
        <g className="teddy-leg-right">
          <rect x="65" y="102" width="16" height="24" rx="8" fill="#d99b66" stroke="#7c4a21" strokeWidth="2.5" />
          <ellipse cx="73" cy="124" rx="10" ry="6.5" fill="#c6834b" stroke="#7c4a21" strokeWidth="2.5" />
          <ellipse cx="73" cy="124" rx="5" ry="3" fill="#f6d5b0" />
        </g>

        {/* Left Arm (behind/side of torso) */}
        <g className="teddy-arm-left">
          <rect
            x="16"
            y="68"
            width="16"
            height="32"
            rx="8"
            transform="rotate(24 24 72)"
            fill="#d99b66"
            stroke="#7c4a21"
            strokeWidth="2.5"
          />
          {/* Blue uniform sleeve */}
          <path
            d="M21 66 L35 64 L32 82 L17 79 Z"
            fill="#1e40af"
            stroke="#102566"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>

        {/* Right Arm */}
        <g className="teddy-arm-right">
          <rect
            x="88"
            y="68"
            width="16"
            height="32"
            rx="8"
            transform="rotate(-24 96 72)"
            fill="#d99b66"
            stroke="#7c4a21"
            strokeWidth="2.5"
          />
          {/* Blue uniform sleeve */}
          <path
            d="M85 64 L99 66 L103 79 L88 82 Z"
            fill="#1e40af"
            stroke="#102566"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>

        {/* Torso with Royal Blue Polo Uniform */}
        <g className="teddy-torso">
          <rect
            x="33"
            y="63"
            width="54"
            height="46"
            rx="19"
            fill="#1e40af"
            stroke="#102566"
            strokeWidth="2.5"
          />
          {/* Polo collar & placket */}
          <path
            d="M46 63 L60 74 L74 63"
            fill="#1d4ed8"
            stroke="#102566"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="60" y1="74" x2="60" y2="85" stroke="#102566" strokeWidth="2.2" strokeLinecap="round" />

          {/* WMD Logo Patch on the Left Side of the Uniform (Bear's Left Chest) */}
          <g transform="translate(65, 76)">
            <rect
              x="0"
              y="0"
              width="17"
              height="17"
              rx="4"
              fill="#ffffff"
              stroke="#072b61"
              strokeWidth="1.2"
            />
            {/* Tiny navy lion/crown emblem */}
            <circle cx="8.5" cy="5.6" r="3" fill="#072b61" />
            <circle cx="8.5" cy="5.8" r="1.5" fill="#ffffff" />
            <text
              x="8.5"
              y="14.2"
              textAnchor="middle"
              fontSize="5.2"
              fontWeight="900"
              fontFamily="Inter, Arial, sans-serif"
              fill="#072b61"
              letterSpacing="-0.2"
            >
              WMD
            </text>
          </g>
        </g>

        {/* Cute Round Head */}
        <g className="teddy-head">
          {/* Left & Right Ears */}
          <circle cx="32" cy="22" r="11" fill="#d99b66" stroke="#7c4a21" strokeWidth="2.5" />
          <circle cx="32" cy="22" r="6" fill="#f3c497" />
          <circle cx="88" cy="22" r="11" fill="#d99b66" stroke="#7c4a21" strokeWidth="2.5" />
          <circle cx="88" cy="22" r="6" fill="#f3c497" />

          {/* Head Shape */}
          <ellipse cx="60" cy="40" rx="33" ry="29" fill="#e4ac78" stroke="#7c4a21" strokeWidth="2.5" />

          {/* Muzzle */}
          <ellipse cx="60" cy="48" rx="13.5" ry="10.5" fill="#fce7cf" />

          {/* Rosy Cheeks */}
          <ellipse cx="38" cy="46" rx="5.5" ry="3.4" fill="#ff8fa3" opacity="0.8" />
          <ellipse cx="82" cy="46" rx="5.5" ry="3.4" fill="#ff8fa3" opacity="0.8" />

          {/* Big Sparkling Kawaii Eyes */}
          <circle cx="45" cy="37" r="4.4" fill="#3b2110" />
          <circle cx="43.6" cy="35.3" r="1.7" fill="#ffffff" />
          <circle cx="46.5" cy="38.5" r="0.8" fill="#ffffff" />

          <circle cx="75" cy="37" r="4.4" fill="#3b2110" />
          <circle cx="73.6" cy="35.3" r="1.7" fill="#ffffff" />
          <circle cx="76.5" cy="38.5" r="0.8" fill="#ffffff" />

          {/* Cute Eyebrows */}
          <path d="M41 29 Q45 27 49 29" fill="none" stroke="#7c4a21" strokeWidth="2" strokeLinecap="round" />
          <path d="M71 29 Q75 27 79 29" fill="none" stroke="#7c4a21" strokeWidth="2" strokeLinecap="round" />

          {/* Nose & Sweet :3 Smile */}
          <ellipse cx="60" cy="44.5" rx="4.2" ry="2.8" fill="#5c3317" />
          <path
            d="M54 50 Q57 53.5 60 50 Q63 53.5 66 50"
            fill="none"
            stroke="#5c3317"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}

export default TeddyMascot;
