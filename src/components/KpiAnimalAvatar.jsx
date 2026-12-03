// src/components/KpiAnimalAvatar.jsx
import React, { useId } from 'react';

/**
 * Distinct, richly shaded full-body animal avatars for the KPI Dashboard:
 * - kavita -> koala
 * - jay    -> hippo (hippopotamus)
 * - shakti -> rat
 * - linda  -> owl
 *
 * Moods:
 * - 'danger'    (<40%):  Vomit (hunched forward, multi-wave realistic green vomit + bubbling puddle)
 * - 'progress'  (40-69%): Nauseous & Faint (spinning spiral halo above head + spiral eyes -> faints flat -> recovers)
 * - 'good'      (70-89%): Sick in bed (laying horizontally on cozy bed & pillow + white cold-compress cloth on forehead + thermometer)
 * - 'excellent' (90%+):   Happy (hilarious energetic funny dance wearing a gleaming jeweled royal crown)
 * - 'neutral'   (no data): Gentle breathing idle
 */

const VARIANT_TO_ANIMAL = {
  kavita: 'koala',
  jay: 'hippo',
  shakti: 'rat',
  linda: 'owl',
};

function getAnimalKind(variant) {
  return VARIANT_TO_ANIMAL[(variant || '').toLowerCase()] || 'koala';
}

/* ── Shared SVG Gradients (ID-scoped per instance so multiple cards never collide) ── */
function renderDefs(uid) {
  return (
    <defs>
      {/* Koala gradients */}
      <radialGradient id={`${uid}-koala-fur`} cx="40%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#c5cbd3" />
        <stop offset="60%" stopColor="#9aa2ad" />
        <stop offset="100%" stopColor="#7a838f" />
      </radialGradient>
      <radialGradient id={`${uid}-koala-belly`} cx="50%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#e8e4dc" />
      </radialGradient>
      <radialGradient id={`${uid}-koala-nose`} cx="35%" cy="28%" r="70%">
        <stop offset="0%" stopColor="#525b66" />
        <stop offset="65%" stopColor="#2d333b" />
        <stop offset="100%" stopColor="#1b2026" />
      </radialGradient>

      {/* Hippo gradients */}
      <radialGradient id={`${uid}-hippo-body`} cx="40%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#b5a6dc" />
        <stop offset="58%" stopColor="#8f7cc2" />
        <stop offset="100%" stopColor="#6f5ca4" />
      </radialGradient>
      <radialGradient id={`${uid}-hippo-snout`} cx="45%" cy="30%" r="68%">
        <stop offset="0%" stopColor="#ddd3f5" />
        <stop offset="65%" stopColor="#c2b2e8" />
        <stop offset="100%" stopColor="#a794d6" />
      </radialGradient>

      {/* Rat gradients */}
      <radialGradient id={`${uid}-rat-fur`} cx="42%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#cfc6bc" />
        <stop offset="60%" stopColor="#a99e92" />
        <stop offset="100%" stopColor="#84796e" />
      </radialGradient>
      <radialGradient id={`${uid}-rat-ear`} cx="50%" cy="45%" r="60%">
        <stop offset="0%" stopColor="#fcd5ce" />
        <stop offset="65%" stopColor="#f3ada4" />
        <stop offset="100%" stopColor="#df8b82" />
      </radialGradient>
      <radialGradient id={`${uid}-rat-belly`} cx="50%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#fdf8f2" />
        <stop offset="100%" stopColor="#e8dccf" />
      </radialGradient>

      {/* Owl gradients */}
      <radialGradient id={`${uid}-owl-brown`} cx="38%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#d48334" />
        <stop offset="55%" stopColor="#a8571c" />
        <stop offset="100%" stopColor="#7c3b0e" />
      </radialGradient>
      <radialGradient id={`${uid}-owl-wing`} cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#c46e26" />
        <stop offset="65%" stopColor="#944714" />
        <stop offset="100%" stopColor="#6b300a" />
      </radialGradient>
      <radialGradient id={`${uid}-owl-cream`} cx="50%" cy="35%" r="68%">
        <stop offset="0%" stopColor="#fff7e6" />
        <stop offset="70%" stopColor="#f5dfb9" />
        <stop offset="100%" stopColor="#e3c28d" />
      </radialGradient>

      {/* Crown metallic gold gradient */}
      <linearGradient id={`${uid}-crown-gold`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="45%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>

      {/* Vomit toxic liquid gradient */}
      <linearGradient id={`${uid}-vomit-grad`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#a3e635" />
        <stop offset="45%" stopColor="#65a30d" />
        <stop offset="100%" stopColor="#4d7c0f" />
      </linearGradient>

      {/* Sick bed wood & blanket gradients */}
      <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#d49664" />
        <stop offset="55%" stopColor="#b07040" />
        <stop offset="100%" stopColor="#854f27" />
      </linearGradient>
      <linearGradient id={`${uid}-blanket`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#93c5fd" />
        <stop offset="55%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#3b82f6" />
      </linearGradient>
      <linearGradient id={`${uid}-pillow`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#e2e8f0" />
      </linearGradient>
    </defs>
  );
}

/* ── Animal Nose / Beak / Snout Details ─────────────────── */
function renderAnimalNose(animal, uid, mood) {
  if (animal === 'koala') {
    return (
      <g className="av-nose">
        <ellipse cx="90" cy="56" rx="5.6" ry="7.8" fill={`url(#${uid}-koala-nose)`} stroke="#1e293b" strokeWidth="1.3" />
        <ellipse cx="88.3" cy="52.8" rx="1.7" ry="2.5" fill="#94a3b8" opacity="0.55" />
      </g>
    );
  }
  if (animal === 'hippo') {
    // Broad iconic hippo snout with nostrils (rendered underneath mouth/expression)
    return (
      <g className="av-hippo-snout">
        <ellipse
          cx="90"
          cy="61.5"
          rx="23.5"
          ry="13.5"
          fill={`url(#${uid}-hippo-snout)`}
          stroke="#4c3d75"
          strokeWidth="2.1"
        />
        {/* Soft highlight on snout top */}
        <ellipse cx="86" cy="54.5" rx="11" ry="3.2" fill="#ffffff" opacity="0.32" />
        {/* Two classic curved hippo nostrils */}
        <ellipse cx="80.5" cy="58.5" rx="3.1" ry="2.2" transform="rotate(-18 80.5 58.5)" fill="#5b498a" />
        <ellipse cx="99.5" cy="58.5" rx="3.1" ry="2.2" transform="rotate(18 99.5 58.5)" fill="#5b498a" />
        {/* Cute little white bottom teeth peeking out (except when wide retching) */}
        {mood !== 'danger' && (
          <>
            <rect x="77" y="71.5" width="5.2" height="4.8" rx="1.8" fill="#ffffff" stroke="#4c3d75" strokeWidth="1.3" />
            <rect x="97.8" y="71.5" width="5.2" height="4.8" rx="1.8" fill="#ffffff" stroke="#4c3d75" strokeWidth="1.3" />
          </>
        )}
      </g>
    );
  }
  if (animal === 'rat') {
    return (
      <g className="av-nose">
        {/* Cute whiskers */}
        <g stroke="#6b6056" strokeWidth="1.15" strokeLinecap="round" opacity="0.72">
          <line x1="72" y1="58" x2="57" y2="55" />
          <line x1="71" y1="61" x2="56" y2="61" />
          <line x1="72" y1="64" x2="58" y2="67" />
          <line x1="108" y1="58" x2="123" y2="55" />
          <line x1="109" y1="61" x2="124" y2="61" />
          <line x1="108" y1="64" x2="122" y2="67" />
        </g>
        {/* Sweet pink button rat nose */}
        <path
          d="M86.2 57.2 Q90 55.2 93.8 57.2 Q93.2 61.2 90 61.8 Q86.8 61.2 86.2 57.2 Z"
          fill="#f08c8c"
          stroke="#b85a5a"
          strokeWidth="1.1"
        />
        <ellipse cx="89" cy="57.6" rx="1.4" ry="0.8" fill="#ffd6d6" />
      </g>
    );
  }
  // Owl beak
  return (
    <g className="av-beak">
      <path
        d="M86.5 55.5 Q90 53.5 93.5 55.5 L90 64 Z"
        fill="#374151"
        stroke="#1f2937"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M88.5 56.2 L90 60.5" stroke="#9ca3af" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
    </g>
  );
}

/* ── Animal Head Base Shapes (Ears + Skull + Facial Markings) ── */
function renderAnimalHeadBase(animal, uid) {
  if (animal === 'koala') {
    return (
      <g className="av-head-base">
        {/* Big iconic fluffy round Koala ears */}
        <g className="av-ear-left">
          <circle cx="62" cy="40" r="14.5" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.2" />
          {/* Fluffy white inner ear cloud */}
          <path
            d="M55 37 Q54 31 60 32 Q65 29 68 35 Q71 41 65 46 Q59 49 55 44 Q52 41 55 37 Z"
            fill="#f5f3ef"
          />
          <circle cx="61" cy="40" r="5" fill="#e5dfd6" opacity="0.55" />
        </g>
        <g className="av-ear-right">
          <circle cx="118" cy="40" r="14.5" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.2" />
          <path
            d="M125 37 Q126 31 120 32 Q115 29 112 35 Q109 41 115 46 Q121 49 125 44 Q128 41 125 37 Z"
            fill="#f5f3ef"
          />
          <circle cx="119" cy="40" r="5" fill="#e5dfd6" opacity="0.55" />
        </g>
        {/* Plump round koala head with subtle fur crown */}
        <ellipse cx="90" cy="54" rx="26.5" ry="23.5" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.3" />
        {/* Soft white chin / lower face fur */}
        <ellipse cx="90" cy="64" rx="14" ry="8.5" fill="#f5f3ef" opacity="0.88" />
        {/* Tiny fluffy top fur tuft */}
        <path d="M85 31 Q89 27 92 31 Q95 28 97 32" fill="none" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    );
  }

  if (animal === 'hippo') {
    return (
      <g className="av-head-base">
        {/* Cute small round hippo ears perched high */}
        <g className="av-ear-left">
          <ellipse cx="71" cy="32" rx="6.2" ry="7.5" transform="rotate(-16 71 32)" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.1" />
          <ellipse cx="71.5" cy="32.5" rx="3.2" ry="4.2" transform="rotate(-16 71.5 32.5)" fill="#f4b6c2" />
        </g>
        <g className="av-ear-right">
          <ellipse cx="109" cy="32" rx="6.2" ry="7.5" transform="rotate(16 109 32)" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.1" />
          <ellipse cx="108.5" cy="32.5" rx="3.2" ry="4.2" transform="rotate(16 108.5 32.5)" fill="#f4b6c2" />
        </g>
        {/* Upper rounded hippo head */}
        <ellipse cx="90" cy="48" rx="23.5" ry="19.5" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.2" />
      </g>
    );
  }

  if (animal === 'rat') {
    return (
      <g className="av-head-base">
        {/* HUGE unmistakable round rat/mouse ears with peachy-pink inner ears */}
        <g className="av-ear-left">
          <ellipse cx="64" cy="35" rx="14.5" ry="15.5" transform="rotate(-18 64 35)" fill={`url(#${uid}-rat-fur)`} stroke="#574d44" strokeWidth="2.2" />
          <ellipse cx="65" cy="35.5" rx="10" ry="11" transform="rotate(-18 65 35.5)" fill={`url(#${uid}-rat-ear)`} />
        </g>
        <g className="av-ear-right">
          <ellipse cx="116" cy="35" rx="14.5" ry="15.5" transform="rotate(18 116 35)" fill={`url(#${uid}-rat-fur)`} stroke="#574d44" strokeWidth="2.2" />
          <ellipse cx="115" cy="35.5" rx="10" ry="11" transform="rotate(18 115 35.5)" fill={`url(#${uid}-rat-ear)`} />
        </g>
        {/* Softly tapered cute mouse/rat head */}
        <path
          d="M66 53 C66 37 77 31 90 31 C103 31 114 37 114 53 C114 66 104 74 90 75 C76 74 66 66 66 53 Z"
          fill={`url(#${uid}-rat-fur)`}
          stroke="#574d44"
          strokeWidth="2.2"
        />
        {/* Soft cream muzzle oval */}
        <ellipse cx="90" cy="63" rx="13" ry="8.5" fill={`url(#${uid}-rat-belly)`} opacity="0.88" />
      </g>
    );
  }

  // Owl head — warm tawny brown with speckled forehead & cream heart-shaped facial disc
  return (
    <g className="av-head-base">
      {/* Soft rounded feathered owl head */}
      <ellipse cx="90" cy="52" rx="26.5" ry="23.5" fill={`url(#${uid}-owl-brown)`} stroke="#5c2d0c" strokeWidth="2.3" />
      {/* Subtle dark feather flecks along forehead crown (just like Canva owl!) */}
      <g fill="#6b300a" opacity="0.55">
        <ellipse cx="77" cy="34" rx="1.6" ry="3.2" transform="rotate(-16 77 34)" />
        <ellipse cx="83" cy="32" rx="1.5" ry="3.2" transform="rotate(-6 83 32)" />
        <ellipse cx="90" cy="31.5" rx="1.5" ry="3.2" />
        <ellipse cx="97" cy="32" rx="1.5" ry="3.2" transform="rotate(6 97 32)" />
        <ellipse cx="103" cy="34" rx="1.6" ry="3.2" transform="rotate(16 103 34)" />
      </g>
      {/* Classic Owl cream double-circle / heart facial disc */}
      <circle cx="78" cy="53" r="13.8" fill={`url(#${uid}-owl-cream)`} stroke="#9a521b" strokeWidth="1.3" />
      <circle cx="102" cy="53" r="13.8" fill={`url(#${uid}-owl-cream)`} stroke="#9a521b" strokeWidth="1.3" />
      <ellipse cx="90" cy="61" rx="14" ry="9" fill={`url(#${uid}-owl-cream)`} />
      {/* Feathered brow V ridge between eyes */}
      <path d="M74 39 Q90 47 106 39" fill="none" stroke="#8c4714" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
}

/* ── Expressive Mood Eyes, Cheeks, Mouth & Face Props ───── */
function renderFaceExpression(animal, uid, mood) {
  const isHippo = animal === 'hippo';
  const isOwl = animal === 'owl';
  const eyeY = isHippo ? 44.5 : 51.5;
  const mouthY = isHippo ? 68 : 66;
  const cheekY = isHippo ? 53 : 59;
  const leftEyeX = isHippo ? 79 : 78;
  const rightEyeX = isHippo ? 101 : 102;

  /* 1. VOMIT ('danger'): sickly green tint, puffed cheeks, > < eyes, wide retching mouth, sweat */
  if (mood === 'danger') {
    return (
      <g className="av-expression av-expression--danger">
        {/* Sickly green nausea overlay */}
        <ellipse cx="90" cy="52" rx="23" ry="19" fill="#84cc16" opacity="0.24" />
        {/* Render hippo snout before mouth */}
        {isHippo && renderAnimalNose(animal, uid, mood)}
        {/* Puffed green-tinted cheeks */}
        <ellipse cx="70" cy={cheekY} rx="5.5" ry="3.8" fill="#84cc16" opacity="0.55" />
        <ellipse cx="110" cy={cheekY} rx="5.5" ry="3.8" fill="#84cc16" opacity="0.55" />
        {/* Tightly squeezed > < eyes (just like Canva vomiting emoji!) */}
        <path
          d={`M${leftEyeX - 5} ${eyeY - 4} L${leftEyeX + 4} ${eyeY} L${leftEyeX - 5} ${eyeY + 4}`}
          fill="none"
          stroke="#271c19"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={`M${rightEyeX + 5} ${eyeY - 4} L${rightEyeX - 4} ${eyeY} L${rightEyeX + 5} ${eyeY + 4}`}
          fill="none"
          stroke="#271c19"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Painful furrowed brows */}
        <path d={`M${leftEyeX - 5} ${eyeY - 8.5} L${leftEyeX + 4} ${eyeY - 5.5}`} stroke="#271c19" strokeWidth="2.1" strokeLinecap="round" />
        <path d={`M${rightEyeX + 5} ${eyeY - 8.5} L${rightEyeX - 4} ${eyeY - 5.5}`} stroke="#271c19" strokeWidth="2.1" strokeLinecap="round" />
        {/* Sweat drop */}
        <path className="av-sweat" d="M113 38 Q117 44 113 47 Q109 44 113 38 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.1" />
        {/* Animal nose / beak */}
        {!isHippo && renderAnimalNose(animal, uid, mood)}
        {/* Wide open retching mouth */}
        <ellipse cx="90" cy={mouthY + 1} rx="8.8" ry="6.6" fill="#2d1408" stroke="#1c0d05" strokeWidth="1.7" />
        <ellipse cx="90" cy={mouthY + 2.5} rx="6.6" ry="4.4" fill="#65a30d" />
      </g>
    );
  }

  /* 2. NAUSEOUS & FAINT ('progress'): spinning spiral eyes (@ @), greenish blush, squiggly mouth */
  if (mood === 'progress') {
    return (
      <g className="av-expression av-expression--progress">
        {/* Subtle pale greenish queasy tint */}
        <ellipse cx="90" cy="52" rx="22" ry="18" fill="#a3e635" opacity="0.2" />
        {isHippo && renderAnimalNose(animal, uid, mood)}
        {/* Greenish queasy cheek blushes */}
        <ellipse cx="70" cy={cheekY} rx="5" ry="3.2" fill="#a3e635" opacity="0.55" />
        <ellipse cx="110" cy={cheekY} rx="5" ry="3.2" fill="#a3e635" opacity="0.55" />

        {/* Spinning spiral dizzy eyes (matching Canva dizzy reference!) */}
        <g transform={`translate(${leftEyeX}, ${eyeY})`}>
          <circle cx="0" cy="0" r="6" fill="#ffffff" stroke="#334155" strokeWidth="1.3" />
          <g className="av-eye-spin av-eye-spin--l">
            <path
              d="M0 0 C1.6 -1.6 3.6 0 2.6 2.2 C1.4 4.4 -2.8 4.4 -3.8 1.6 C-4.8 -1.8 -1.8 -5.2 2.4 -4.6"
              fill="none"
              stroke="#1e293b"
              strokeWidth="1.65"
              strokeLinecap="round"
            />
          </g>
        </g>
        <g transform={`translate(${rightEyeX}, ${eyeY})`}>
          <circle cx="0" cy="0" r="6" fill="#ffffff" stroke="#334155" strokeWidth="1.3" />
          <g className="av-eye-spin av-eye-spin--r">
            <path
              d="M0 0 C-1.6 -1.6 -3.6 0 -2.6 2.2 C-1.4 4.4 2.8 4.4 3.8 1.6 C4.8 -1.8 1.8 -5.2 -2.4 -4.6"
              fill="none"
              stroke="#1e293b"
              strokeWidth="1.65"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Worried wavy brows */}
        <path d={`M${leftEyeX - 5} ${eyeY - 8} Q${leftEyeX} ${eyeY - 10.5} ${leftEyeX + 5} ${eyeY - 7.5}`} fill="none" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
        <path d={`M${rightEyeX - 5} ${eyeY - 7.5} Q${rightEyeX} ${eyeY - 10.5} ${rightEyeX + 5} ${eyeY - 8}`} fill="none" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />

        {/* Cold sweat drop */}
        <path className="av-sweat" d="M111 39 Q115 44.5 111 47.5 Q107 44.5 111 39 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.1" />

        {!isHippo && renderAnimalNose(animal, uid, mood)}

        {/* Wavy squiggly nauseous mouth (just like Canva!) */}
        <path
          d={`M81 ${mouthY + 1} Q84 ${mouthY - 2} 87 ${mouthY + 1} Q90 ${mouthY + 4} 93 ${mouthY + 1} Q96 ${mouthY - 2} 99 ${mouthY + 1}`}
          fill="none"
          stroke="#475569"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    );
  }

  /* 3. SICK IN BED ('good'): tired droopy eyes, rosy fever cheeks, thermometer, crisp white cloth on forehead */
  if (mood === 'good') {
    const clothY = isHippo ? 28 : 30;
    return (
      <g className="av-expression av-expression--good">
        {isHippo && renderAnimalNose(animal, uid, mood)}
        {/* Feverish warm pink cheeks */}
        <ellipse cx="70" cy={cheekY} rx="5.5" ry="3.5" fill="#fb7185" opacity="0.65" />
        <ellipse cx="110" cy={cheekY} rx="5.5" ry="3.5" fill="#fb7185" opacity="0.65" />

        {/* Tired heavy-lidded half-closed eyes */}
        <g className="av-sick-eyes">
          <path d={`M${leftEyeX - 5} ${eyeY} Q${leftEyeX} ${eyeY + 3.8} ${leftEyeX + 5} ${eyeY}`} fill="none" stroke="#271c19" strokeWidth="2.4" strokeLinecap="round" />
          <path d={`M${rightEyeX - 5} ${eyeY} Q${rightEyeX} ${eyeY + 3.8} ${rightEyeX + 5} ${eyeY}`} fill="none" stroke="#271c19" strokeWidth="2.4" strokeLinecap="round" />
          {/* Droopy sad eyebrows */}
          <path d={`M${leftEyeX - 5} ${eyeY - 4.5} L${leftEyeX + 4} ${eyeY - 6.8}`} stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
          <path d={`M${rightEyeX + 5} ${eyeY - 4.5} L${rightEyeX - 4} ${eyeY - 6.8}`} stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
        </g>

        {!isHippo && renderAnimalNose(animal, uid, mood)}

        {/* Tired little downturned mouth */}
        <path
          d={`M85.5 ${mouthY + 1.5} Q90 ${mouthY - 1.2} 94.5 ${mouthY + 1.5}`}
          fill="none"
          stroke="#475569"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Glass fever thermometer tucked into mouth with pulsing red mercury */}
        <g className="av-thermometer" transform={`translate(93, ${mouthY - 0.5}) rotate(-10)`}>
          <rect x="0" y="-2.2" width="19" height="4.4" rx="2.2" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
          <line x1="4.5" y1="-1" x2="4.5" y2="1" stroke="#94a3b8" strokeWidth="0.9" />
          <line x1="8" y1="-1" x2="8" y2="1" stroke="#94a3b8" strokeWidth="0.9" />
          <line x1="11.5" y1="-1" x2="11.5" y2="1" stroke="#94a3b8" strokeWidth="0.9" />
          <circle cx="17" cy="0" r="2.5" fill="#ef4444" />
          <line className="av-mercury" x1="3.5" y1="0" x2="15.5" y2="0" stroke="#ef4444" strokeWidth="1.7" strokeLinecap="round" />
        </g>

        {/* Fever sweat drop on temple */}
        <path className="av-sweat" d="M112 42 Q115.5 47 112 50 Q108.5 47 112 42 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1" />

        {/* Crisp folded white wet cloth / cold compress right on top of the forehead! */}
        <g transform={`translate(90, ${clothY})`}>
          <g className="av-white-cloth">
            {/* Soft drop shadow underneath cloth */}
            <rect x="-18" y="2" width="36" height="11" rx="4.5" fill="rgba(15, 23, 42, 0.14)" />
            {/* Main folded crisp white towel */}
            <rect x="-18" y="0" width="36" height="11" rx="4.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.7" />
            {/* Top folded flap & subtle fabric texture creases */}
            <path d="M-16 4.5 Q0 6.5 16 4.5" fill="none" stroke="#cbd5e1" strokeWidth="1.3" strokeLinecap="round" />
            <line x1="-13" y1="7.8" x2="13" y2="7.8" stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round" />
            {/* Subtle cool water sheen */}
            <ellipse cx="-8" cy="2.6" rx="4" ry="1.1" fill="#e0f2fe" opacity="0.85" />
          </g>
        </g>
      </g>
    );
  }

  /* 4. HAPPY ('excellent'): joyful ^ ^ laughing eyes, glowing rosy cheeks, big beaming laugh */
  if (mood === 'excellent') {
    return (
      <g className="av-expression av-expression--excellent">
        {isHippo && renderAnimalNose(animal, uid, mood)}
        {/* Happy glowing rosy cheeks */}
        <ellipse cx="69" cy={cheekY} rx="5.8" ry="3.6" fill="#ff758f" opacity="0.82" />
        <ellipse cx="111" cy={cheekY} rx="5.8" ry="3.6" fill="#ff758f" opacity="0.82" />
        {/* Big joyful ^ ^ smiling eyes */}
        <path d={`M${leftEyeX - 5.5} ${eyeY + 1.5} Q${leftEyeX} ${eyeY - 6} ${leftEyeX + 5.5} ${eyeY + 1.5}`} fill="none" stroke="#271c19" strokeWidth="2.8" strokeLinecap="round" />
        <path d={`M${rightEyeX - 5.5} ${eyeY + 1.5} Q${rightEyeX} ${eyeY - 6} ${rightEyeX + 5.5} ${eyeY + 1.5}`} fill="none" stroke="#271c19" strokeWidth="2.8" strokeLinecap="round" />
        {/* Cheerful raised brows */}
        <path d={`M${leftEyeX - 4.5} ${eyeY - 7.5} Q${leftEyeX} ${eyeY - 10.5} ${leftEyeX + 4.5} ${eyeY - 7.5}`} fill="none" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
        <path d={`M${rightEyeX - 4.5} ${eyeY - 7.5} Q${rightEyeX} ${eyeY - 10.5} ${rightEyeX + 4.5} ${eyeY - 7.5}`} fill="none" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />

        {!isHippo && renderAnimalNose(animal, uid, mood)}

        {/* Joyful open laughing mouth */}
        <path
          d={`M82.5 ${mouthY - 1.5} Q90 ${mouthY + 8.5} 97.5 ${mouthY - 1.5} Z`}
          fill="#e11d48"
          stroke="#4a1d1f"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <ellipse cx="90" cy={mouthY + 2.8} rx="3.8" ry="1.8" fill="#fda4af" />
      </g>
    );
  }

  /* 5. NEUTRAL / DEFAULT: big clear glossy eyes (golden iris rings for Owl!) + sweet gentle smile */
  const eyeRadius = isOwl ? 6.2 : 4.2;
  return (
    <g className="av-expression av-expression--neutral">
      {isHippo && renderAnimalNose(animal, uid, mood)}
      <ellipse cx="70" cy={cheekY} rx="5" ry="3.2" fill="#ff8fa3" opacity="0.7" />
      <ellipse cx="110" cy={cheekY} rx="5" ry="3.2" fill="#ff8fa3" opacity="0.7" />

      {isOwl && (
        <>
          <circle cx={leftEyeX} cy={eyeY} r="8.2" fill="#f59e0b" stroke="#5c2d0c" strokeWidth="1.4" />
          <circle cx={rightEyeX} cy={eyeY} r="8.2" fill="#f59e0b" stroke="#5c2d0c" strokeWidth="1.4" />
        </>
      )}
      <circle cx={leftEyeX} cy={eyeY} r={eyeRadius} fill="#1f1612" />
      <circle cx={leftEyeX - 1.5} cy={eyeY - 1.7} r={isOwl ? 2.1 : 1.5} fill="#ffffff" />
      <circle cx={leftEyeX + 1.5} cy={eyeY + 1.6} r="0.8" fill="#ffffff" />

      <circle cx={rightEyeX} cy={eyeY} r={eyeRadius} fill="#1f1612" />
      <circle cx={rightEyeX - 1.5} cy={eyeY - 1.7} r={isOwl ? 2.1 : 1.5} fill="#ffffff" />
      <circle cx={rightEyeX + 1.5} cy={eyeY + 1.6} r="0.8" fill="#ffffff" />

      {!isHippo && renderAnimalNose(animal, uid, mood)}

      <path
        d={`M84.5 ${mouthY} Q87.3 ${mouthY + 3.2} 90 ${mouthY} Q92.7 ${mouthY + 3.2} 95.5 ${mouthY}`}
        fill="none"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/* ── Animal Torso, Limbs, Wings, Tail & Feet (Standing / Dancing / Vomiting / Fainting) ── */
function renderAnimalBodyParts(animal, uid) {
  if (animal === 'koala') {
    return (
      <>
        {/* Left & Right Koala Legs */}
        <g className="av-leg-left">
          <ellipse cx="78" cy="121" rx="9" ry="12" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.2" />
          <ellipse cx="77" cy="129" rx="10" ry="6.2" fill="#8b929c" stroke="#475569" strokeWidth="2.2" />
          <ellipse cx="77" cy="129.5" rx="4.5" ry="2.8" fill="#e2ded7" />
        </g>
        <g className="av-leg-right">
          <ellipse cx="102" cy="121" rx="9" ry="12" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.2" />
          <ellipse cx="103" cy="129" rx="10" ry="6.2" fill="#8b929c" stroke="#475569" strokeWidth="2.2" />
          <ellipse cx="103" cy="129.5" rx="4.5" ry="2.8" fill="#e2ded7" />
        </g>

        {/* Left & Right Koala Arms */}
        <g className="av-arm-left">
          <rect x="52" y="80" width="15" height="29" rx="7.5" transform="rotate(24 59 84)" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.2" />
          <circle cx="52" cy="105" r="2.2" fill="#475569" />
          <circle cx="56" cy="107" r="2" fill="#475569" />
        </g>
        <g className="av-arm-right">
          <rect x="113" y="80" width="15" height="29" rx="7.5" transform="rotate(-24 121 84)" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.2" />
          <circle cx="128" cy="105" r="2.2" fill="#475569" />
          <circle cx="124" cy="107" r="2" fill="#475569" />
        </g>

        {/* Plump Koala Torso + Cream Belly */}
        <g className="av-torso">
          <ellipse cx="90" cy="99" rx="23.5" ry="24.5" fill={`url(#${uid}-koala-fur)`} stroke="#475569" strokeWidth="2.3" />
          <ellipse cx="90" cy="101" rx="14.5" ry="17" fill={`url(#${uid}-koala-belly)`} />
        </g>
      </>
    );
  }

  if (animal === 'hippo') {
    return (
      <>
        {/* Tiny cute hippo tail behind */}
        <path className="av-tail" d="M67 110 Q58 108 57 114" fill="none" stroke="#6f5ca4" strokeWidth="3.5" strokeLinecap="round" />

        {/* Chunky Hippo Legs with 3 adorable white toenails! */}
        <g className="av-leg-left">
          <rect x="68" y="112" width="18" height="22" rx="8" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.2" />
          <ellipse cx="77" cy="131" rx="10.5" ry="5.5" fill="#7c6ba8" stroke="#4c3d75" strokeWidth="2" />
          <circle cx="72" cy="133.5" r="2.1" fill="#ffffff" stroke="#4c3d75" strokeWidth="0.9" />
          <circle cx="77" cy="134.2" r="2.1" fill="#ffffff" stroke="#4c3d75" strokeWidth="0.9" />
          <circle cx="82" cy="133.5" r="2.1" fill="#ffffff" stroke="#4c3d75" strokeWidth="0.9" />
        </g>
        <g className="av-leg-right">
          <rect x="94" y="112" width="18" height="22" rx="8" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.2" />
          <ellipse cx="103" cy="131" rx="10.5" ry="5.5" fill="#7c6ba8" stroke="#4c3d75" strokeWidth="2" />
          <circle cx="98" cy="133.5" r="2.1" fill="#ffffff" stroke="#4c3d75" strokeWidth="0.9" />
          <circle cx="103" cy="134.2" r="2.1" fill="#ffffff" stroke="#4c3d75" strokeWidth="0.9" />
          <circle cx="108" cy="133.5" r="2.1" fill="#ffffff" stroke="#4c3d75" strokeWidth="0.9" />
        </g>

        {/* Chubby Hippo Arms */}
        <g className="av-arm-left">
          <rect x="50" y="80" width="16" height="27" rx="8" transform="rotate(24 58 84)" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.2" />
        </g>
        <g className="av-arm-right">
          <rect x="114" y="80" width="16" height="27" rx="8" transform="rotate(-24 122 84)" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.2" />
        </g>

        {/* Chubby Round Lavender Hippo Body + Lilac Belly */}
        <g className="av-torso">
          <ellipse cx="90" cy="99" rx="26.5" ry="24.5" fill={`url(#${uid}-hippo-body)`} stroke="#4c3d75" strokeWidth="2.3" />
          <ellipse cx="90" cy="102" rx="17" ry="15.5" fill={`url(#${uid}-hippo-snout)`} />
        </g>
      </>
    );
  }

  if (animal === 'rat') {
    return (
      <>
        {/* Iconic Long Graceful Curling Pink Rat Tail (sweeping out to the left!) */}
        <g className="av-tail av-rat-tail">
          <path
            d="M71 116 C49 124 35 110 39 96 C42 86 52 86 55 93 C57 98 51 102 47 99"
            fill="none"
            stroke="#c97a73"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <path
            d="M71 116 C49 124 35 110 39 96 C42 86 52 86 55 93 C57 98 51 102 47 99"
            fill="none"
            stroke="#f4aca4"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        </g>

        {/* Cute Rat Legs & Pinkish Toed Feet */}
        <g className="av-leg-left">
          <ellipse cx="79" cy="121" rx="8" ry="10.5" fill={`url(#${uid}-rat-fur)`} stroke="#574d44" strokeWidth="2" />
          <ellipse cx="77" cy="131" rx="10" ry="4.5" fill="#f3ada4" stroke="#b86c64" strokeWidth="1.6" />
          <line x1="72" y1="131.5" x2="70" y2="134" stroke="#b86c64" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="76" y1="132" x2="76" y2="135" stroke="#b86c64" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <g className="av-leg-right">
          <ellipse cx="101" cy="121" rx="8" ry="10.5" fill={`url(#${uid}-rat-fur)`} stroke="#574d44" strokeWidth="2" />
          <ellipse cx="103" cy="131" rx="10" ry="4.5" fill="#f3ada4" stroke="#b86c64" strokeWidth="1.6" />
          <line x1="108" y1="131.5" x2="110" y2="134" stroke="#b86c64" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="104" y1="132" x2="104" y2="135" stroke="#b86c64" strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* Cute Rat Arms with Pink Paws */}
        <g className="av-arm-left">
          <rect x="55" y="81" width="13" height="25" rx="6.5" transform="rotate(24 61 85)" fill={`url(#${uid}-rat-fur)`} stroke="#574d44" strokeWidth="2" />
          <ellipse cx="55" cy="104" rx="4.8" ry="4" fill="#f4b0a7" stroke="#b86c64" strokeWidth="1.4" />
        </g>
        <g className="av-arm-right">
          <rect x="112" y="81" width="13" height="25" rx="6.5" transform="rotate(-24 119 85)" fill={`url(#${uid}-rat-fur)`} stroke="#574d44" strokeWidth="2" />
          <ellipse cx="125" cy="104" rx="4.8" ry="4" fill="#f4b0a7" stroke="#b86c64" strokeWidth="1.4" />
        </g>

        {/* Plump Pear-Shaped Rat Body + Soft Cream Tummy */}
        <g className="av-torso">
          <path
            d="M71 84 C65 96 66 118 79 124 C85 126 95 126 101 124 C114 118 115 96 109 84 C104 75 97 73 90 73 C83 73 76 75 71 84 Z"
            fill={`url(#${uid}-rat-fur)`}
            stroke="#574d44"
            strokeWidth="2.2"
          />
          <ellipse cx="90" cy="102" rx="13.5" ry="17.5" fill={`url(#${uid}-rat-belly)`} />
        </g>
      </>
    );
  }

  // Owl Body: Plump feathered bird body, speckled cream chest, expressive layered chestnut wings & clawed feet!
  return (
    <>
      {/* Cute 3-toed amber Owl Feet */}
      <g className="av-leg-left">
        <path d="M77 121 L72 132 M79 121 L79 133 M81 121 L85 132" stroke="#d97706" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M77 121 L72 132 M79 121 L79 133 M81 121 L85 132" stroke="#92400e" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      <g className="av-leg-right">
        <path d="M99 121 L95 132 M101 121 L101 133 M103 121 L108 132" stroke="#d97706" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M99 121 L95 132 M101 121 L101 133 M103 121 L108 132" stroke="#92400e" strokeWidth="1.2" strokeLinecap="round" />
      </g>

      {/* Plump Owl Torso + Speckled Cream Chest (matching Canva's tawny owl!) */}
      <g className="av-torso">
        <ellipse cx="90" cy="99" rx="25" ry="25.5" fill={`url(#${uid}-owl-brown)`} stroke="#5c2d0c" strokeWidth="2.3" />
        <ellipse cx="90" cy="100" rx="18" ry="20.5" fill={`url(#${uid}-owl-cream)`} />
        {/* Neat warm-brown teardrop feather speckles across chest */}
        <g fill="#8c4714" opacity="0.72">
          <ellipse cx="81" cy="87" rx="1.8" ry="3.2" transform="rotate(-8 81 87)" />
          <ellipse cx="90" cy="85" rx="1.8" ry="3.4" />
          <ellipse cx="99" cy="87" rx="1.8" ry="3.2" transform="rotate(8 99 87)" />

          <ellipse cx="77" cy="97" rx="1.9" ry="3.6" transform="rotate(-10 77 97)" />
          <ellipse cx="85.5" cy="96" rx="1.9" ry="3.6" />
          <ellipse cx="94.5" cy="96" rx="1.9" ry="3.6" />
          <ellipse cx="103" cy="97" rx="1.9" ry="3.6" transform="rotate(10 103 97)" />

          <ellipse cx="81" cy="107" rx="1.8" ry="3.4" />
          <ellipse cx="90" cy="108" rx="1.9" ry="3.5" />
          <ellipse cx="99" cy="107" rx="1.8" ry="3.4" />
        </g>
      </g>

      {/* Expressive Layered Chestnut Owl Wings */}
      <g className="av-arm-left av-wing-left">
        <path
          d="M68 78 C54 83 48 101 56 116 C61 120 68 114 70 103 C72 93 72 84 68 78 Z"
          fill={`url(#${uid}-owl-wing)`}
          stroke="#5c2d0c"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Lighter scalloped wing feather spots */}
        <ellipse cx="60" cy="92" rx="2.4" ry="4" transform="rotate(14 60 92)" fill="#e8b878" opacity="0.65" />
        <ellipse cx="58" cy="103" rx="2.3" ry="3.8" transform="rotate(10 58 103)" fill="#e8b878" opacity="0.65" />
      </g>
      <g className="av-arm-right av-wing-right">
        <path
          d="M112 78 C126 83 132 101 124 116 C119 120 112 114 110 103 C108 93 108 84 112 78 Z"
          fill={`url(#${uid}-owl-wing)`}
          stroke="#5c2d0c"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <ellipse cx="120" cy="92" rx="2.4" ry="4" transform="rotate(-14 120 92)" fill="#e8b878" opacity="0.65" />
        <ellipse cx="122" cy="103" rx="2.3" ry="3.8" transform="rotate(-10 122 103)" fill="#e8b878" opacity="0.65" />
      </g>
    </>
  );
}

/* ── Gleaming Jeweled Royal Crown (matching Canva's Happy crown!) ── */
function renderCrown(animal, uid) {
  const crownY = animal === 'hippo' ? 21 : 23;
  return (
    <g transform={`translate(90, ${crownY})`}>
      <g className="av-crown">
        {/* Main golden 3-peak royal crown */}
        <path
          d="M-19 10 L-22 -8 L-10 0 L0 -13 L10 0 L22 -8 L19 10 Z"
          fill={`url(#${uid}-crown-gold)`}
          stroke="#b45309"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Rounded pearl/gold orbs on each peak (just like Canva!) */}
        <circle cx="-22" cy="-9" r="3" fill="#fef08a" stroke="#b45309" strokeWidth="1.5" />
        <circle cx="0" cy="-14.5" r="3.4" fill="#fef08a" stroke="#b45309" strokeWidth="1.5" />
        <circle cx="22" cy="-9" r="3" fill="#fef08a" stroke="#b45309" strokeWidth="1.5" />
        {/* Crown base band */}
        <rect x="-19" y="7" width="38" height="5.5" rx="2.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.8" />
        {/* Sparkling royal jewels */}
        <circle cx="0" cy="-1" r="2.8" fill="#ef4444" stroke="#991b1b" strokeWidth="0.9" />
        <circle cx="-11" cy="2.5" r="2.2" fill="#38bdf8" stroke="#0369a1" strokeWidth="0.9" />
        <circle cx="11" cy="2.5" r="2.2" fill="#10b981" stroke="#047857" strokeWidth="0.9" />
        {/* Specular shine */}
        <circle cx="-0.8" cy="-1.9" r="0.9" fill="#ffffff" opacity="0.9" />
      </g>
    </g>
  );
}

/* ── Dedicated Cozy Laying-on-Bed Sick Scene ('good') ───── */
function renderSickInBedScene(animal, uid) {
  const pawFill =
    animal === 'koala'
      ? '#9aa2ad'
      : animal === 'hippo'
        ? '#8f7cc2'
        : animal === 'rat'
          ? '#f4b0a7'
          : '#a8571c';
  const pawStroke =
    animal === 'koala'
      ? '#475569'
      : animal === 'hippo'
        ? '#4c3d75'
        : animal === 'rat'
          ? '#b86c64'
          : '#5c2d0c';

  return (
    <g className="av-bed-scene">
      {/* Floor shadow beneath bed */}
      <ellipse cx="90" cy="147" rx="76" ry="6.5" fill="rgba(30, 27, 75, 0.12)" />

      {/* Wooden Bed Back Frame & Headboard (left) */}
      <g className="av-bed-frame-back">
        {/* Tall warm oak headboard */}
        <rect x="10" y="34" width="18" height="104" rx="6" fill={`url(#${uid}-wood)`} stroke="#6b3d1e" strokeWidth="2.2" />
        <rect x="14" y="42" width="10" height="58" rx="3" fill="#e5b083" opacity="0.45" />
        {/* Headboard top finial */}
        <circle cx="19" cy="33" r="6" fill="#c6834b" stroke="#6b3d1e" strokeWidth="2" />
        {/* Mattress */}
        <rect x="24" y="102" width="136" height="24" rx="8" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        {/* Plump shaded white pillow propped on the headboard */}
        <g transform="translate(46, 80) rotate(-18)">
          <rect x="-26" y="-20" width="52" height="36" rx="15" fill={`url(#${uid}-pillow)`} stroke="#94a3b8" strokeWidth="2" />
          <path d="M-16 -8 Q0 -3 16 -8" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>

      {/* Laying Animal Avatar tucked onto the pillow & bed */}
      <g className="av-bed-animal">
        {/* Rat's cute pink tail peeking slightly near the pillow/blanket */}
        {animal === 'rat' && (
          <path
            d="M150 96 C164 90 170 78 162 72"
            fill="none"
            stroke="#f3ada4"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        )}

        {/* Animal Head reclined comfortably on the pillow, clearly readable! */}
        <g className="av-sick-head-wrap" transform="translate(-31, 17) rotate(-14 90 54)">
          <g className="av-head">
            {renderAnimalHeadBase(animal, uid)}
            {renderFaceExpression(animal, uid, 'good')}
          </g>
        </g>
      </g>

      {/* Cozy Quilted Blanket / Duvet covering the laying body (rises & falls with breathing!) */}
      <g className="av-blanket-group">
        {/* Main quilted sky-blue duvet curving smoothly over laying torso & legs */}
        <path
          d="M80 82 C100 72 130 73 156 85 L156 124 L76 124 Z"
          fill={`url(#${uid}-blanket)`}
          stroke="#2563eb"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Cozy subtle quilted pattern lines */}
        <g stroke="#bfdbfe" strokeWidth="1.2" opacity="0.65" strokeLinecap="round">
          <path d="M104 79 Q109 100 104 122" fill="none" />
          <path d="M126 79 Q131 100 126 122" fill="none" />
          <path d="M145 84 Q149 102 145 122" fill="none" />
          <path d="M90 98 Q122 92 154 99" fill="none" />
          <path d="M86 113 Q122 107 154 114" fill="none" />
        </g>
        {/* Crisp folded white top blanket cuff */}
        <path
          d="M74 82 C82 76 92 76 99 82 L92 124 L74 124 Z"
          fill="#ffffff"
          stroke="#60a5fa"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Subtle little medical cross badge on duvet */}
        <g opacity="0.9">
          <circle cx="122" cy="102" r="8.5" fill="#ffffff" opacity="0.88" />
          <path d="M118 102 H126 M122 98 V106" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />
        </g>
        {/* One cute animal paw / owl wing resting softly on the folded blanket edge */}
        {animal === 'owl' ? (
          <path
            d="M84 95 C94 91 101 99 97 109 C92 113 83 109 82 101 Z"
            fill={`url(#${uid}-owl-wing)`}
            stroke="#5c2d0c"
            strokeWidth="2"
          />
        ) : (
          <ellipse
            cx="89"
            cy="100"
            rx="9.5"
            ry="6.8"
            transform="rotate(-12 89 100)"
            fill={pawFill}
            stroke={pawStroke}
            strokeWidth="2"
          />
        )}
      </g>

      {/* Wooden Bed Front Rail, Footboard (right) & Legs */}
      <g className="av-bed-frame-front">
        {/* Shorter wooden footboard */}
        <rect x="154" y="68" width="14" height="70" rx="5" fill={`url(#${uid}-wood)`} stroke="#6b3d1e" strokeWidth="2.2" />
        <circle cx="161" cy="67" r="5" fill="#c6834b" stroke="#6b3d1e" strokeWidth="1.9" />
        {/* Bed side rail */}
        <rect x="16" y="121" width="148" height="14" rx="4" fill={`url(#${uid}-wood)`} stroke="#6b3d1e" strokeWidth="2.2" />
        {/* Bed legs */}
        <rect x="14" y="134" width="11" height="12" rx="3" fill="#7c4a21" stroke="#5c2d0c" strokeWidth="1.6" />
        <rect x="155" y="134" width="11" height="12" rx="3" fill="#7c4a21" stroke="#5c2d0c" strokeWidth="1.6" />
      </g>

      {/* Gentle fever heat / sleepy wisps floating above bed */}
      <g className="av-sick-fx">
        <path className="av-fever-wisp av-fever-wisp--1" d="M50 28 Q53 22 49 16" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
        <path className="av-fever-wisp av-fever-wisp--2" d="M62 25 Q65 19 61 13" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
        <text className="av-sleep-z av-sleep-z--1" x="88" y="38" fontSize="11" fontWeight="900" fill="#60a5fa">z</text>
        <text className="av-sleep-z av-sleep-z--2" x="100" y="27" fontSize="14" fontWeight="900" fill="#3b82f6">Z</text>
      </g>
    </g>
  );
}

/* ── Prominent Dizzy Spiral + Orbiting Stars Above Head ('progress') ── */
function renderDizzySpiralHalo() {
  return (
    <g className="av-dizzy-halo-wrap">
      {/* Main spinning spiral swirl right above the head (exact Canva vibe!) */}
      <g className="av-dizzy-spiral-spin">
        {/* Perspective tilted dizzy halo ring */}
        <ellipse
          cx="0"
          cy="0"
          rx="23"
          ry="8"
          fill="none"
          stroke="#0ea5e9"
          strokeWidth="2.2"
          strokeDasharray="10 6"
          opacity="0.82"
        />
        {/* Prominent concentric spiral coil above head */}
        <path
          d="M0 0 C4 -3 9 -1 8 3 C7 7 -3 8 -8 4 C-13 -1 -9 -8 0 -9 C11 -10 18 -4 15 4 C12 10 -9 12 -17 5"
          fill="none"
          stroke="#0284c7"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M0 0 C3 -2 7 0 6 2.5 C5 5 -2 6 -6 3 C-10 0 -7 -6 0 -7"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </g>
      {/* Orbiting colorful dizzy stars around the spiral (compact horizontal orbit so they stay ABOVE head!) */}
      <g className="av-dizzy-stars">
        <path className="av-dizzy-star av-dizzy-star--1" d="M-24 -2 L-22 -6.5 L-20 -2 L-15.5 0 L-20 2 L-22 6.5 L-24 2 L-28.5 0 Z" fill="#f43f5e" />
        <path className="av-dizzy-star av-dizzy-star--2" d="M22 -3 L24 -7.5 L26 -3 L30.5 -1 L26 1 L24 5.5 L22 1 L17.5 -1 Z" fill="#fbbf24" />
        <path className="av-dizzy-star av-dizzy-star--3" d="M-1 -11 L0.8 -15 L2.6 -11 L6.6 -9.2 L2.6 -7.4 L0.8 -3.4 L-1 -7.4 L-5 -9.2 Z" fill="#a855f7" />
      </g>
    </g>
  );
}

/* ── Main KpiAnimalAvatar Component ─────────────────────── */
function KpiAnimalAvatar({ variant = 'kavita', mood = 'neutral', label = 'KPI Animal Avatar' }) {
  const uid = useId().replace(/:/g, '');
  const animal = getAnimalKind(variant);

  // Position offsets per mood so every animation has full room inside viewBox with ZERO clipping
  const isSick = mood === 'good';
  const isVomit = mood === 'danger';
  const isNauseous = mood === 'progress';
  const isHappy = mood === 'excellent';

  // Shift left for vomit (room for parabolic arc & puddle on right) and nauseous (room to faint sideways to the right!)
  const stageTranslateX = isVomit ? -20 : isNauseous ? -34 : 0;
  const stageTranslateY = isHappy ? 4 : isVomit ? -4 : isNauseous ? -6 : 4;

  return (
    <svg
      className={`kpi-teddy-svg kpi-avatar-svg kpi-avatar--${mood} kpi-animal--${animal}`}
      viewBox="-8 -10 196 178"
      role="img"
      aria-label={label}
    >
      {renderDefs(uid)}

      {isSick ? (
        /* 3. SICK IN BED — dedicated horizontal laying-on-bed scene */
        renderSickInBedScene(animal, uid)
      ) : (
        <g className="av-scene">
          {/* Expanding bubbling green vomit puddle on floor ('danger') */}
          {isVomit && (
            <g className="av-vomit-env">
              <g className="av-vomit-puddle-group">
                <ellipse
                  className="av-vomit-puddle"
                  cx="124"
                  cy="137"
                  rx="42"
                  ry="9.5"
                  fill="#65a30d"
                  stroke="#3f6212"
                  strokeWidth="1.9"
                />
                <ellipse cx="120" cy="136" rx="28" ry="5.5" fill="#84cc16" opacity="0.9" />
                <ellipse cx="130" cy="138" rx="14" ry="3" fill="#a3e635" opacity="0.7" />
                {/* Dark chunks sitting in puddle */}
                <circle cx="108" cy="137" r="2.6" fill="#3f6212" />
                <circle cx="138" cy="136" r="2.2" fill="#3f6212" />
                <ellipse cx="124" cy="139" rx="3.4" ry="1.8" fill="#4d7c0f" />
                {/* Popping puddle bubbles */}
                <circle className="av-vomit-bubble av-vomit-bubble--1" cx="104" cy="134" r="3" fill="#bef264" stroke="#4d7c0f" strokeWidth="1.1" />
                <circle className="av-vomit-bubble av-vomit-bubble--2" cx="140" cy="134" r="2.6" fill="#bef264" stroke="#4d7c0f" strokeWidth="1.1" />
                <circle className="av-vomit-bubble av-vomit-bubble--3" cx="122" cy="133" r="2.2" fill="#d9f99d" stroke="#4d7c0f" strokeWidth="1" />
              </g>
            </g>
          )}

          {/* Impact dust puffs on floor when fainting ('progress') */}
          {isNauseous && (
            <g className="av-faint-dust">
              <circle cx="134" cy="128" r="6" fill="#cbd5e1" opacity="0.7" />
              <circle cx="145" cy="123" r="4.5" fill="#e2e8f0" opacity="0.75" />
              <circle cx="124" cy="130" r="4" fill="#cbd5e1" opacity="0.65" />
            </g>
          )}

          {/* Ground shadow */}
          <g transform={`translate(${stageTranslateX}, ${stageTranslateY})`}>
            <ellipse
              className="av-shadow"
              cx="90"
              cy="137"
              rx="30"
              ry="5.5"
              fill="rgba(30, 27, 75, 0.13)"
            />

            {/* Whole-body animated character rig */}
            <g className="av-body-group">
              {renderAnimalBodyParts(animal, uid)}

              {/* Animated Head Group */}
              <g className="av-head">
                {renderAnimalHeadBase(animal, uid)}
                {renderFaceExpression(animal, uid, mood)}

                {/* Gleaming Jeweled Royal Crown ('excellent') */}
                {isHappy && renderCrown(animal, uid)}

                {/* Realistic Multi-Wave Green Vomit Stream Arc ('danger') */}
                {isVomit && (
                  <g className="av-vomit-stream">
                    {/* Thick curved outer green vomit waterfall melting smoothly INTO the puddle! */}
                    <path
                      d="M86 67 C100 73 114 87 121 115 Q134 121 146 114 C136 85 114 69 96 65 Z"
                      fill={`url(#${uid}-vomit-grad)`}
                      stroke="#3f6212"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                      opacity="0.96"
                    />
                    {/* Bright inner toxic-lime liquid stream */}
                    <path
                      d="M89 68 C102 74 117 89 126 115 Q133 119 140 114 C131 87 112 72 95 67 Z"
                      fill="#84cc16"
                      opacity="0.92"
                    />
                    {/* Glossy liquid flow streaks */}
                    <path d="M93 71 C106 80 119 94 129 113" fill="none" stroke="#bef264" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M97 73 C110 82 124 96 135 112" fill="none" stroke="#d9f99d" strokeWidth="1.8" strokeLinecap="round" />
                    {/* Tumbling dark-green vomit chunks */}
                    <circle className="av-vomit-chunk av-vomit-chunk--1" cx="107" cy="82" r="3.1" fill="#3f6212" />
                    <circle className="av-vomit-chunk av-vomit-chunk--2" cx="121" cy="95" r="3.4" fill="#4d7c0f" />
                    <rect className="av-vomit-chunk av-vomit-chunk--3" x="126" y="102" width="4.8" height="4" rx="2" fill="#3f6212" />
                    {/* Flying high-velocity splash droplets */}
                    <circle className="av-vomit-drop av-vomit-drop--1" cx="116" cy="108" r="3.1" fill="#84cc16" stroke="#3f6212" strokeWidth="1.1" />
                    <circle className="av-vomit-drop av-vomit-drop--2" cx="149" cy="105" r="3" fill="#a3e635" stroke="#3f6212" strokeWidth="1.1" />
                    <circle className="av-vomit-drop av-vomit-drop--3" cx="106" cy="96" r="2.4" fill="#bef264" />
                    <circle className="av-vomit-drop av-vomit-drop--4" cx="145" cy="93" r="2.3" fill="#bef264" />
                  </g>
                )}
              </g>
            </g>
          </g>

          {/* Spinning Dizzy Spiral Halo & Stars ABOVE the avatar's head (tracks head smoothly as avatar sways and faints!) */}
          {isNauseous && (
            <g className="av-dizzy-tracker">
              {renderDizzySpiralHalo()}
            </g>
          )}

          {/* Happy Superstar Celebration FX: sparkles, musical notes & confetti ('excellent') */}
          {isHappy && (
            <g className="av-happy-fx">
              <path className="av-star av-star--1" d="M24 28 L26.5 21 L29 28 L36 30.5 L29 33 L26.5 40 L24 33 L17 30.5 Z" fill="#fbbf24" />
              <path className="av-star av-star--2" d="M152 24 L154.5 17 L157 24 L164 26.5 L157 29 L154.5 36 L152 29 L145 26.5 Z" fill="#f472b6" />
              <path className="av-star av-star--3" d="M22 104 L24 98 L26 104 L32 106 L26 108 L24 114 L22 108 L16 106 Z" fill="#38bdf8" />
              <path className="av-star av-star--4" d="M156 100 L158 94 L160 100 L166 102 L160 104 L158 110 L156 104 L150 102 Z" fill="#34d399" />
              {/* Dancing music notes */}
              <text className="av-note av-note--1" x="28" y="68" fontSize="15" fontWeight="900" fill="#a855f7">♪</text>
              <text className="av-note av-note--2" x="142" y="64" fontSize="16" fontWeight="900" fill="#ec4899">♫</text>
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

export default KpiAnimalAvatar;
