// src/config/memberProfiles.js
// Centralized team member visual profiles, card colour themes, and avatar animation stage rules.

import { MONTH_ORDER, normalizeMonth } from '../utils/fetchSheet';
import { AWI_NAME } from '../utils/userAccess';

export const MEMBER_PROFILES = {
  SHAKTI: {
    id: 'shakti',
    name: 'SHAKTI',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    animal: 'Unicorn',
    animalKey: 'unicorn',
    emoji: '🦄',
    hasAvatarAssets: true,
    // Purple
    accent: '#7c3aed',
    soft: '#f3e8ff',
    border: '#c4b5fd',
    cardBg: '#faf5ff',
    shadow: 'rgba(124, 58, 237, 0.22)',
    gradient: 'linear-gradient(135deg, #7c3aed, #a855f7)',
  },
  MUUGAA: {
    id: 'muugaa',
    name: 'MUUGAA',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    animal: 'Tiger',
    animalKey: 'tiger',
    emoji: '🐯',
    hasAvatarAssets: true,
    // Orange
    accent: '#ea580c',
    soft: '#ffedd5',
    border: '#fdba74',
    cardBg: '#fff7ed',
    shadow: 'rgba(234, 88, 12, 0.22)',
    gradient: 'linear-gradient(135deg, #ea580c, #fb923c)',
  },
  KAVITA: {
    id: 'kavita',
    name: 'KAVITA',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    animal: 'Wolf',
    animalKey: 'wolf',
    emoji: '🐺',
    hasAvatarAssets: true,
    // Blue
    accent: '#2563eb',
    soft: '#dbeafe',
    border: '#93c5fd',
    cardBg: '#eff6ff',
    shadow: 'rgba(37, 99, 235, 0.22)',
    gradient: 'linear-gradient(135deg, #2563eb, #60a5fa)',
  },
  LINDA: {
    id: 'linda',
    name: 'LINDA',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    animal: 'Dragon',
    animalKey: 'dragon',
    emoji: '🐉',
    hasAvatarAssets: true,
    // Red
    accent: '#dc2626',
    soft: '#fee2e2',
    border: '#fca5a5',
    cardBg: '#fef2f2',
    shadow: 'rgba(220, 38, 38, 0.22)',
    gradient: 'linear-gradient(135deg, #dc2626, #f87171)',
  },
  KIRTHI: {
    id: 'kirthi',
    name: 'KIRTHI',
    role: 'AR Team • Collection',
    targetType: 'collection',
    animal: 'Golden Retriever',
    animalKey: 'golden_retriever',
    emoji: '🐕',
    hasAvatarAssets: true,
    // Yellow
    accent: '#ca8a04',
    soft: '#fef9c3',
    border: '#fde047',
    cardBg: '#fefce8',
    shadow: 'rgba(202, 138, 4, 0.22)',
    gradient: 'linear-gradient(135deg, #ca8a04, #facc15)',
  },
  USHA: {
    id: 'usha',
    name: 'USHA',
    role: 'AR Team • Collection',
    targetType: 'collection',
    animal: 'Shark',
    animalKey: 'shark',
    emoji: '🦈',
    hasAvatarAssets: true,
    // Silver
    accent: '#475569',
    soft: '#e2e8f0',
    border: '#94a3b8',
    cardBg: '#f1f5f9',
    shadow: 'rgba(71, 85, 105, 0.24)',
    gradient: 'linear-gradient(135deg, #475569, #94a3b8)',
  },
  NANTHINI: {
    id: 'nanthini',
    name: 'NANTHINI',
    role: 'AR Team • Collection',
    targetType: 'collection',
    animal: 'Elephant',
    animalKey: 'elephant',
    emoji: '🐘',
    hasAvatarAssets: true,
    // Peach
    accent: '#e07a5f',
    soft: '#ffe4d6',
    border: '#f9b99e',
    cardBg: '#fff5f0',
    shadow: 'rgba(224, 122, 95, 0.24)',
    gradient: 'linear-gradient(135deg, #e07a5f, #f6ad93)',
  },
  AWI: {
    id: 'awi',
    name: AWI_NAME,
    role: 'Team Lead • Top 5 Sales',
    targetType: 'sales',
    animal: 'Panda',
    animalKey: 'panda',
    emoji: '🐼',
    hasAvatarAssets: true,
    cardPattern: 'panda',
    // White & Black Spots (Panda)
    accent: '#18181b',
    soft: '#f4f4f5',
    border: '#27272a',
    cardBg: '#ffffff',
    shadow: 'rgba(24, 24, 27, 0.24)',
    gradient: 'linear-gradient(135deg, #18181b, #3f3f46)',
  },
  JAY: {
    id: 'jay',
    name: 'JAY',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    animal: 'Eagle',
    animalKey: 'eagle',
    emoji: '🦅',
    hasAvatarAssets: true,
    // Brown
    accent: '#7c4318',
    soft: '#f3e3d3',
    border: '#cfa37e',
    cardBg: '#fbf4ec',
    shadow: 'rgba(124, 67, 24, 0.24)',
    gradient: 'linear-gradient(135deg, #7c4318, #a86434)',
  },
  MALIK: {
    id: 'malik',
    name: 'MALIK',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Lion',
    animalKey: 'lion',
    emoji: '🦁',
    hasAvatarAssets: false,
    // Emerald
    accent: '#059669',
    soft: '#d1fae5',
    border: '#6ee7b7',
    cardBg: '#ecfdf5',
    shadow: 'rgba(5, 150, 105, 0.22)',
    gradient: 'linear-gradient(135deg, #059669, #34d399)',
  },
  WAN: {
    id: 'wan',
    name: 'WAN',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Fox',
    animalKey: 'fox',
    emoji: '🦊',
    hasAvatarAssets: false,
    // Indigo
    accent: '#4f46e5',
    soft: '#e0e7ff',
    border: '#a5b4fc',
    cardBg: '#eef2ff',
    shadow: 'rgba(79, 70, 229, 0.22)',
    gradient: 'linear-gradient(135deg, #4f46e5, #818cf8)',
  },
  WINNIE: {
    id: 'winnie',
    name: 'WINNIE',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Rabbit',
    animalKey: 'rabbit',
    emoji: '🐰',
    hasAvatarAssets: false,
    // Pink
    accent: '#db2777',
    soft: '#fce7f3',
    border: '#f9a8d4',
    cardBg: '#fdf2f8',
    shadow: 'rgba(219, 39, 119, 0.22)',
    gradient: 'linear-gradient(135deg, #db2777, #f472b6)',
  },
  LYNA: {
    id: 'lyna',
    name: 'LYNA',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Butterfly',
    animalKey: 'butterfly',
    emoji: '🦋',
    hasAvatarAssets: false,
    // Fuchsia
    accent: '#a21caf',
    soft: '#fae8ff',
    border: '#e879f9',
    cardBg: '#fdf4ff',
    shadow: 'rgba(162, 28, 175, 0.22)',
    gradient: 'linear-gradient(135deg, #a21caf, #d946ef)',
  },
  ERIE: {
    id: 'erie',
    name: 'ERIE',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Dolphin',
    animalKey: 'dolphin',
    emoji: '🐬',
    hasAvatarAssets: false,
    // Sky
    accent: '#0284c7',
    soft: '#e0f2fe',
    border: '#7dd3fc',
    cardBg: '#f0f9ff',
    shadow: 'rgba(2, 132, 199, 0.22)',
    gradient: 'linear-gradient(135deg, #0284c7, #38bdf8)',
  },
  KHAIRUL: {
    id: 'khairul',
    name: 'KHAIRUL',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Bear',
    animalKey: 'bear',
    emoji: '🐻',
    hasAvatarAssets: false,
    // Amber
    accent: '#d97706',
    soft: '#fef3c7',
    border: '#fcd34d',
    cardBg: '#fffbeb',
    shadow: 'rgba(217, 119, 6, 0.22)',
    gradient: 'linear-gradient(135deg, #d97706, #fbbf24)',
  },
  HELEN: {
    id: 'helen',
    name: 'HELEN',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Swan',
    animalKey: 'swan',
    emoji: '🦢',
    hasAvatarAssets: false,
    // Rose
    accent: '#e11d48',
    soft: '#ffe4e6',
    border: '#fda4af',
    cardBg: '#fff1f2',
    shadow: 'rgba(225, 29, 72, 0.22)',
    gradient: 'linear-gradient(135deg, #e11d48, #fb7185)',
  },
  HAMKA: {
    id: 'hamka',
    name: 'HAMKA',
    role: 'Sales Executive • Sales',
    targetType: 'sales',
    animal: 'Leopard',
    animalKey: 'leopard',
    emoji: '🐆',
    hasAvatarAssets: false,
    // Teal
    accent: '#0d9488',
    soft: '#ccfbf1',
    border: '#5eead4',
    cardBg: '#f0fdfa',
    shadow: 'rgba(13, 148, 136, 0.22)',
    gradient: 'linear-gradient(135deg, #0d9488, #2dd4bf)',
  },
};

export function getMemberProfile(name) {
  const key = String(name || '').trim().toUpperCase();
  return MEMBER_PROFILES[key] || MEMBER_PROFILES.SHAKTI;
}

/**
 * Resolves which numbered avatar animation (1..5) to display:
 * - Homepage ('homepage'): always stage 1.
 * - KPI page ('kpi'):
 *   - No data: stage 1.
 *   - Until the 7th day of the current month (days 1-7, or a future month): stage 1.
 *   - Starting from the 8th day of the month (day >= 8 of current month, or past months / ALL):
 *       0-39%    -> 2
 *       40-64%   -> 3
 *       65-89%   -> 4
 *       >= 90%   -> 5
 */
export function resolveAvatarStage({
  page = 'homepage',
  percent = 0,
  hasData = true,
  selectedMonth = '',
  now = new Date(),
} = {}) {
  if (page !== 'kpi') return 1;
  if (!hasData || percent == null || Number.isNaN(Number(percent))) return 1;

  const normalized = normalizeMonth(selectedMonth);
  if (normalized && normalized !== 'ALL') {
    const selectedIdx = MONTH_ORDER.indexOf(normalized);
    const currentIdx = now.getMonth(); // 0..11
    if (selectedIdx !== -1) {
      if (selectedIdx > currentIdx) {
        return 1;
      }
      if (selectedIdx === currentIdx && now.getDate() < 8) {
        return 1;
      }
    }
  } else if (!normalized && now.getDate() < 8) {
    return 1;
  }

  const pct = Math.round(Math.max(0, Number(percent) || 0));
  if (pct < 40) return 2;
  if (pct < 65) return 3;
  if (pct < 90) return 4;
  return 5;
}

/**
 * Returns the public asset URL for a member's animated transparent WebP avatar,
 * or null if that member's avatar assets have not been added yet.
 */
export function getMemberAvatarSrc(profile, stage = 1) {
  if (!profile || !profile.hasAvatarAssets) return null;
  const clampedStage = Math.max(1, Math.min(5, Number(stage) || 1));
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}avatars/${profile.animalKey}_${clampedStage}.webp`;
}
