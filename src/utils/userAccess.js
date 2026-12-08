// src/utils/userAccess.js
// Centralized role-based access control & team definitions for Sales Dashboard

import { isSSOAdmin } from './ssoAuth';

// Canonical member lists (uppercase for case-insensitive matching against Google Sheets)
export const ACCOUNT_MANAGER_NAMES = ['SHAKTI', 'KAVITA', 'LINDA', 'MUUGAA', 'JAY'];
export const AR_TEAM_NAMES = ['USHA', 'KIRTHI', 'NANTHINI'];
export const AWI_NAME = 'AWI';

// Authorized email groups
export const ACCOUNT_MANAGER_EMAILS = [
  'wmdklshakti@gmail.com',  // Shakti
  'wmdklkavita@gmail.com',  // Kavita
  'wmdkllinda@gmail.com',   // Linda
  'wmgjay09@gmail.com',     // Jay
  'cs4@malayanfood.com',    // Muugaa
  'cs3@malayanfood.com',    // Awi (Account Manager access)
];

export const AR_TEAM_EMAILS = [
  'wmdusha@gmail.com',      // Usha
  'wmdkirthi@gmail.com',    // Kirthi
  'wmdnanthini@gmail.com',  // Nanthini
];

/**
 * Resolves the user's access group: 'admin' | 'am' | 'ar'
 */
export function getUserRoleGroup(session) {
  if (!session) return 'am';
  if (isSSOAdmin(session)) return 'admin';

  const email = String(session.email || '').trim().toLowerCase();
  if (AR_TEAM_EMAILS.includes(email)) return 'ar';
  if (ACCOUNT_MANAGER_EMAILS.includes(email)) return 'am';

  return 'am';
}

/**
 * Returns the list of allowed navigation view IDs for a role group.
 * - admin: homepage, kpi, sales, collection, online, admin
 * - am:    homepage, kpi, sales, collection
 * - ar:    homepage, kpi, collection
 */
export function getAllowedViewsForRole(roleGroup) {
  if (roleGroup === 'admin') {
    return ['homepage', 'kpi', 'sales', 'collection', 'payment-update', 'online', 'admin'];
  }
  if (roleGroup === 'ar') {
    return ['homepage', 'kpi', 'collection', 'payment-update'];
  }
  // Account Managers (including Awi)
  return ['homepage', 'kpi', 'sales', 'collection', 'payment-update'];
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
