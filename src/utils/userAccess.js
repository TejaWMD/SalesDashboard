// src/utils/userAccess.js
// Centralized role-based access control & team definitions for Sales Dashboard

import { isSSOAdmin } from './ssoAuth';

// Canonical member lists (uppercase for case-insensitive matching against Google Sheets)
export const ACCOUNT_MANAGER_NAMES = ['SHAKTI', 'KAVITA', 'LINDA', 'MUUGAA', 'JAY'];
export const AR_TEAM_NAMES = ['USHA', 'KIRTHI', 'NANTHINI'];
export const SE_TEAM_NAMES = ['MALIK', 'WAN', 'WINNIE', 'LYNA', 'ERIE', 'KHAIRUL', 'HAMKA'];
export const AWI_NAME = 'AWI';

// Authorized email groups
export const ACCOUNT_MANAGER_EMAILS = [
  'wmdklshakti@gmail.com',  // Shakti (Account Manager)
  'wmdklkavita@gmail.com',  // Kavita (Account Manager)
  'wmdkllinda@gmail.com',   // Linda (Account Manager)
  'wmgjay09@gmail.com',     // Jay (Manager)
  'cs4@malayanfood.com',    // Muugaa (Manager)
  'cs3@malayanfood.com',    // Awi (Manager)
  'info@malayanfood.com',   // Tamil (Manager)
];

export const SE_TEAM_EMAILS = [
  'wmdmalik@gmail.com',     // Malik (SE)
  'wmdwan@gmail.com',       // Wan (SE)
  'wmdwinnie@gmail.com',    // Winnie (SE)
  'wmdlyna@gmail.com',      // Lyna (SE)
  'wmdkhairul@gmail.com',   // Khairul (SE)
  'wmderie@gmail.com',      // Erie (SE)
  'wmdhamka@gmail.com',     // Hamka (SE)
];

export const AR_TEAM_EMAILS = [
  'wmdusha@gmail.com',      // Usha
  'wmdkirthi@gmail.com',    // Kirthi
  'wmdnanthini@gmail.com',  // Nanthini
];

/**
 * Resolves the user's access group: 'admin' | 'am' | 'ar' | 'se'
 */
export function getUserRoleGroup(session) {
  if (!session) return 'am';
  if (isSSOAdmin(session)) return 'admin';

  const email = String(session.email || '').trim().toLowerCase();
  if (AR_TEAM_EMAILS.includes(email)) return 'ar';
  if (SE_TEAM_EMAILS.includes(email)) return 'se';
  if (String(session.role_label || '').trim().toUpperCase() === 'SE') return 'se';
  if (ACCOUNT_MANAGER_EMAILS.includes(email)) return 'am';

  return 'am';
}

/**
 * Returns the list of allowed navigation view IDs for a role group.
 * - admin: homepage, kpi, sales, collection, credit-note, payment-update, online, admin
 * - am:    homepage, kpi, sales, collection, credit-note, payment-update
 * - ar:    homepage, kpi, collection, credit-note, payment-update
 * - se:    homepage, kpi, sales
 */
export function getAllowedViewsForRole(roleGroup) {
  if (roleGroup === 'admin') {
    return ['homepage', 'kpi', 'sales', 'listing', 'collection', 'credit-note', 'payment-update', 'online', 'order-tracking', 'admin'];
  }
  if (roleGroup === 'ar') {
    return ['homepage', 'kpi', 'collection', 'credit-note', 'payment-update'];
  }
  if (roleGroup === 'se') {
    return ['homepage', 'kpi', 'sales', 'listing'];
  }
  // Account Managers (including Awi)
  return ['homepage', 'kpi', 'sales', 'listing', 'collection', 'credit-note', 'payment-update'];
}

export function canAccessView(roleGroup, viewId) {
  return getAllowedViewsForRole(roleGroup).includes(viewId);
}

/**
 * Normalizes a person name from Google Sheets for consistent matching.
 */
export function normalizePersonName(name) {
  const normalized = String(name || '').trim().toUpperCase();
  if (normalized === 'KEERTHI') return 'KIRTHI';
  return normalized;
}
