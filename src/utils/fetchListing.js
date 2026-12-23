// src/utils/fetchListing.js
// Ultra-fast client for SKU Listing data synced from Google Sheets -> Sales Supabase.
// Uses an 80-byte `synced_at` delta check + localStorage cache so unchanged polls download 0 bytes.

import { SALES_SUPABASE_URL, SALES_SUPABASE_ANON_KEY } from './fetchOrderTracking';

const SNAPSHOT_CACHE_KEY = 'wmd_listing_snapshot_cache_v1';
const MATRIX_CACHE_PREFIX = 'wmd_listing_matrix_v1_';

export const LISTING_STATUS_META = {
  L: { code: 'L', label: 'Listed', short: 'Listed', tone: 'listed' },
  A: { code: 'A', label: 'Approved', short: 'Appr', tone: 'approved' },
  D: { code: 'D', label: 'De-listed', short: 'Delist', tone: 'delisted' },
  N: { code: 'N', label: 'Not Listed', short: 'Not Listed', tone: 'gap' },
  X: { code: 'X', label: 'N/A', short: 'N/A', tone: 'na' },
  '': { code: '', label: '-', short: '-', tone: 'blank' },
};

// In-memory caches to keep tab switching instant (0ms)
const memoryMatrixCache = new Map();
let memoryAllMatrices = { syncedAt: null, data: null };

function getHeaders(extra = {}) {
  return {
    apikey: SALES_SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SALES_SUPABASE_ANON_KEY}`,
    ...extra,
  };
}

function isMissingTableError(status, text) {
  const s = String(text || '').toLowerCase();
  return (
    status === 404 ||
    s.includes('pgrst205') ||
    s.includes('could not find the table') ||
    s.includes('does not exist')
  );
}

export function readCachedListingSnapshot() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.synced_at) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedListingSnapshot(snapshot) {
  if (typeof window === 'undefined' || !snapshot) return;
  try {
    window.localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches the single-row pre-aggregated Listing snapshot (~60 KB).
 * When `force = false` and a local cache exists, checks `synced_at` first (80 bytes)
 * and skips downloading the full payload if nothing changed.
 */
export async function fetchListingSnapshot({ force = false } = {}) {
  const cached = readCachedListingSnapshot();

  if (!force && cached?.synced_at) {
    try {
      const pingUrl = `${SALES_SUPABASE_URL}/rest/v1/listing_snapshots?select=synced_at&id=eq.current`;
      const pingRes = await fetch(pingUrl, { headers: getHeaders(), cache: 'no-store' });
      if (!pingRes.ok) {
        const text = await pingRes.text().catch(() => '');
        if (isMissingTableError(pingRes.status, text)) {
          return { snapshot: null, notSetup: true, fromCache: false };
        }
      } else {
        const pingRows = await pingRes.json();
        const remoteSyncedAt = Array.isArray(pingRows) ? pingRows[0]?.synced_at : null;
        if (remoteSyncedAt && remoteSyncedAt === cached.synced_at) {
          return { snapshot: cached, notSetup: false, fromCache: true };
        }
      }
    } catch {
      // Fall through to full fetch
    }
  }

  const url = `${SALES_SUPABASE_URL}/rest/v1/listing_snapshots?select=id,synced_at,spreadsheet_id,total_active_skus,total_customers,total_outlets,skus,am_summary,se_summary,customers,sku_summary&id=eq.current`;
  const res = await fetch(url, { headers: getHeaders(), cache: 'no-store' });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (isMissingTableError(res.status, text)) {
      return { snapshot: null, notSetup: true, fromCache: false };
    }
    throw new Error(`Listing fetch failed (${res.status}): ${text || res.statusText}`);
  }

  const rows = await res.json();
  const snapshot = Array.isArray(rows) ? rows[0] || null : null;
  if (snapshot) {
    writeCachedListingSnapshot(snapshot);
  }
  return { snapshot, notSetup: false, fromCache: false };
}

/**
 * On-demand fetch for a single customer's compact SKU x Outlet matrix (~2-12 KB).
 */
export async function fetchCustomerMatrix(customerKey, syncedAt = '') {
  if (!customerKey) return null;
  const cacheKey = `${customerKey}::${syncedAt}`;
  if (memoryMatrixCache.has(cacheKey)) {
    return memoryMatrixCache.get(cacheKey);
  }

  if (typeof window !== 'undefined' && syncedAt) {
    try {
      const raw = window.sessionStorage.getItem(`${MATRIX_CACHE_PREFIX}${customerKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.synced_at === syncedAt) {
          memoryMatrixCache.set(cacheKey, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  const url = `${SALES_SUPABASE_URL}/rest/v1/listing_customer_matrices?select=customer_key,tab_name,customer_name,am,outlet_mode,outlets,matrix,synced_at&customer_key=eq.${encodeURIComponent(
    customerKey
  )}`;
  const res = await fetch(url, { headers: getHeaders(), cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Matrix fetch failed (${res.status}): ${text || res.statusText}`);
  }
  const rows = await res.json();
  const row = Array.isArray(rows) ? rows[0] || null : null;
  if (row) {
    memoryMatrixCache.set(cacheKey, row);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(`${MATRIX_CACHE_PREFIX}${customerKey}`, JSON.stringify(row));
      } catch {
        // Ignore quota errors
      }
    }
  }
  return row;
}

/**
 * On-demand fetch for all customer matrices (used only when drilling into a specific SKU
 * to see every customer/outlet missing that SKU). Cached per `syncedAt`.
 */
export async function fetchAllCustomerMatrices(syncedAt = '') {
  if (memoryAllMatrices.data && memoryAllMatrices.syncedAt === syncedAt) {
    return memoryAllMatrices.data;
  }

  const url = `${SALES_SUPABASE_URL}/rest/v1/listing_customer_matrices?select=customer_key,customer_name,am,outlet_mode,outlets,matrix,synced_at&order=customer_name.asc`;
  const res = await fetch(url, { headers: getHeaders(), cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`All matrices fetch failed (${res.status}): ${text || res.statusText}`);
  }
  const rows = await res.json();
  const list = Array.isArray(rows) ? rows : [];
  memoryAllMatrices = { syncedAt, data: list };
  list.forEach((row) => {
    if (row?.customer_key) {
      memoryMatrixCache.set(`${row.customer_key}::${syncedAt || row.synced_at || ''}`, row);
    }
  });
  return list;
}

/**
 * Fetches recent status changes from `listing_change_log` (newest first).
 */
export async function fetchListingChanges({ limit = 200 } = {}) {
  const url = `${SALES_SUPABASE_URL}/rest/v1/listing_change_log?select=id,changed_at,change_month,customer_key,customer_name,outlet_name,am,se,sku_code,sku_name,old_status,new_status,change_type&order=changed_at.desc&limit=${limit}`;
  const res = await fetch(url, { headers: getHeaders(), cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (isMissingTableError(res.status, text)) return [];
    throw new Error(`Change log fetch failed (${res.status}): ${text || res.statusText}`);
  }
  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

/**
 * Exports unlisted/approved SKUs for a selected customer into a clean pitch PDF.
 */
export async function exportCustomerGapPdf({ customer, skus = [], matrix = {}, outlets = [] }) {
  if (!customer) return;
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default || autoTableMod;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const dateStr = new Date().toLocaleDateString('en-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  doc.setFontSize(14);
  doc.setTextColor(7, 43, 97);
  doc.text(`${customer.customerName} — Not Listed SKUs`, 14, 16);

  doc.setFontSize(9);
  doc.setTextColor(75, 99, 135);
  const kpiText = customer.kpiPercent != null ? `${customer.kpiPercent.toFixed(1)}%` : '-';
  doc.text(
    `AM: ${customer.am || '-'}  |  KPI: ${kpiText} (${customer.listed}/${customer.eligible})  |  ${dateStr}`,
    14,
    22
  );

  const rows = [];
  skus.forEach((sku) => {
    const arr = matrix[String(sku.code || '').toUpperCase()] || [];
    let gapCount = 0;
    let apprCount = 0;
    let delistCount = 0;
    const missingOutlets = [];
    arr.forEach((code, idx) => {
      if (code === 'N') {
        gapCount++;
        if (outlets[idx]?.name) missingOutlets.push(outlets[idx].name);
      } else if (code === 'A') {
        apprCount++;
      } else if (code === 'D') {
        delistCount++;
        if (outlets[idx]?.name) missingOutlets.push(`${outlets[idx].name} (Delist)`);
      }
    });
    if (gapCount > 0 || apprCount > 0 || delistCount > 0) {
      const statusStr =
        outlets.length <= 1
          ? delistCount > 0
            ? 'DE-LISTED'
            : apprCount > 0
              ? 'APPROVED'
              : 'NOT LISTED'
          : `${gapCount} Not Listed${apprCount ? `, ${apprCount} Appr` : ''}${delistCount ? `, ${delistCount} Delist` : ''}`;
      rows.push([
        sku.code,
        sku.name,
        sku.group || '-',
        statusStr,
        outlets.length > 1 ? missingOutlets.slice(0, 4).join(', ') + (missingOutlets.length > 4 ? ` +${missingOutlets.length - 4}` : '') : '',
      ]);
    }
  });

  autoTable(doc, {
    startY: 27,
    head: [outlets.length > 1 ? ['Code', 'Product', 'Group', 'Status', 'Outlets'] : ['Code', 'Product', 'Group', 'Status']],
    body: outlets.length > 1 ? rows : rows.map((r) => r.slice(0, 4)),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [7, 43, 97], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [243, 247, 253] },
  });

  const safeName = String(customer.customerName || 'customer')
    .replace(/[^a-z0-9]+/gi, '_')
    .toLowerCase();
  doc.save(`not_listed_${safeName}.pdf`);
}
