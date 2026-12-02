// src/components/TeddyMascot.jsx
import React from 'react';

function renderHairstyle(danceVariant) {
  if (danceVariant === 'kavita') {
    // Cute bouncy twin space buns with sky-blue ribbons
    return (
      <g className="teddy-hair teddy-hair--kavita">
        {/* Left bun */}
        <circle cx="38" cy="11" r="8.5" fill="#5c3317" stroke="#3b2110" strokeWidth="2" />
        <path d="M34 8 Q38 5 42 8" fill="none" stroke="#8b5a2b" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="42" cy="16" rx="4" ry="2.2" transform="rotate(-25 42 16)" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.2" />
        {/* Right bun */}
        <circle cx="82" cy="11" r="8.5" fill="#5c3317" stroke="#3b2110" strokeWidth="2" />
        <path d="M78 8 Q82 5 86 8" fill="none" stroke="#8b5a2b" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="78" cy="16" rx="4" ry="2.2" transform="rotate(25 78 16)" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.2" />
        {/* Cute swept bangs */}
        <path
          d="M42 17 Q51 25 60 19 Q69 25 78 17 Q70 11 60 12 Q50 11 42 17 Z"
          fill="#5c3317"
          stroke="#3b2110"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (danceVariant === 'shakti') {
    // Funny tall spiky/curly mohawk tuft with a cute green leaf sprout
    return (
      <g className="teddy-hair teddy-hair--shakti">
        <path
          d="M44 17 Q42 5 51 9 Q56 -2 62 7 Q70 -1 71 10 Q80 6 76 17 Q66 13 60 15 Q52 13 44 17 Z"
          fill="#4a2810"
          stroke="#2d1708"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Funny little sprout/ahoge on top */}
        <path d="M60 6 Q61 -1 66 -2" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="68" cy="-2" rx="4" ry="2.3" transform="rotate(-15 68 -2)" fill="#34d399" stroke="#15803d" strokeWidth="1.2" />
      </g>
    );
  }

  if (danceVariant === 'jay') {
    // Cool swept spiky hair for Jay
    return (
      <g className="teddy-hair teddy-hair--jay">
        <path
          d="M41 19 Q45 5 55 11 Q60 2 67 10 Q76 4 79 19 Q69 13 60 15 Q50 13 41 19 Z"
          fill="#3b2110"
          stroke="#241308"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M51 11 Q56 7 61 10" fill="none" stroke="#6b3e1b" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    );
  }

  // Linda: Fluffy curly bangs + big cute amber bow
  return (
    <g className="teddy-hair teddy-hair--linda">
      {/* Fluffy curly cloud bangs */}
      <circle cx="44" cy="18" r="6.5" fill="#6b3e1b" stroke="#3b2110" strokeWidth="1.8" />
      <circle cx="54" cy="15" r="7.5" fill="#6b3e1b" stroke="#3b2110" strokeWidth="1.8" />
      <circle cx="66" cy="15" r="7.5" fill="#6b3e1b" stroke="#3b2110" strokeWidth="1.8" />
      <circle cx="76" cy="18" r="6.5" fill="#6b3e1b" stroke="#3b2110" strokeWidth="1.8" />
      {/* Big cheerful side bow */}
      <g transform="translate(72, 10) rotate(18)">
        <path d="M0 0 L-8 -5 L-8 5 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M0 0 L8 -5 L8 5 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="0" cy="0" r="3" fill="#fde68a" stroke="#b45309" strokeWidth="1.4" />
      </g>
    </g>
  );
}

const ANIMAL_PALETTES = {
  shakti: {
    kind: 'koala',
    fur: '#94a3b8',
    furDark: '#64748b',
    stroke: '#334155',
    muzzle: '#f1f5f9',
    earInner: '#e2e8f0',
    pawPad: '#cbd5e1',
  },
  linda: {
    kind: 'owl',
    fur: '#d97706',
    furDark: '#b45309',
    stroke: '#78350f',
    muzzle: '#fef3c7',
    earInner: '#fde68a',
    pawPad: '#fde68a',
  },
  kavita: {
    kind: 'alpaca',
    fur: '#fef3c7',
    furDark: '#fde68a',
    stroke: '#92400e',
    muzzle: '#fffbeb',
    earInner: '#fbcfe8',
    pawPad: '#fde68a',
  },
  jay: {
    kind: 'tarsier',
    fur: '#b08d74',
    furDark: '#8c6b53',
    stroke: '#4a3222',
    muzzle: '#f3e3d3',
    earInner: '#fbcfe8',
    pawPad: '#e7d2be',
  },
};

function renderAnimalNose(kind, yOffset = 0) {
  if (kind === 'koala') {
    // Big iconic dark oval koala nose
    return (
      <ellipse cx="60" cy={42 + yOffset} rx="5.8" ry="7.2" fill="#334155" stroke="#1e293b" strokeWidth="1.4" />
    );
  }
  if (kind === 'owl') {
    // Cute orange triangular owl beak
    return (
      <polygon
        points={`55,${41 + yOffset} 65,${41 + yOffset} 60,${48 + yOffset}`}
        fill="#f97316"
        stroke="#9a3412"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'alpaca') {
    return (
      <ellipse cx="60" cy={44 + yOffset} rx="4" ry="2.6" fill="#ec4899" stroke="#9d174d" strokeWidth="1.2" />
    );
  }
  // Tarsier / default
  return <ellipse cx="60" cy={44.5 + yOffset} rx="3.4" ry="2.3" fill="#5c3317" />;
}

function renderAnimalHeadFeatures(kind, palette) {
  if (kind === 'koala') {
    return (
      <>
        {/* Big fluffy Koala ears */}
        <circle cx="25" cy="24" r="14" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
        <circle cx="25" cy="24" r="8.5" fill={palette.earInner} />
        <circle cx="95" cy="24" r="14" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
        <circle cx="95" cy="24" r="8.5" fill={palette.earInner} />
        {/* Head Shape */}
        <ellipse cx="60" cy="40" rx="33" ry="28" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
        {/* Muzzle */}
        <ellipse cx="60" cy="49" rx="14" ry="10.5" fill={palette.muzzle} />
      </>
    );
  }

  if (kind === 'owl') {
    return (
      <>
        {/* Cute feathered Owl ear tufts */}
        <path d="M29 22 L21 4 L41 16 Z" fill={palette.furDark} stroke={palette.stroke} strokeWidth="2.3" strokeLinejoin="round" />
        <path d="M91 22 L99 4 L79 16 Z" fill={palette.furDark} stroke={palette.stroke} strokeWidth="2.3" strokeLinejoin="round" />
        {/* Head Shape */}
        <ellipse cx="60" cy="40" rx="33" ry="28" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
        {/* Iconic Owl cream facial disc */}
        <circle cx="46" cy="39" r="15" fill={palette.muzzle} />
        <circle cx="74" cy="39" r="15" fill={palette.muzzle} />
        <ellipse cx="60" cy="48" rx="15" ry="11" fill={palette.muzzle} />
      </>
    );
  }

  if (kind === 'alpaca') {
    return (
      <>
        {/* Tall pointed Alpaca ears */}
        <ellipse cx="36" cy="11" rx="6.5" ry="15" transform="rotate(-14 36 11)" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.4" />
        <ellipse cx="36" cy="12" rx="3.2" ry="9" transform="rotate(-14 36 12)" fill={palette.earInner} />
        <ellipse cx="84" cy="11" rx="6.5" ry="15" transform="rotate(14 84 11)" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.4" />
        <ellipse cx="84" cy="12" rx="3.2" ry="9" transform="rotate(14 84 12)" fill={palette.earInner} />
        {/* Fluffy woolly Alpaca head */}
        <ellipse cx="60" cy="40" rx="32" ry="28" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
        {/* Fluffy top wool puffs */}
        <circle cx="46" cy="15" r="7.5" fill={palette.fur} stroke={palette.stroke} strokeWidth="2" />
        <circle cx="60" cy="12" r="8.5" fill={palette.fur} stroke={palette.stroke} strokeWidth="2" />
        <circle cx="74" cy="15" r="7.5" fill={palette.fur} stroke={palette.stroke} strokeWidth="2" />
        <circle cx="53" cy="16" r="7" fill={palette.fur} />
        <circle cx="67" cy="16" r="7" fill={palette.fur} />
        {/* Muzzle */}
        <ellipse cx="60" cy="48" rx="13.5" ry="10.5" fill={palette.muzzle} />
      </>
    );
  }

  // Tarsier (Jay)
  return (
    <>
      {/* Big thin rounded Tarsier ears */}
      <ellipse cx="26" cy="24" rx="13" ry="10" transform="rotate(-22 26 24)" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.4" />
      <ellipse cx="27" cy="24" rx="8" ry="6" transform="rotate(-22 27 24)" fill={palette.earInner} />
      <ellipse cx="94" cy="24" rx="13" ry="10" transform="rotate(22 94 24)" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.4" />
      <ellipse cx="93" cy="24" rx="8" ry="6" transform="rotate(22 93 24)" fill={palette.earInner} />
      {/* Head Shape */}
      <ellipse cx="60" cy="40" rx="32" ry="27" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
      {/* Muzzle */}
      <ellipse cx="60" cy="49" rx="12" ry="9" fill={palette.muzzle} />
    </>
  );
}

function renderMoodEyesAndMouth(mood, animalKind = 'bear') {
  if (mood === 'danger') {
    // Very bad vomit: greenish sick face, puffed cheeks, > < eyes, wide open retching mouth
    return (
      <>
        <ellipse cx="60" cy="40" rx="29" ry="23" fill="#65a30d" opacity="0.28" />
        <ellipse cx="37" cy="47" rx="6.5" ry="4.5" fill="#84cc16" opacity="0.55" />
        <ellipse cx="83" cy="47" rx="6.5" ry="4.5" fill="#84cc16" opacity="0.55" />
        {/* > < tightly squeezed eyes */}
        <path d="M39 33 L48 37 L39 41" fill="none" stroke="#3b2110" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M81 33 L72 37 L81 41" fill="none" stroke="#3b2110" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        {/* Furrowed brows */}
        <path d="M38 28 L49 32" fill="none" stroke="#3b2110" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M82 28 L71 32" fill="none" stroke="#3b2110" strokeWidth="2.3" strokeLinecap="round" />
        {/* Sweat drop */}
        <path className="teddy-sweat" d="M86 25 Q90 31 86 34 Q82 31 86 25 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.1" />
        {/* Animal nose */}
        {renderAnimalNose(animalKind, -2)}
        {/* Wide open retching mouth */}
        <ellipse cx="60" cy="53" rx="8" ry="6.5" fill="#3f1d0b" stroke="#291205" strokeWidth="1.8" />
        <ellipse cx="60" cy="54.5" rx="6" ry="4.2" fill="#65a30d" />
      </>
    );
  }

  if (mood === 'progress') {
    // Woozy half-lidded eyes + squiggly nauseous mouth + sweat drop
    return (
      <>
        <ellipse cx="60" cy="39" rx="28" ry="22" fill="#a3e635" opacity="0.22" />
        {/* Half-lidded dizzy eyes (bigger for tarsier) */}
        <circle cx="45" cy="37" r={animalKind === 'tarsier' ? 6 : 4.2} fill="#3b2110" />
        <circle cx="43.5" cy="35.8" r="1.6" fill="#ffffff" />
        <path d="M37 35 Q45 32 53 35" fill="none" stroke="#3b2110" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="75" cy="37" r={animalKind === 'tarsier' ? 6 : 4.2} fill="#3b2110" />
        <circle cx="73.5" cy="35.8" r="1.6" fill="#ffffff" />
        <path d="M67 35 Q75 32 83 35" fill="none" stroke="#3b2110" strokeWidth="2.4" strokeLinecap="round" />
        {/* Worried eyebrows */}
        <path d="M38 29 Q45 26 51 29" fill="none" stroke="#3b2110" strokeWidth="2" strokeLinecap="round" />
        <path d="M69 29 Q75 26 82 29" fill="none" stroke="#3b2110" strokeWidth="2" strokeLinecap="round" />
        {/* Sweat drop */}
        <path className="teddy-sweat" d="M84 26 Q88 32 84 35 Q80 32 84 26 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.1" />
        {renderAnimalNose(animalKind)}
        <path
          d="M52 51.5 Q55 49 58 51.5 Q61 54 64 51.5 Q67 49 69 51.5"
          fill="none"
          stroke="#5c3317"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </>
    );
  }

  if (mood === 'good') {
    // Sick in bed: tired droopy eyes + thermometer + white cloth on forehead
    return (
      <>
        <ellipse cx="38" cy="46" rx="5.5" ry="3.4" fill="#ff8fa3" opacity="0.65" />
        <ellipse cx="82" cy="46" rx="5.5" ry="3.4" fill="#ff8fa3" opacity="0.65" />
        <path d="M40 37 Q45 40 50 37" fill="none" stroke="#3b2110" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M70 37 Q75 40 80 37" fill="none" stroke="#3b2110" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M39 32 L49 30" fill="none" stroke="#5c3317" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M81 32 L71 30" fill="none" stroke="#5c3317" strokeWidth="1.9" strokeLinecap="round" />
        {renderAnimalNose(animalKind)}
        <path d="M56 51.5 Q60 49.5 64 51.5" fill="none" stroke="#5c3317" strokeWidth="2" strokeLinecap="round" />
        {/* Thermometer */}
        <g transform="translate(63, 50) rotate(22)">
          <rect x="0" y="-1.8" width="16" height="3.6" rx="1.8" fill="#ffffff" stroke="#64748b" strokeWidth="1.1" />
          <circle cx="15" cy="0" r="2.2" fill="#ef4444" />
          <line x1="4" y1="0" x2="13" y2="0" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round" />
        </g>
        <path className="teddy-sweat" d="M85 28 Q89 34 85 37 Q81 34 85 28 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.1" />
        {/* White cloth / cold compress on forehead */}
        <g className="teddy-cloth">
          <rect x="42" y="18" width="36" height="11" rx="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.8" />
          <line x1="46" y1="22" x2="74" y2="22" stroke="#cbd5e1" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="48" y1="25.5" x2="72" y2="25.5" stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </>
    );
  }

  if (mood === 'excellent') {
    // Superstar: happy ^ ^ eyes + big joyful grin
    return (
      <>
        <ellipse cx="38" cy="46" rx="6" ry="3.8" fill="#ff758f" opacity="0.85" />
        <ellipse cx="82" cy="46" rx="6" ry="3.8" fill="#ff758f" opacity="0.85" />
        <path d="M40 38 Q45 31 50 38" fill="none" stroke="#3b2110" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M70 38 Q75 31 80 38" fill="none" stroke="#3b2110" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M40 28 Q45 25 50 28" fill="none" stroke="#5c3317" strokeWidth="2" strokeLinecap="round" />
        <path d="M70 28 Q75 25 80 28" fill="none" stroke="#5c3317" strokeWidth="2" strokeLinecap="round" />
        {renderAnimalNose(animalKind)}
        <path d="M52 50 Q60 59 68 50 Z" fill="#e11d48" stroke="#5c3317" strokeWidth="2" strokeLinejoin="round" />
        <ellipse cx="60" cy="54" rx="3.5" ry="1.8" fill="#fda4af" />
      </>
    );
  }

  // Default / neutral
  const eyeRadius = animalKind === 'tarsier' ? 6.5 : 4.4;
  return (
    <>
      <ellipse cx="38" cy="46" rx="5.5" ry="3.4" fill="#ff8fa3" opacity="0.8" />
      <ellipse cx="82" cy="46" rx="5.5" ry="3.4" fill="#ff8fa3" opacity="0.8" />
      {animalKind === 'tarsier' && (
        <>
          <circle cx="45" cy="37" r="8.2" fill="#fef3c7" stroke="#4a3222" strokeWidth="1.4" />
          <circle cx="75" cy="37" r="8.2" fill="#fef3c7" stroke="#4a3222" strokeWidth="1.4" />
        </>
      )}
      <circle cx="45" cy="37" r={eyeRadius} fill="#3b2110" />
      <circle cx="43.6" cy="35.3" r="1.9" fill="#ffffff" />
      <circle cx="46.5" cy="38.5" r="0.9" fill="#ffffff" />
      <circle cx="75" cy="37" r={eyeRadius} fill="#3b2110" />
      <circle cx="73.6" cy="35.3" r="1.9" fill="#ffffff" />
      <circle cx="76.5" cy="38.5" r="0.9" fill="#ffffff" />
      <path d="M41 28 Q45 26 49 28" fill="none" stroke="#5c3317" strokeWidth="2" strokeLinecap="round" />
      <path d="M71 28 Q75 26 79 28" fill="none" stroke="#5c3317" strokeWidth="2" strokeLinecap="round" />
      {renderAnimalNose(animalKind)}
      <path
        d="M54 50 Q57 53.5 60 50 Q63 53.5 66 50"
        fill="none"
        stroke="#5c3317"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

/**
 * Frameless, full-body kawaii teddy mascot wearing a royal-blue WMD uniform
 * with the WMD logo patch on the left chest.
 * - On HomepageDashboard (no `mood`), `danceVariant` ('kavita' | 'shakti' | 'linda')
 *   drives distinct whole-body dance animations.
 * - On KpiDashboard (`mood` passed), `mood` ('danger' | 'progress' | 'good' | 'excellent' | 'neutral')
 *   drives the KPI status animations (vomit green, nauseous, sick in bed, crown hyper dance).
 */
function TeddyMascot({ danceVariant = 'kavita', mood, label = 'WMD Teddy Mascot' }) {
  const isKpi = Boolean(mood);
  const palette = isKpi && ANIMAL_PALETTES[danceVariant]
    ? ANIMAL_PALETTES[danceVariant]
    : {
        kind: 'bear',
        fur: '#d99b66',
        furDark: '#c6834b',
        stroke: '#7c4a21',
        muzzle: '#fce7cf',
        earInner: '#f3c497',
        pawPad: '#f6d5b0',
      };
  const svgClass = isKpi
    ? `kpi-teddy-svg kpi-teddy-svg--${mood}`
    : `am-teddy-svg am-teddy-svg--${danceVariant}`;
  const viewBox = isKpi ? '-18 -18 156 168' : '0 0 120 140';

  return (
    <svg
      className={svgClass}
      viewBox={viewBox}
      role="img"
      aria-label={label}
    >
      {/* Bed background (for 'good' sick-in-bed mood) */}
      {mood === 'good' && (
        <g className="teddy-bed-back">
          {/* Wooden headboard */}
          <rect x="6" y="18" width="108" height="74" rx="12" fill="#c08457" stroke="#7c4a21" strokeWidth="2.5" />
          <rect x="12" y="24" width="96" height="62" rx="8" fill="#d99b66" />
          {/* Fluffy white pillow */}
          <rect x="18" y="28" width="84" height="36" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
        </g>
      )}

      {/* Soft ground shadow that pulses as the mascot moves */}
      {mood !== 'good' && (
        <ellipse className="teddy-shadow" cx="60" cy="133" rx="28" ry="5" fill="rgba(30, 27, 75, 0.12)" />
      )}

      {/* Expanding, bubbling green vomit puddle on floor (for 'danger' mood) */}
      {mood === 'danger' && (
        <g className="teddy-vomit-puddle-group">
          <ellipse className="teddy-vomit-puddle" cx="60" cy="134" rx="34" ry="7.5" fill="#65a30d" stroke="#3f6212" strokeWidth="1.8" />
          <ellipse cx="56" cy="133" rx="22" ry="4" fill="#84cc16" opacity="0.85" />
          <circle className="teddy-vomit-bubble teddy-vomit-bubble--1" cx="44" cy="132" r="2.8" fill="#bef264" stroke="#4d7c0f" strokeWidth="1" />
          <circle className="teddy-vomit-bubble teddy-vomit-bubble--2" cx="73" cy="133" r="2.3" fill="#bef264" stroke="#4d7c0f" strokeWidth="1" />
          <circle cx="62" cy="135" r="2.2" fill="#3f6212" />
        </g>
      )}

      {/* Whole-body dance/animation container */}
      <g className="teddy-body-group">
        {/* Tarsier long thin tufted tail (Jay) */}
        {palette.kind === 'tarsier' && (
          <g className="teddy-tarsier-tail">
            <path
              d="M84 100 Q114 96 112 72 Q111 60 104 58"
              fill="none"
              stroke={palette.furDark}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <ellipse cx="103" cy="57" rx="5.5" ry="4" transform="rotate(-25 103 57)" fill={palette.stroke} />
          </g>
        )}

        {/* Left Leg */}
        <g className="teddy-leg-left">
          <rect x="39" y="102" width="16" height="24" rx="8" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
          <ellipse cx="47" cy="124" rx="10" ry="6.5" fill={palette.furDark} stroke={palette.stroke} strokeWidth="2.5" />
          <ellipse cx="47" cy="124" rx="5" ry="3" fill={palette.pawPad} />
        </g>

        {/* Right Leg */}
        <g className="teddy-leg-right">
          <rect x="65" y="102" width="16" height="24" rx="8" fill={palette.fur} stroke={palette.stroke} strokeWidth="2.5" />
          <ellipse cx="73" cy="124" rx="10" ry="6.5" fill={palette.furDark} stroke={palette.stroke} strokeWidth="2.5" />
          <ellipse cx="73" cy="124" rx="5" ry="3" fill={palette.pawPad} />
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
            fill={palette.fur}
            stroke={palette.stroke}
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
            fill={palette.fur}
            stroke={palette.stroke}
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
          {isKpi ? (
            renderAnimalHeadFeatures(palette.kind, palette)
          ) : (
            <>
              {/* Left & Right Ears */}
              <circle cx="32" cy="22" r="11" fill="#d99b66" stroke="#7c4a21" strokeWidth="2.5" />
              <circle cx="32" cy="22" r="6" fill="#f3c497" />
              <circle cx="88" cy="22" r="11" fill="#d99b66" stroke="#7c4a21" strokeWidth="2.5" />
              <circle cx="88" cy="22" r="6" fill="#f3c497" />

              {/* Head Shape */}
              <ellipse cx="60" cy="40" rx="33" ry="29" fill="#e4ac78" stroke="#7c4a21" strokeWidth="2.5" />

              {/* Muzzle */}
              <ellipse cx="60" cy="48" rx="13.5" ry="10.5" fill="#fce7cf" />

              {/* Distinct Cute & Funny Hairstyle */}
              {renderHairstyle(danceVariant)}
            </>
          )}

          {/* Eyes, Cheeks, Nose, Mouth (and mood-specific face props like white cloth) */}
          {renderMoodEyesAndMouth(mood, palette.kind)}

          {/* Golden Crown for Superstar ('excellent') */}
          {mood === 'excellent' && (
            <g className="teddy-crown" transform="translate(60, 8)">
              <path
                d="M-18 6 L-21 -10 L-9 -2 L0 -14 L9 -2 L21 -10 L18 6 Z"
                fill="#fbbf24"
                stroke="#b45309"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <rect x="-18" y="4" width="36" height="5" rx="2" fill="#f59e0b" stroke="#b45309" strokeWidth="1.8" />
              <circle cx="0" cy="-3" r="2.6" fill="#ef4444" />
              <circle cx="-11" cy="0" r="2" fill="#38bdf8" />
              <circle cx="11" cy="0" r="2" fill="#10b981" />
            </g>
          )}

          {/* Heavy Realistic Green Vomit Stream + Chunks + Splatters ('danger') */}
          {mood === 'danger' && (
            <g className="teddy-vomit-stream">
              {/* Outer thick gush */}
              <path
                d="M53 53 Q48 82 37 131 L83 131 Q72 82 67 53 Z"
                fill="#65a30d"
                stroke="#3f6212"
                strokeWidth="1.8"
                opacity="0.95"
              />
              {/* Inner bright toxic liquid core */}
              <path
                d="M56 54 Q53 84 46 130 L74 130 Q67 84 64 54 Z"
                fill="#84cc16"
                opacity="0.9"
              />
              {/* Flowing liquid streaks */}
              <path d="M58 58 Q55 88 51 125" fill="none" stroke="#bef264" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M62 62 Q65 92 68 124" fill="none" stroke="#d9f99d" strokeWidth="2" strokeLinecap="round" />
              {/* Vomit chunks */}
              <circle className="teddy-vomit-chunk teddy-vomit-chunk--1" cx="58" cy="78" r="3.4" fill="#3f6212" />
              <circle className="teddy-vomit-chunk teddy-vomit-chunk--2" cx="64" cy="96" r="3.8" fill="#4d7c0f" />
              <rect className="teddy-vomit-chunk teddy-vomit-chunk--3" x="52" y="106" width="5.5" height="4.5" rx="2" fill="#3f6212" />
              {/* High-velocity splatter droplets */}
              <circle className="teddy-vomit-drop teddy-vomit-drop--1" cx="34" cy="112" r="4" fill="#84cc16" stroke="#3f6212" strokeWidth="1.2" />
              <circle className="teddy-vomit-drop teddy-vomit-drop--2" cx="85" cy="108" r="3.6" fill="#a3e635" stroke="#3f6212" strokeWidth="1.2" />
              <circle className="teddy-vomit-drop teddy-vomit-drop--3" cx="42" cy="92" r="2.8" fill="#bef264" />
              <circle className="teddy-vomit-drop teddy-vomit-drop--4" cx="79" cy="88" r="2.5" fill="#bef264" />
            </g>
          )}
        </g>
      </g>

      {/* Cozy Blanket & Bed Frame over lower body (for 'good' sick-in-bed mood) */}
      {mood === 'good' && (
        <g className="teddy-bed-front">
          {/* Blanket covering torso/legs */}
          <path
            d="M8 76 Q60 66 112 76 L112 126 Q60 130 8 126 Z"
            fill="#93c5fd"
            stroke="#2563eb"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Folded white top edge of blanket */}
          <path
            d="M8 76 Q60 66 112 76 L112 87 Q60 77 8 87 Z"
            fill="#ffffff"
            stroke="#60a5fa"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Cute little heart/cross medical motif on blanket */}
          <path d="M57 102 H63 M60 99 V105" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
          {/* Bed footboard & legs */}
          <rect x="4" y="122" width="112" height="10" rx="4" fill="#9a643b" stroke="#7c4a21" strokeWidth="2.2" />
          <rect x="10" y="131" width="10" height="9" rx="3" fill="#7c4a21" />
          <rect x="100" y="131" width="10" height="9" rx="3" fill="#7c4a21" />
        </g>
      )}

      {/* Nauseous dizzy swirl & green bubbles (for 'progress' mood) */}
      {mood === 'progress' && (
        <g className="teddy-dizzy-fx">
          <path
            d="M22 10 C18 4 28 0 30 6 C32 12 20 14 17 8"
            fill="none"
            stroke="#65a30d"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle className="teddy-nausea-bubble teddy-nausea-bubble--1" cx="96" cy="18" r="3.5" fill="#bef264" stroke="#65a30d" strokeWidth="1.2" />
          <circle className="teddy-nausea-bubble teddy-nausea-bubble--2" cx="104" cy="6" r="2.4" fill="#a3e635" stroke="#65a30d" strokeWidth="1.2" />
        </g>
      )}

      {/* Superstar hyper-dance sparkles & stars (for 'excellent' mood) */}
      {mood === 'excellent' && (
        <g className="teddy-superstar-fx">
          <path className="teddy-star teddy-star--1" d="M12 18 L14 12 L16 18 L22 20 L16 22 L14 28 L12 22 L6 20 Z" fill="#fbbf24" />
          <path className="teddy-star teddy-star--2" d="M106 14 L108 8 L110 14 L116 16 L110 18 L108 24 L106 18 L100 16 Z" fill="#f472b6" />
          <path className="teddy-star teddy-star--3" d="M10 86 L11.5 81 L13 86 L18 87.5 L13 89 L11.5 94 L10 89 L5 87.5 Z" fill="#38bdf8" />
          <path className="teddy-star teddy-star--4" d="M108 82 L109.5 77 L111 82 L116 83.5 L111 85 L109.5 90 L108 85 L103 83.5 Z" fill="#34d399" />
        </g>
      )}
    </svg>
  );
}

export default TeddyMascot;
