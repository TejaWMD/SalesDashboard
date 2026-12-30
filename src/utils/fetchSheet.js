// src/utils/fetchSheet.js
import Papa from 'papaparse';

// Google Sheet configurations
export const SALES_SHEET = {
  id: '11ww5CiQYESF4E513Sxrx789uLmokkFdw',
  gid: '1281119238',
  tab: 'Data for TV',
};

export const SE_SALES_SHEET = {
  id: '11ww5CiQYESF4E513Sxrx789uLmokkFdw',
  gid: '1299820379',
  tab: 'SE Sales',
};

export const PAYMENT_SHEET = {
  id: '1z2lgK4l9GKiykqMPJk_UF9NzQnzUJIPOiLhv0qfeVm4',
  gid: '969611760',
  tab: 'SUMMARY OCTOBER TEJA',
};

/**
 * Collection Month Tabs & GIDs
 * Add or update upcoming months and their Google Sheet GIDs here!
 */
export const COLLECTION_MONTHS = [
  { label: 'OCTOBER', gid: '969611760', tab: 'SUMMARY OCTOBER TEJA' },
  { label: 'NOVEMBER', gid: '182735412', tab: 'SUMMARY NOVEMBER TEJA' },
  { label: 'DECEMBER', gid: '45624732', tab: 'SUMMARY DECEMBER TEJA' },
];

export const ONLINE_SHEET = {
  id: '1Ca_p2pDurpAjeO0hdCeAqTPpcLO2EMZ86emzvhYXlJY',
  gid: '626150938',
  tab: 'NOVEMBER 2026',
};

export const OUTLETS_SHEET = {
  id: '1TaW5_E-9nDcZgpQ1Oc5zfePXFbU8oI7D6yODgYQNenQ',
  gid: '565394578',
  tab: 'OUTLETS (AM & SE)',
};

export const AR_OUTLETS_SHEET = {
  id: PAYMENT_SHEET.id,
  gid: '1641977075',
  tab: 'SUMMARY DECEMBER',
};

// Backward-compatibility aliases
export const SHEET_ID = SALES_SHEET.id;
export const SHEET_GID = SALES_SHEET.gid;
export const SHEET_TAB_NAME = SALES_SHEET.tab;

/**
 * Standard 12-month calendar order
 */
export const MONTH_ORDER = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const MONTH_NAME_MAP = {
  JANUARY: 'JAN',
  FEBRUARY: 'FEB',
  MARCH: 'MAR',
  APRIL: 'APR',
  MAY: 'MAY',
  JUNE: 'JUN',
  JULY: 'JUL',
  AUGUST: 'AUG',
  SEPTEMBER: 'SEP',
  SEPT: 'SEP',
  OCTOBER: 'OCT',
  OKTOBER: 'OCT',
  NOVEMBER: 'NOV',
  DECEMBER: 'DEC',
  DISEMBER: 'DEC',
};

/**
 * Normalizes month strings so variations like "JULY", "SEPT",
 * "NOVEMBER", "OKTOBER 2026" map to standard 3-letter codes ("JUL", "SEP", "NOV", "OCT")
 */
export function normalizeMonth(monthStr) {
  if (!monthStr) return '';
  const clean = String(monthStr).trim().toUpperCase();
  if (MONTH_ORDER.includes(clean)) return clean;
  if (MONTH_NAME_MAP[clean]) return MONTH_NAME_MAP[clean];

  // Handle strings like "NOVEMBER 2026" or "OCT 2026"
  const firstToken = clean.split(/[\s\-_/]+/)[0];
  if (MONTH_ORDER.includes(firstToken)) return firstToken;
  if (MONTH_NAME_MAP[firstToken]) return MONTH_NAME_MAP[firstToken];

  return clean;
}

/**
 * Returns the 3-letter month code for the given date (e.g. 'NOV', 'DEC').
 */
export function getCurrentMonthCode(date = new Date()) {
  return MONTH_ORDER[date.getMonth()] || 'JAN';
}

/**
 * Picks the default Sales month: current calendar month if available,
 * otherwise the latest available month.
 */
export function getDefaultSalesMonth(availableMonths = [], date = new Date()) {
  const currentCode = getCurrentMonthCode(date);
  if (!Array.isArray(availableMonths) || availableMonths.length === 0) {
    return currentCode;
  }
  if (availableMonths.includes(currentCode)) {
    return currentCode;
  }
  return availableMonths[availableMonths.length - 1];
}

/**
 * Returns an empty payment data structure (all zeros) for months
 * that do not have collection data yet.
 */
export function createEmptyPaymentData() {
  return {
    rows: [],
    picList: [],
    summary: {
      totalTarget: 0,
      totalCollected: 0,
      totalPending: 0,
      overallCollectionRate: null,
      overallPendingRate: null,
      totalCustomers: 0,
    },
  };
}

/**
 * Extracts the standard 3-letter month code (e.g. 'OCT', 'NOV', 'DEC')
 * from a COLLECTION_MONTHS entry.
 */
export function getCollectionMonthCode(monthEntry) {
  if (!monthEntry) return '';
  const fromLabel = normalizeMonth(monthEntry.label);
  if (MONTH_ORDER.includes(fromLabel)) return fromLabel;
  if (monthEntry.tab) {
    const tokens = String(monthEntry.tab).trim().toUpperCase().split(/[\s\-_/]+/);
    for (const token of tokens) {
      const code = normalizeMonth(token);
      if (MONTH_ORDER.includes(code)) return code;
    }
  }
  return fromLabel || '';
}

/**
 * Finds the configured COLLECTION_MONTHS entry matching a given month code,
 * or returns null if that month has no collection sheet configured yet.
 */
export function findCollectionMonthByCode(monthCode, collectionMonths = COLLECTION_MONTHS) {
  const targetCode = normalizeMonth(monthCode);
  if (!targetCode || !Array.isArray(collectionMonths)) return null;
  return collectionMonths.find((m) => getCollectionMonthCode(m) === targetCode) || null;
}

function normalizeOwnerKey(name) {
  const normalized = String(name || '').trim().toUpperCase();
  if (normalized === 'KEERTHI') return 'KIRTHI';
  return normalized;
}

/**
 * Aggregates raw payment rows by either Account Manager (Column B, groupBy='am')
 * or AR Team (Column C, groupBy='ar'), optionally filtering to an allowed list of names.
 */
export function buildPaymentViewData(rawRows = [], { groupBy = 'am', allowedNames = null } = {}) {
  const allowedSet = Array.isArray(allowedNames) && allowedNames.length > 0
    ? new Set(allowedNames.map((n) => normalizeOwnerKey(n)))
    : null;

  const filteredRows = [];
  const picMap = {};

  let totalTarget = 0;
  let totalCollected = 0;
  let totalPending = 0;
  let hasTarget = false;
  let hasCollected = false;
  let hasPending = false;

  (Array.isArray(rawRows) ? rawRows : []).forEach((row) => {
    const rawOwner = groupBy === 'ar' ? (row.ar || '') : (row.accountManager ?? row.person ?? '');
    const ownerClean = String(rawOwner || '').trim();
    const ownerUpper = normalizeOwnerKey(ownerClean);

    if (allowedSet && !allowedSet.has(ownerUpper)) {
      return;
    }

    const ownerName = ownerUpper || ownerClean || 'Unassigned';
    const target = row.target !== null && row.target !== undefined && !isNaN(row.target) ? Number(row.target) : 0;
    const collected = row.collected !== null && row.collected !== undefined && !isNaN(row.collected) ? Number(row.collected) : 0;
    const pending = row.pending !== null && row.pending !== undefined && !isNaN(row.pending) ? Number(row.pending) : 0;

    if (!row.isTargetBlank && row.target !== null && row.target !== undefined) hasTarget = true;
    if (!row.isCollectedBlank && row.collected !== null && row.collected !== undefined) hasCollected = true;
    if (!row.isPendingBlank && row.pending !== null && row.pending !== undefined) hasPending = true;

    totalTarget += target;
    totalCollected += collected;
    totalPending += pending;

    const picKey = ownerName.toUpperCase();
    if (!picMap[picKey]) {
      picMap[picKey] = {
        name: ownerName,
        target: 0,
        hasTarget: false,
        collected: 0,
        pending: 0,
        customerCount: 0,
      };
    }

    if (!row.isTargetBlank && row.target !== null && row.target !== undefined) {
      picMap[picKey].target += target;
      picMap[picKey].hasTarget = true;
    }
    picMap[picKey].collected += collected;
    picMap[picKey].pending += pending;
    picMap[picKey].customerCount += 1;

    filteredRows.push({
      ...row,
      person: ownerName,
      accountManager: row.accountManager ?? row.person ?? 'Unassigned',
      ar: row.ar || 'Unassigned',
    });
  });

  const combinedTotal = totalCollected + totalPending;
  const overallBasis = hasTarget && totalTarget > 0 ? totalTarget : combinedTotal;
  const overallCollectionRate = overallBasis > 0 ? (totalCollected / overallBasis) * 100 : 0;
  const overallPendingRate = overallBasis > 0 ? (totalPending / overallBasis) * 100 : 0;

  const picList = Object.values(picMap).map((pic) => {
    const combined = pic.collected + pic.pending;
    const picBasis = pic.hasTarget && pic.target > 0 ? pic.target : combined;
    const collectionPercent = picBasis > 0 ? (pic.collected / picBasis) * 100 : 0;
    const pendingPercent = picBasis > 0 ? (pic.pending / picBasis) * 100 : 0;

    let status = 'neutral';
    let statusLabel = 'Awaiting';
    if (picBasis > 0) {
      if (collectionPercent >= 90) {
        status = 'success';
        statusLabel = 'Excellent';
      } else if (collectionPercent >= 60) {
        status = 'primary';
        statusLabel = 'Good Progress';
      } else if (collectionPercent >= 30) {
        status = 'warning';
        statusLabel = 'Pending Followup';
      } else {
        status = 'danger';
        statusLabel = 'Action Needed';
      }
    }

    return {
      ...pic,
      collectionPercent,
      pendingPercent,
      status,
      statusLabel,
    };
  });

  picList.sort((a, b) => {
    if (b.collectionPercent !== a.collectionPercent) {
      return b.collectionPercent - a.collectionPercent;
    }
    return a.name.localeCompare(b.name);
  });

  const ratedPics = picList.filter((pic) => pic.target > 0 || pic.collected > 0 || pic.pending > 0);
  const highestPic = ratedPics[0];
  const lowestPic = ratedPics[ratedPics.length - 1];

  const rankedPicList = picList.map((pic) => ({
    ...pic,
    performanceHighlight:
      pic === highestPic
        ? 'best'
        : pic === lowestPic && lowestPic !== highestPic
          ? 'worst'
          : null,
  }));

  return {
    rows: filteredRows,
    picList: rankedPicList,
    summary: {
      totalTarget: hasTarget ? totalTarget : 0,
      totalCollected: hasCollected ? totalCollected : 0,
      totalPending: hasPending ? totalPending : 0,
      overallCollectionRate,
      overallPendingRate,
      totalCustomers: filteredRows.length,
    },
  };
}

/**
 * Merges multiple payment data objects (e.g. across all collection months for 'ALL' view).
 */
export function mergePaymentDataList(dataList = []) {
  const validList = (Array.isArray(dataList) ? dataList : []).filter(Boolean);
  if (validList.length === 0) return createEmptyPaymentData();

  const rows = [];
  const picMap = {};
  let totalTarget = 0;
  let totalCollected = 0;
  let totalPending = 0;
  let hasTarget = false;

  validList.forEach((data) => {
    if (Array.isArray(data.rows)) {
      rows.push(...data.rows);
    }
    const pics = Array.isArray(data.picList) ? data.picList : [];
    pics.forEach((pic) => {
      const key = String(pic.name || 'Unassigned').trim().toUpperCase();
      if (!picMap[key]) {
        picMap[key] = {
          name: pic.name || 'Unassigned',
          target: 0,
          hasTarget: false,
          collected: 0,
          pending: 0,
          customerCount: 0,
        };
      }
      const target = Number(pic.target) || 0;
      const collected = Number(pic.collected) || 0;
      const pending = Number(pic.pending) || 0;
      const customerCount = Number(pic.customerCount) || 0;

      if (pic.hasTarget || target > 0) {
        picMap[key].hasTarget = true;
        hasTarget = true;
      }
      picMap[key].target += target;
      picMap[key].collected += collected;
      picMap[key].pending += pending;
      picMap[key].customerCount += customerCount;

      totalTarget += target;
      totalCollected += collected;
      totalPending += pending;
    });
  });

  const picList = Object.values(picMap).map((pic) => {
    const combined = pic.collected + pic.pending;
    const basis = pic.hasTarget && pic.target > 0 ? pic.target : combined;
    return {
      ...pic,
      collectionPercent: basis > 0 ? (pic.collected / basis) * 100 : null,
      pendingPercent: basis > 0 ? (pic.pending / basis) * 100 : null,
    };
  });

  const combinedTotal = totalCollected + totalPending;
  const overallBasis = hasTarget && totalTarget > 0 ? totalTarget : combinedTotal;

  return {
    rows,
    picList,
    summary: {
      totalTarget: hasTarget ? totalTarget : 0,
      totalCollected,
      totalPending,
      overallCollectionRate: overallBasis > 0 ? (totalCollected / overallBasis) * 100 : null,
      overallPendingRate: overallBasis > 0 ? (totalPending / overallBasis) * 100 : null,
      totalCustomers: rows.length,
    },
  };
}

/**
 * Fetches configured collection month tabs concurrently and indexes them
 * by normalized 3-letter month code (e.g. 'OCT', 'NOV') and by GID.
 * Optimization: when `existingByMonth` is supplied and `forceAll = false`,
 * past closed months already cached in memory are reused without re-fetching.
 */
export async function fetchAllCollectionMonths(
  collectionMonths = COLLECTION_MONTHS,
  { existingByMonth = null, forceAll = true } = {}
) {
  if (!Array.isArray(collectionMonths) || collectionMonths.length === 0) {
    return { byMonth: {}, byGid: {} };
  }

  const currentCode = getCurrentMonthCode();
  const latestEntry = collectionMonths[collectionMonths.length - 1];
  const latestCode = getCollectionMonthCode(latestEntry);

  const byMonth = {};
  const byGid = {};
  const toFetch = [];

  collectionMonths.forEach((entry) => {
    const monthCode = getCollectionMonthCode(entry);
    const isLiveMonth = monthCode === currentCode || monthCode === latestCode;
    const cached = !forceAll && !isLiveMonth && existingByMonth?.[monthCode];
    if (cached && Array.isArray(cached.rows) && cached.rows.length > 0) {
      byMonth[monthCode] = cached;
      if (entry?.gid != null) byGid[String(entry.gid)] = cached;
    } else {
      toFetch.push(entry);
    }
  });

  const results = await Promise.allSettled(
    toFetch.map(async (entry) => ({
      entry,
      monthCode: getCollectionMonthCode(entry),
      data: await fetchPaymentData(entry),
    }))
  );

  results.forEach((res) => {
    if (res.status === 'fulfilled' && res.value) {
      const { entry, monthCode, data } = res.value;
      if (monthCode) byMonth[monthCode] = data;
      if (entry?.gid != null) byGid[String(entry.gid)] = data;
    } else if (res.status === 'rejected') {
      console.warn('Failed to fetch collection month tab:', res.reason);
    }
  });

  return { byMonth, byGid };
}

/**
 * Picks the default Collection month entry: current calendar month if configured,
 * otherwise the latest configured month.
 */
export function getDefaultCollectionMonth(collectionMonths = COLLECTION_MONTHS, date = new Date()) {
  if (!Array.isArray(collectionMonths) || collectionMonths.length === 0) {
    return null;
  }
  const currentCode = getCurrentMonthCode(date);
  const matched = collectionMonths.find(
    (m) => getCollectionMonthCode(m) === currentCode
  );
  return matched || collectionMonths[collectionMonths.length - 1];
}

/**
 * Picks the default Online tab: current calendar month & year if available
 * (supporting aliases like OKTOBER/OCTOBER), otherwise the latest available tab.
 */
export function getDefaultOnlineTab(tabs = [], date = new Date()) {
  if (!Array.isArray(tabs) || tabs.length === 0) {
    return '';
  }
  const currentCode = getCurrentMonthCode(date);
  const currentYear = String(date.getFullYear());

  const exactMatch = tabs.find((tab) => {
    const upper = String(tab).trim().toUpperCase();
    return normalizeMonth(upper) === currentCode && upper.includes(currentYear);
  });
  if (exactMatch) return exactMatch;

  const monthOnlyMatch = tabs.find(
    (tab) => normalizeMonth(tab) === currentCode
  );
  return monthOnlyMatch || tabs[tabs.length - 1];
}

/**
 * Parses a cell value from Google Sheets.
 * Accurately differentiates between an empty/blank cell and a zero value.
 */
export function parseSheetValue(val) {
  if (val === null || val === undefined) {
    return { raw: '', num: null, isBlank: true };
  }
  const str = String(val).trim();
  if (str === '') {
    return { raw: '', num: null, isBlank: true };
  }

  // Remove commas, currency symbols, percentage signs
  const cleaned = str.replace(/[^0-9.-]/g, '');
  if (cleaned === '' || cleaned === '-') {
    return { raw: str, num: null, isBlank: true };
  }

  const num = parseFloat(cleaned);
  return {
    raw: str,
    num: isNaN(num) ? null : num,
    isBlank: isNaN(num),
  };
}

/**
 * Formats numbers into Malaysian Ringgit style (RM 1,234.56).
 * Returns empty/dash if the cell is blank / null.
 */
export function formatCurrency(amount, includeSymbol = true, blankPlaceholder = '-') {
  if (amount === null || amount === undefined) return blankPlaceholder;
  const num = Number(amount);
  if (isNaN(num)) return blankPlaceholder;
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return includeSymbol ? `RM ${formatted}` : formatted;
}

/**
 * Compact currency for KPI cards / charts (e.g. RM 1.2M, RM 45.2k).
 */
export function formatCompactCurrency(amount) {
  if (amount === null || amount === undefined) return '-';
  const num = Number(amount);
  if (isNaN(num)) return '-';
  if (Math.abs(num) >= 1000000) {
    return `RM ${(num / 1000000).toFixed(2)}M`;
  }
  if (Math.abs(num) >= 1000) {
    return `RM ${(num / 1000).toFixed(1)}k`;
  }
  return `RM ${num.toFixed(0)}`;
}

/**
 * Formats percentages into 1 decimal place with % sign.
 * Returns blankPlaceholder if the cell is blank / null.
 */
export function formatPercent(val, blankPlaceholder = '-') {
  if (val === null || val === undefined) return blankPlaceholder;
  if (typeof val === 'string' && val.includes('%')) {
    const parsed = parseFloat(val.replace(/[^0-9.-]/g, ''));
    if (!isNaN(parsed)) return `${parsed.toFixed(1)}%`;
    return val;
  }
  const num = Number(val);
  if (isNaN(num)) return blankPlaceholder;
  return `${num.toFixed(1)}%`;
}

/**
 * Returns responsive font and element dimensions for Chart.js canvases based on screen width.
 * Ensures chart axes ticks, legend labels, and tooltips are clearly readable on 50" TVs
 * without affecting mobile, laptop, or desktop layouts.
 */
export function getChartResponsiveFonts() {
  if (typeof window === 'undefined') {
    return { tick: 10, legend: 11, boxWidth: 12, padding: 8 };
  }
  const w = window.innerWidth;
  if (w >= 2560) {
    // 4K / UHD 50" TV
    return { tick: 15, legend: 16, boxWidth: 18, padding: 12 };
  }
  if (w >= 1920) {
    // 1080p Full HD 50" TV / Large Display
    return { tick: 12, legend: 13, boxWidth: 14, padding: 10 };
  }
  if (w <= 768) {
    // Phones & Small Tablets: crisp, legible chart labels
    return { tick: 11, legend: 12, boxWidth: 12, padding: 10 };
  }
  // Laptop, Desktop PC
  return { tick: 11, legend: 12, boxWidth: 12, padding: 10 };
}


/**
 * Normalizes an object's keys to uppercase trimmed strings
 */
function normalizeRowKeys(rawRow) {
  const normalized = {};
  for (const key of Object.keys(rawRow)) {
    const cleanKey = key.trim().toUpperCase();
    normalized[cleanKey] = rawRow[key];
  }
  return normalized;
}

/**
 * Fetch wrapper with an abort timeout so a slow/hung Google Sheets endpoint
 * falls back promptly instead of stalling the dashboard indefinitely.
 */
async function fetchTextWithTimeout(url, timeoutMs = 15000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * 1. Fetches Sales Data from Sheet 1 ("Data for TV" tab)
 * Columns: Store, Person in Charge, Month, Target, Sales, S vs T %
 */
export async function fetchSalesData() {
  const timestamp = Date.now();
  const directExportUrl = `https://docs.google.com/spreadsheets/d/${SALES_SHEET.id}/export?format=csv&gid=${SALES_SHEET.gid}&_t=${timestamp}`;
  const fallbackUrl = `https://docs.google.com/spreadsheets/d/${SALES_SHEET.id}/gviz/tq?tqx=out:csv&gid=${SALES_SHEET.gid}&_t=${timestamp}`;

  let csvText = '';
  try {
    csvText = await fetchTextWithTimeout(directExportUrl);
  } catch (err) {
    console.warn('Direct export failed for Sales, trying gviz fallback...', err);
    csvText = await fetchTextWithTimeout(fallbackUrl);
  }

  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        try {
          const rawRows = results.data || [];
          const processed = [];
          const monthsSet = new Set();

          for (let i = 0; i < rawRows.length; i++) {
            const row = normalizeRowKeys(rawRows[i]);

            // Column A: STORE
            const store = (row['STORE'] || '').trim();

            // Column B: PERSON IN CHARGE
            const person = (
              row['PERSON IN CHARGE'] ||
              row['PIC'] ||
              row['PERSON'] ||
              ''
            ).trim();

            // Column C: MONTH
            const rawMonth = (row['MONTH'] || '').trim();
            const month = normalizeMonth(rawMonth);

            // Skip empty placeholder rows where both store and person are blank
            if (!store && !person) continue;

            // Column D: TARGET
            const targetVal = parseSheetValue(row['TARGET']);

            // Column E: SALES
            const salesVal = parseSheetValue(row['SALES']);

            // Column F: S vs T PERCENTAGE
            const sVsTVal = parseSheetValue(
              row['S vs T PERCENTAGE'] ||
              row['S VS T PERCENTAGE'] ||
              row['PERCENTAGE']
            );

            // Column G: PAYMENT PENDING
            const pendingVal = parseSheetValue(
              row['PAYMENT PENDING'] ||
              row['PENDING']
            );

            // Column H: PAYMENT COLLECTED
            const collectedVal = parseSheetValue(
              row['PAYMENT COLLECTED'] ||
              row['COLLECTED'] ||
              row['RECEIVED']
            );

            // Calculate percentage if not explicitly present in sheet but target & sales exist
            let salesPercent = null;
            if (!sVsTVal.isBlank) {
              salesPercent = sVsTVal.num;
            } else if (!salesVal.isBlank && !targetVal.isBlank && targetVal.num > 0) {
              salesPercent = (salesVal.num / targetVal.num) * 100;
            }

            if (month) monthsSet.add(month);

            processed.push({
              id: `${store}-${person}-${month}-${i}`,
              store: store || 'Unknown Store',
              person: person || 'Unassigned',
              month: month || 'OCT',

              // Numbers (null if blank in sheet)
              target: targetVal.isBlank ? null : targetVal.num,
              sales: salesVal.isBlank ? null : salesVal.num,
              salesPercent,
              pending: pendingVal.isBlank ? null : pendingVal.num,
              collected: collectedVal.isBlank ? null : collectedVal.num,

              // Raw text values as entered in sheet
              targetRaw: targetVal.raw,
              salesRaw: salesVal.raw,
              sVsTRaw: sVsTVal.raw,
              pendingRaw: pendingVal.raw,
              collectedRaw: collectedVal.raw,

              // Explicit blank flags
              isTargetBlank: targetVal.isBlank,
              isSalesBlank: salesVal.isBlank,
              isPercentBlank: sVsTVal.isBlank && salesPercent === null,
            });
          }

          // Sort months according to standard calendar order
          const availableMonths = Array.from(monthsSet).sort((a, b) => {
            const ia = MONTH_ORDER.indexOf(a);
            const ib = MONTH_ORDER.indexOf(b);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a.localeCompare(b);
          });

          resolve({
            rows: processed,
            availableMonths: availableMonths.length > 0 ? availableMonths : ['OCT'],
          });
        } catch (error) {
          reject(error);
        }
      },
      error: (err) => reject(err),
    });
  });
}

/**
 * 1b. Fetches SE Sales Data from Sheet ("SE" tab, gid=1299820379)
 * Source columns:
 * A (index 0) = PIC (SE Name)
 * B (index 1) = STORE
 * C (index 2) = MONTH
 * D (index 3) = TARGET SALES
 * E (index 4) = ACTUAL SALES
 */
export async function fetchSeSalesData() {
  const timestamp = Date.now();
  const directExportUrl = `https://docs.google.com/spreadsheets/d/${SE_SALES_SHEET.id}/export?format=csv&gid=${SE_SALES_SHEET.gid}&_t=${timestamp}`;
  const fallbackUrl = `https://docs.google.com/spreadsheets/d/${SE_SALES_SHEET.id}/gviz/tq?tqx=out:csv&gid=${SE_SALES_SHEET.gid}&_t=${timestamp}`;

  let csvText = '';
  try {
    csvText = await fetchTextWithTimeout(directExportUrl);
  } catch (err) {
    console.warn('Direct export failed for SE Sales, trying gviz fallback...', err);
    csvText = await fetchTextWithTimeout(fallbackUrl);
  }

  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: false,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        try {
          const rawRows = results.data || [];
          const processed = [];
          const monthsSet = new Set();

          for (let i = 0; i < rawRows.length; i++) {
            const row = rawRows[i] || [];
            const rawPerson = String(row[0] ?? '').trim();
            const rawStore = String(row[1] ?? '').trim();
            const rawMonth = String(row[2] ?? '').trim();

            // Skip header row
            if (
              i === 0 &&
              (rawPerson.toUpperCase() === 'PIC' ||
                rawPerson.toUpperCase() === 'PERSON IN CHARGE' ||
                rawStore.toUpperCase() === 'STORE')
            ) {
              continue;
            }

            if (!rawStore && !rawPerson) continue;

            const month = normalizeMonth(rawMonth);

            // Column D (index 3): TARGET SALES
            const targetVal = parseSheetValue(row[3]);

            // Column E (index 4): ACTUAL SALES
            const salesVal = parseSheetValue(row[4]);

            let salesPercent = null;
            if (!salesVal.isBlank && !targetVal.isBlank && targetVal.num > 0) {
              salesPercent = (salesVal.num / targetVal.num) * 100;
            }

            if (month) monthsSet.add(month);

            processed.push({
              id: `se-${rawStore}-${rawPerson}-${month}-${i}`,
              store: rawStore || 'Unknown Store',
              person: rawPerson || 'Unassigned',
              month: month || 'DEC',

              target: targetVal.isBlank ? null : targetVal.num,
              sales: salesVal.isBlank ? null : salesVal.num,
              salesPercent,
              pending: null,
              collected: null,

              targetRaw: targetVal.raw,
              salesRaw: salesVal.raw,
              sVsTRaw: '',
              pendingRaw: '',
              collectedRaw: '',

              isTargetBlank: targetVal.isBlank,
              isSalesBlank: salesVal.isBlank,
              isPercentBlank: salesPercent === null,
            });
          }

          const availableMonths = Array.from(monthsSet).sort((a, b) => {
            const ia = MONTH_ORDER.indexOf(a);
            const ib = MONTH_ORDER.indexOf(b);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a.localeCompare(b);
          });

          resolve({
            rows: processed,
            availableMonths: availableMonths.length > 0 ? availableMonths : ['DEC'],
          });
        } catch (error) {
          reject(error);
        }
      },
      error: (err) => reject(err),
    });
  });
}

/**
 * Validates that a fetched CSV actually belongs to a Collection Summary tab
 * (and is not a silent Google Sheets fallback to the first tab such as TRADING TERM).
 */
function isValidPaymentSummaryCsv(csvText) {
  if (!csvText || !String(csvText).trim()) return false;
  const preview = Papa.parse(csvText, {
    header: false,
    preview: 2,
    skipEmptyLines: 'greedy',
  });
  const headerRow = (preview.data && preview.data[0]) || [];
  const colA = String(headerRow[0] || '').trim().toUpperCase();
  const colB = String(headerRow[1] || '').trim().toUpperCase();
  const colC = String(headerRow[2] || '').trim().toUpperCase();
  const colE = String(headerRow[4] || '').trim().toUpperCase();
  return (
    colA.includes('CUSTOMER') &&
    (colB.includes('ACCOUNT') || colB.includes('AM') || colC === 'AR' || colE.includes('TARGET'))
  );
}

/**
 * Fetches Payment Data from Google Sheets.
 *
 * Source columns:
 * A = Customer
 * B = Account Manager
 * C = AR Team
 * E = Target
 * F = Payment Collected (IV Collected = Actual + CN)
 * H = Actual Cash Paid
 * K = Payment Pending
 *
 * No receivable field is created or returned.
 */
export async function fetchPaymentData(monthRef = null) {
  const timestamp = Date.now();

  // Accept either a month config object ({ label, gid, tab }) or a GID string
  let matchedMonth = null;
  if (monthRef && typeof monthRef === 'object') {
    matchedMonth = monthRef;
  } else if (monthRef) {
    matchedMonth = COLLECTION_MONTHS.find(
      (m) =>
        String(m.gid) === String(monthRef) ||
        getCollectionMonthCode(m) === normalizeMonth(monthRef)
    );
  }
  const config = matchedMonth || COLLECTION_MONTHS[COLLECTION_MONTHS.length - 1] || PAYMENT_SHEET;
  const targetGid = String(config.gid || (typeof monthRef === 'string' ? monthRef : '') || PAYMENT_SHEET.gid);
  const targetTab = config.tab || PAYMENT_SHEET.tab;
  const monthCode = getCollectionMonthCode(config) || 'UNK';
  const encodedTab = targetTab ? encodeURIComponent(targetTab) : '';

  const candidateUrls = [];
  if (targetGid) {
    candidateUrls.push(
      `https://docs.google.com/spreadsheets/d/${PAYMENT_SHEET.id}/gviz/tq?tqx=out:csv&gid=${targetGid}&_t=${timestamp}`,
      `https://docs.google.com/spreadsheets/d/${PAYMENT_SHEET.id}/export?format=csv&gid=${targetGid}&_t=${timestamp}`
    );
  }
  if (encodedTab) {
    candidateUrls.push(
      `https://docs.google.com/spreadsheets/d/${PAYMENT_SHEET.id}/gviz/tq?tqx=out:csv&sheet=${encodedTab}&_t=${timestamp}`
    );
  }

  let csvText = '';
  let lastError = null;

  for (const url of candidateUrls) {
    try {
      const text = await fetchTextWithTimeout(url);
      if (!isValidPaymentSummaryCsv(text)) {
        throw new Error(`Unexpected sheet structure for ${targetTab || targetGid}`);
      }
      csvText = text;
      break;
    } catch (err) {
      lastError = err;
      console.warn(`Payment sheet fetch attempt failed (${targetTab || targetGid}):`, err);
    }
  }

  if (!csvText) {
    throw lastError || new Error(`Payment sheet request failed for ${targetTab || targetGid}`);
  }

  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: false,
      skipEmptyLines: 'greedy',

      complete: (results) => {
        try {
          const rawRows = results.data || [];

          if (rawRows.length <= 1) {
            resolve({
              rows: [],
              picList: [],
              summary: {
                totalCollected: null,
                totalPending: null,
                overallCollectionRate: null,
                overallPendingRate: null,
                totalCustomers: 0,
              },
            });
            return;
          }

          const processed = [];
          const picMap = {};

          let totalTarget = 0;
          let totalCollected = 0;
          let totalPending = 0;
          let hasTarget = false;
          let hasCollected = false;
          let hasPending = false;

          // Skip the header row.
          for (let i = 1; i < rawRows.length; i++) {
            const row = rawRows[i] || [];

            // Column A: Customer
            const customer = String(row[0] || '').trim();

            // Column B: Account Manager
            const person = String(row[1] || '').trim();

            // Column C: AR Team
            const arPerson = String(row[2] || '').trim();

            // Skip rows without a customer, account manager, or AR.
            if (!customer && !person && !arPerson) continue;

            // Column E: Target (Column index 4)
            const targetVal = parseSheetValue(row[4]);

            // Column F: Payment Collected (Column index 5)
            const collectedVal = parseSheetValue(row[5]);

            // Column H: Actual Cash Paid (Column index 7)
            const actualVal = parseSheetValue(row[7]);

            // Column K: Payment Pending (Column index 10)
            const pendingVal = parseSheetValue(row[10]);

            const target = targetVal.isBlank
              ? 0
              : (targetVal.num ?? 0);

            const collected = collectedVal.isBlank
              ? 0
              : (collectedVal.num ?? 0);

            const pending = pendingVal.isBlank
              ? 0
              : (pendingVal.num ?? 0);

            if (!targetVal.isBlank) hasTarget = true;
            if (!collectedVal.isBlank) hasCollected = true;
            if (!pendingVal.isBlank) hasPending = true;

            totalTarget += target;
            totalCollected += collected;
            totalPending += pending;

            /*
             * Collection and pending rates are calculated directly
             * using target (Column E) when available, or combined amount.
             */
            const combinedAmount = collected + pending;
            const basis = target > 0 ? target : combinedAmount;

            const collectionRate =
              basis > 0
                ? (collected / basis) * 100
                : null;

            const pendingRate =
              basis > 0
                ? (pending / basis) * 100
                : null;

            const accountManager = normalizeOwnerKey(person) || 'Unassigned';
            const arTeamMember = normalizeOwnerKey(arPerson) || 'Unassigned';

            if (!picMap[accountManager]) {
              picMap[accountManager] = {
                name: accountManager,
                target: 0,
                hasTarget: false,
                collected: 0,
                pending: 0,
                customerCount: 0,
              };
            }

            // Group amounts by account manager.
            if (!targetVal.isBlank) {
              picMap[accountManager].target += target;
              picMap[accountManager].hasTarget = true;
            }
            picMap[accountManager].collected += collected;
            picMap[accountManager].pending += pending;
            picMap[accountManager].customerCount += 1;

            processed.push({
              id: `pay-${monthCode}-${customer}-${accountManager}-${arTeamMember}-${i}`,

              month: monthCode,
              customer: customer || 'Unknown Customer',
              person: accountManager,
              accountManager,
              ar: arTeamMember,

              target: targetVal.isBlank
                ? null
                : targetVal.num,

              collected: collectedVal.isBlank
                ? null
                : collectedVal.num,

              actual: actualVal.isBlank
                ? null
                : actualVal.num,

              pending: pendingVal.isBlank
                ? null
                : pendingVal.num,

              collectionRate,
              pendingRate,

              targetRaw: targetVal.raw,
              collectedRaw: collectedVal.raw,
              actualRaw: actualVal.raw,
              pendingRaw: pendingVal.raw,

              isTargetBlank: targetVal.isBlank,
              isCollectedBlank: collectedVal.isBlank,
              isActualBlank: actualVal.isBlank,
              isPendingBlank: pendingVal.isBlank,
            });
          }

          // Calculate overall payment rates.
          const combinedTotal = totalCollected + totalPending;
          const overallBasis = hasTarget && totalTarget > 0 ? totalTarget : combinedTotal;

          const overallCollectionRate =
            overallBasis > 0
              ? (totalCollected / overallBasis) * 100
              : null;

          const overallPendingRate =
            overallBasis > 0
              ? (totalPending / overallBasis) * 100
              : null;

          // Build account manager analysis.
          const picList = Object.values(picMap).map((pic) => {
            const combined = pic.collected + pic.pending;
            const picBasis = pic.hasTarget && pic.target > 0 ? pic.target : combined;

            const collectionPercent =
              picBasis > 0
                ? (pic.collected / picBasis) * 100
                : null;

            const pendingPercent =
              picBasis > 0
                ? (pic.pending / picBasis) * 100
                : null;

            let status = 'neutral';
            let statusLabel = 'Awaiting';

            if (collectionPercent !== null) {
              if (collectionPercent >= 90) {
                status = 'success';
                statusLabel = 'Excellent';
              } else if (collectionPercent >= 60) {
                status = 'primary';
                statusLabel = 'Good Progress';
              } else if (collectionPercent >= 30) {
                status = 'warning';
                statusLabel = 'Pending Followup';
              } else {
                status = 'danger';
                statusLabel = 'Action Needed';
              }
            }

            return {
              ...pic,
              collectionPercent,
              pendingPercent,
              status,
              statusLabel,
            };
          });

          // Rank account managers by collection rate.
          picList.sort((a, b) => {
            if (a.collectionPercent === null) return 1;
            if (b.collectionPercent === null) return -1;

            return (
              b.collectionPercent - a.collectionPercent ||
              a.name.localeCompare(b.name)
            );
          });

          const ratedPics = picList.filter(
            (pic) => pic.collectionPercent !== null
          );

          const highestPic = ratedPics[0];
          const lowestPic = ratedPics[ratedPics.length - 1];

          const rankedPicList = picList.map((pic) => ({
            ...pic,
            performanceHighlight:
              pic === highestPic
                ? 'best'
                : pic === lowestPic && lowestPic !== highestPic
                  ? 'worst'
                  : null,
          }));

          resolve({
            rows: processed,
            picList: rankedPicList,

            summary: {
              totalTarget: hasTarget
                ? totalTarget
                : null,

              totalCollected: hasCollected
                ? totalCollected
                : null,

              totalPending: hasPending
                ? totalPending
                : null,

              overallCollectionRate,
              overallPendingRate,
              totalCustomers: processed.length,
            },
          });
        } catch (error) {
          reject(error);
        }
      },

      error: (error) => reject(error),
    });
  });
}

/**
 * 3. Online Sales (one tab per month, e.g. "NOVEMBER 2026")
 * All month tabs share the same layout:
 * - Column B: date, Column C: Shopee, Column D: TikTok, Column E: total
 * - A final row with a blank (or "TOTAL") Column B holds the monthly totals
 */
const ONLINE_MONTH_NAMES = [
  ['JANUARY'],
  ['FEBRUARY'],
  ['MARCH'],
  ['APRIL'],
  ['MAY'],
  ['JUNE'],
  ['JULY'],
  ['AUGUST'],
  ['SEPTEMBER'],
  ['OKTOBER', 'OCTOBER'],
  ['NOVEMBER'],
  ['DECEMBER'],
];

// Dynamic year range starting at 2026 through next year (auto-extends into 2027, 2028, ...)
const CURRENT_YEAR_NOW = new Date().getFullYear();
const ONLINE_YEARS = Array.from(
  { length: Math.max(2, CURRENT_YEAR_NOW - 2026 + 2) },
  (_, idx) => 2026 + idx
);

// Every possible tab name in chronological order (alias names grouped together)
const ONLINE_TAB_CANDIDATES = ONLINE_YEARS.flatMap((year) =>
  ONLINE_MONTH_NAMES.map((names) => names.map((n) => `${n} ${year}`))
);

const ONLINE_TABS_CACHE_KEY = 'wmd_online_tabs_cache_v1';
const ONLINE_TABS_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

function readCachedOnlineTabs() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ONLINE_TABS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.tabs) ||
      parsed.tabs.length === 0 ||
      Date.now() - (Number(parsed.savedAt) || 0) > ONLINE_TABS_CACHE_TTL_MS
    ) {
      return null;
    }
    return parsed.tabs;
  } catch {
    return null;
  }
}

function writeCachedOnlineTabs(tabs) {
  if (typeof window === 'undefined' || !Array.isArray(tabs) || tabs.length === 0) return;
  try {
    window.localStorage.setItem(
      ONLINE_TABS_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), tabs })
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchOnlineTabCsv(tab) {
  const url =
    `https://docs.google.com/spreadsheets/d/${ONLINE_SHEET.id}` +
    `/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}&_t=${Date.now()}`;
  return fetchTextWithTimeout(url, 12000);
}

/**
 * Discovers which month tabs exist in the online sales spreadsheet.
 * Uses a 6-hour localStorage cache and probes only a compact relevant window
 * (Oct 2026 .. currentMonth + 1) instead of firing 25+ requests on every load.
 */
export async function fetchOnlineTabs(known = []) {
  // Fast path: return cached tabs immediately when available
  if (known.length === 0) {
    const cached = readCachedOnlineTabs();
    if (cached) return cached;
  }

  let groups = [];
  if (known.length > 0) {
    const lastIdx = Math.max(
      ...known.map((k) => ONLINE_TAB_CANDIDATES.findIndex((g) => g.includes(k)))
    );
    const startIndex = Math.max(0, lastIdx + 1);
    groups = ONLINE_TAB_CANDIDATES.slice(startIndex, startIndex + 2);
  } else {
    // Probe only from Oct 2026 (index 9) up to current month + 1 (max ~4-6 tabs instead of 24+)
    const now = new Date();
    const monthsSinceJan2026 = Math.max(0, (now.getFullYear() - 2026) * 12 + now.getMonth());
    const startIdx = 9; // OCT 2026
    const endIdx = Math.min(ONLINE_TAB_CANDIDATES.length, Math.max(startIdx + 3, monthsSinceJan2026 + 2));
    groups = ONLINE_TAB_CANDIDATES.slice(startIdx, endIdx);
  }

  if (groups.length === 0) return known;

  let fallbackText = null;
  try {
    fallbackText = await fetchOnlineTabCsv('__NO_SUCH_TAB__');
  } catch (err) {
    console.warn('Could not fetch fallback tab for comparison', err);
  }

  const found = await Promise.all(
    groups.map(async (names) => {
      for (const name of names) {
        try {
          const text = await fetchOnlineTabCsv(name);
          if (text && text.trim() && text !== fallbackText) return name;
        } catch {
          // ignore, try next alias
        }
      }
      return null;
    })
  );

  const merged = [...known, ...found.filter(Boolean)];
  const order = (n) => ONLINE_TAB_CANDIDATES.findIndex((g) => g.includes(n));
  const sorted = Array.from(new Set(merged)).sort((a, b) => order(a) - order(b));
  if (sorted.length > 0) {
    writeCachedOnlineTabs(sorted);
  }
  return sorted;
}

/**
 * Fetches Online Sales Data for one month tab.
 * - Shopee = column C, TikTok = column D
 * - Totals come from the TOTAL row when present, otherwise from the daily rows
 */
export async function fetchOnlineData(tab = ONLINE_SHEET.tab) {
  const csvText = await fetchOnlineTabCsv(tab);

  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: false,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        try {
          const rawRows = results.data || [];
          let shopeeTotal = null;
          let tiktokTotal = null;
          let totalSales = null;
          const dailyRecords = [];
          const dateRegex = /^\d{1,2}\/\d{1,2}\/\d{4}$/;

          for (let r = 0; r < rawRows.length; r++) {
            const row = rawRows[r];
            const colB = (row[1] || '').trim();

            if (dateRegex.test(colB)) {
              // Daily sales records (e.g. 1/11/2026)
              const shopee = parseSheetValue(row[2]);
              const tiktok = parseSheetValue(row[3]);
              const total = parseSheetValue(row[4]);

              const sNum = shopee.isBlank ? 0 : shopee.num;
              const tNum = tiktok.isBlank ? 0 : tiktok.num;
              const totNum = (!total.isBlank && total.num) ? total.num : (sNum + tNum);

              if (sNum > 0 || tNum > 0 || totNum > 0) {
                dailyRecords.push({
                  date: colB,
                  shopee: sNum,
                  tiktok: tNum,
                  total: totNum,
                });
              }
            } else if (colB === '' || colB.toUpperCase() === 'TOTAL') {
              // Totals row (column B is blank or says TOTAL)
              const cVal = parseSheetValue(row[2]); // Col C: Shopee
              const dVal = parseSheetValue(row[3]); // Col D: TikTok
              const eVal = parseSheetValue(row[4]); // Col E

              if (cVal.isBlank && dVal.isBlank && eVal.isBlank) continue;

              if (!cVal.isBlank) shopeeTotal = cVal.num;
              if (!dVal.isBlank) tiktokTotal = dVal.num;

              if (shopeeTotal !== null || tiktokTotal !== null) {
                totalSales = (shopeeTotal || 0) + (tiktokTotal || 0);
              } else if (!eVal.isBlank) {
                totalSales = eVal.num;
              }
            }
          }

          // If TOTAL row wasn't found, calculate from daily
          if (shopeeTotal === null && tiktokTotal === null && dailyRecords.length > 0) {
            shopeeTotal = dailyRecords.reduce((acc, d) => acc + d.shopee, 0);
            tiktokTotal = dailyRecords.reduce((acc, d) => acc + d.tiktok, 0);
            totalSales = shopeeTotal + tiktokTotal;
          }

          const safeTotal = totalSales || ((shopeeTotal || 0) + (tiktokTotal || 0));
          const shopeePercent = safeTotal > 0 ? ((shopeeTotal || 0) / safeTotal) * 100 : 0;
          const tiktokPercent = safeTotal > 0 ? ((tiktokTotal || 0) / safeTotal) * 100 : 0;

          const activeDaysCount = dailyRecords.length;
          const dailyAverage = activeDaysCount > 0 ? safeTotal / activeDaysCount : 0;

          let peakDay = null;
          if (dailyRecords.length > 0) {
            peakDay = [...dailyRecords].sort((a, b) => b.total - a.total)[0];
          }

          resolve({
            tab,
            shopeeTotal: shopeeTotal !== null ? shopeeTotal : 0,
            tiktokTotal: tiktokTotal !== null ? tiktokTotal : 0,
            totalSales: safeTotal,
            shopeePercent,
            tiktokPercent,
            dailyRecords,
            activeDaysCount,
            dailyAverage,
            peakDay,
          });
        } catch (error) {
          reject(error);
        }
      },
      error: (err) => reject(err),
    });
  });
}

/**
 * Customer name normalization & alias map to reconcile Sales sheet store names
 * against the Listing Google Sheet's "OUTLETS (AM & SE)" tab.
 */
const CUSTOMER_OUTLET_ALIASES = {
  CAREYS: "CAREY'S",
  CB: 'CB WHOLESALES',
  CMART: 'C MART',
  'CS BROTHER': 'CS BROTHERS',
  'FAMILY STORE N9': 'FAMILY STORE',
  'GT PENANG WINNIE': 'GT PENANG',
  HM: 'HOCK MEI',
  'LS MART': 'LSMART',
  NSK: 'NSK TRADE',
  'PAK TORI': 'PAKTORI',
  SC: 'SOON CHEONG MARINE',
  SEGI: 'SEGI FRESH',
  AUMORI: 'AOMORI',
  BORONGDIN: 'BORONG DIN',
  VG: 'VILLAGE GROCER',
  'HERO MARKET': 'HERO',
  '7-ELEVEN': '7 ELEVEN',
  'TMG - UPCOMING': 'TMG',
  ECONSAV: 'ECONSAVE',
  ZEMAR: 'ZEMART',
};

const SE_BRANCH_CUSTOMER_PREFIXES = [
  'BILLION ',
  'BIG 10 ',
  'BSK ',
  'CLC ',
  'CS BROTHER ',
  'CS BROTHERS ',
  'CS GROCER ',
  'HOCK MEI ',
  'NSK ',
  'NSK GROCER ',
  'NSK TRADE ',
  'STAR GROCER ',
  'SC WHOLESALER ',
  'SOON CHEONG ',
  'ECONSAVE ',
];

function normalizeCustomerLookupKey(str) {
  return String(str || '')
    .replace(/[\u2018\u2019]/g, "'")
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function compactCustomerLookupKey(str) {
  return normalizeCustomerLookupKey(str).replace(/[^A-Z0-9]/g, '');
}

/**
 * Fetches the "OUTLETS (AM & SE)" tab from the Listing Google Sheet and
 * aggregates outlet counts per customer (and per AM / SE).
 * Columns:
 * A (0) = CUSTOMERS (forward-filled when blank)
 * B (1) = OUTLETS
 * C (2) = AM
 * D (3) = SE
 */
export async function fetchCustomerOutletsData() {
  const timestamp = Date.now();
  const encodedTab = encodeURIComponent(OUTLETS_SHEET.tab);
  const candidateUrls = [
    `https://docs.google.com/spreadsheets/d/${OUTLETS_SHEET.id}/export?format=csv&gid=${OUTLETS_SHEET.gid}&_t=${timestamp}`,
    `https://docs.google.com/spreadsheets/d/${OUTLETS_SHEET.id}/gviz/tq?tqx=out:csv&gid=${OUTLETS_SHEET.gid}&_t=${timestamp}`,
    `https://docs.google.com/spreadsheets/d/${OUTLETS_SHEET.id}/gviz/tq?tqx=out:csv&sheet=${encodedTab}&_t=${timestamp}`,
  ];

  let csvText = '';
  let lastError = null;
  for (const url of candidateUrls) {
    try {
      const text = await fetchTextWithTimeout(url);
      if (text && text.trim()) {
        csvText = text;
        break;
      }
    } catch (err) {
      lastError = err;
      console.warn('OUTLETS (AM & SE) fetch attempt failed:', err);
    }
  }

  if (!csvText) {
    throw lastError || new Error('Failed to fetch OUTLETS (AM & SE) sheet');
  }

  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: false,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        try {
          const rawRows = results.data || [];
          const byCustomer = {};
          const byCompactKey = {};
          const outletCompactSet = new Set();

          let curCustomer = '';
          for (let i = 0; i < rawRows.length; i++) {
            const row = rawRows[i] || [];
            const rawCust = String(row[0] ?? '').trim();
            const rawOutlet = String(row[1] ?? '').trim();
            const rawAm = normalizeCustomerLookupKey(row[2]);
            const rawSe = normalizeCustomerLookupKey(row[3]);

            if (
              i === 0 &&
              (normalizeCustomerLookupKey(rawCust) === 'CUSTOMERS' ||
                normalizeCustomerLookupKey(rawCust) === 'CUSTOMER' ||
                normalizeCustomerLookupKey(rawOutlet) === 'OUTLETS')
            ) {
              continue;
            }

            if (rawCust) curCustomer = rawCust;
            if (!curCustomer) continue;
            if (!rawCust && !rawOutlet && !rawAm && !rawSe) continue;

            const custKey = normalizeCustomerLookupKey(curCustomer);
            if (!byCustomer[custKey]) {
              byCustomer[custKey] = {
                name: curCustomer,
                outletCount: 0,
                byAm: {},
                bySe: {},
              };
              const compactKey = compactCustomerLookupKey(custKey);
              if (compactKey) byCompactKey[compactKey] = custKey;
            }

            byCustomer[custKey].outletCount += 1;
            if (rawAm) {
              byCustomer[custKey].byAm[rawAm] = (byCustomer[custKey].byAm[rawAm] || 0) + 1;
            }
            if (rawSe) {
              byCustomer[custKey].bySe[rawSe] = (byCustomer[custKey].bySe[rawSe] || 0) + 1;
            }
            if (rawOutlet) {
              const compOutlet = compactCustomerLookupKey(rawOutlet);
              if (compOutlet) outletCompactSet.add(compOutlet);
            }
          }

          resolve({
            byCustomer,
            byCompactKey,
            outletCompactList: Array.from(outletCompactSet),
          });
        } catch (error) {
          reject(error);
        }
      },
      error: (err) => reject(err),
    });
  });
}

/**
 * Resolves the outlet count for a Sales table row using data from "OUTLETS (AM & SE)".
 * - In AM mode: returns the customer's total outlet count.
 * - In SE mode: returns the SE's outlet count for that customer when assigned,
 *   falling back to the customer's total count, or 1 if the row represents a single outlet.
 * Returns null when the customer is not listed in "OUTLETS (AM & SE)".
 */
export function resolveCustomerOutletCount(
  storeName,
  outletsData,
  { teamMode = 'am', person = '' } = {}
) {
  if (!storeName || !outletsData || !outletsData.byCustomer) return null;

  const normStore = normalizeCustomerLookupKey(storeName);
  if (!normStore) return null;

  // Distinct 1-outlet sub-account (the 3 rows under FAMILY STORE in OUTLETS are N9 branches)
  if (normStore === 'FAMILY STORE MELAKA') return 1;

  const aliased = CUSTOMER_OUTLET_ALIASES[normStore] || normStore;
  let entry = outletsData.byCustomer[aliased];

  if (!entry && outletsData.byCompactKey) {
    const compact = compactCustomerLookupKey(aliased);
    const matchedKey = compact ? outletsData.byCompactKey[compact] : null;
    if (matchedKey) entry = outletsData.byCustomer[matchedKey];
  }

  if (entry) {
    if (teamMode === 'se') {
      const seKey = normalizeCustomerLookupKey(person);
      if (seKey && entry.bySe && entry.bySe[seKey] > 0) {
        return entry.bySe[seKey];
      }
    }
    return entry.outletCount > 0 ? entry.outletCount : null;
  }

  // In SE mode, many rows represent individual outlets (e.g. "10004 SEMENYIH (SM)", "BSK JERANTUT")
  if (teamMode === 'se') {
    if (/^\d{5,6}\b/.test(normStore)) return 1;
    if (SE_BRANCH_CUSTOMER_PREFIXES.some((prefix) => normStore.startsWith(prefix))) {
      return 1;
    }
    const compStore = compactCustomerLookupKey(normStore);
    const compWithoutParens = compactCustomerLookupKey(normStore.replace(/\([^)]*\)/g, ''));
    const outletList = Array.isArray(outletsData.outletCompactList)
      ? outletsData.outletCompactList
      : [];
    if (
      (compStore && outletList.includes(compStore)) ||
      (compWithoutParens &&
        compWithoutParens.length >= 4 &&
        outletList.some((o) => o === compWithoutParens || o.includes(compWithoutParens)))
    ) {
      return 1;
    }
  }

  return null;
}

/**
 * Validates that a fetched CSV belongs to the Collection Targeting "SUMMARY DECEMBER"
 * tab (gid=1641977075) containing customer outlet counts in Column B.
 */
function isValidArOutletsCsv(csvText) {
  if (!csvText || !String(csvText).trim()) return false;
  const preview = Papa.parse(csvText, {
    header: false,
    preview: 10,
    skipEmptyLines: 'greedy',
  });
  const rows = preview.data || [];
  return rows.some((row) => {
    const cells = (row || []).map((c) => String(c || '').trim().toUpperCase());
    const hasCustomer = cells.some((c) => c === 'CUSTOMER' || c.includes('CUSTOMER'));
    const hasCustNoOrAr = cells.some(
      (c) => c === 'CUST NO' || c.includes('CUST NO') || c === 'AR'
    );
    return hasCustomer && hasCustNoOrAr;
  });
}

/**
 * Fetches AR customer outlet counts from Collection Targeting spreadsheet
 * (gid=1641977075, "SUMMARY DECEMBER", Column B = outlet count per customer).
 */
export async function fetchArOutletsData() {
  const timestamp = Date.now();
  const encodedTab = encodeURIComponent(AR_OUTLETS_SHEET.tab);
  const candidateUrls = [
    `https://docs.google.com/spreadsheets/d/${AR_OUTLETS_SHEET.id}/export?format=csv&gid=${AR_OUTLETS_SHEET.gid}&_t=${timestamp}`,
    `https://docs.google.com/spreadsheets/d/${AR_OUTLETS_SHEET.id}/gviz/tq?tqx=out:csv&gid=${AR_OUTLETS_SHEET.gid}&_t=${timestamp}`,
    `https://docs.google.com/spreadsheets/d/${AR_OUTLETS_SHEET.id}/gviz/tq?tqx=out:csv&sheet=${encodedTab}&_t=${timestamp}`,
  ];

  let csvText = '';
  let lastError = null;
  for (const url of candidateUrls) {
    try {
      const text = await fetchTextWithTimeout(url);
      if (!isValidArOutletsCsv(text)) {
        throw new Error(`Unexpected sheet structure for AR outlets (${AR_OUTLETS_SHEET.gid})`);
      }
      csvText = text;
      break;
    } catch (err) {
      lastError = err;
      console.warn('AR outlets sheet fetch attempt failed:', err);
    }
  }

  if (!csvText) {
    throw lastError || new Error('Failed to fetch AR outlets sheet');
  }

  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: false,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        try {
          const rawRows = results.data || [];
          const byAr = {};
          const byCustomer = {};
          const byCompactKey = {};

          // Default column layout in SUMMARY DECEMBER: B=1 (CUST NO), C=2 (CUSTOMER), E=4 (AR)
          let countIdx = 1;
          let customerIdx = 2;
          let arIdx = 4;

          for (let i = 0; i < rawRows.length; i++) {
            const row = rawRows[i] || [];
            const upperCells = row.map((c) => String(c ?? '').trim().toUpperCase());

            // Detect header rows (IKA / LKA / SKA / GT) and dynamically lock indices if needed
            const foundCustomerIdx = upperCells.indexOf('CUSTOMER');
            if (foundCustomerIdx !== -1) {
              customerIdx = foundCustomerIdx;
              if (foundCustomerIdx > 0) countIdx = foundCustomerIdx - 1;
              const foundArIdx = upperCells.indexOf('AR');
              if (foundArIdx !== -1) {
                arIdx = foundArIdx;
              } else {
                arIdx = customerIdx + 2;
              }
              continue;
            }

            const countVal = parseSheetValue(row[countIdx]);
            const rawCustomer = String(row[customerIdx] ?? '').trim();
            const rawAr = String(row[arIdx] ?? '').trim();

            if (countVal.isBlank || countVal.num === null || countVal.num <= 0) continue;
            if (!rawCustomer || !rawAr) continue;

            const customerUpper = rawCustomer.toUpperCase();
            const arUpper = rawAr.toUpperCase();
            if (customerUpper === 'CUSTOMER' || arUpper === 'AR') continue;

            const arKey = normalizeOwnerKey(rawAr);
            const custKey = normalizeCustomerLookupKey(rawCustomer);
            const compactKey = compactCustomerLookupKey(rawCustomer);

            if (arKey) {
              byAr[arKey] = (byAr[arKey] || 0) + countVal.num;
            }
            if (custKey) {
              byCustomer[custKey] = countVal.num;
            }
            if (compactKey) {
              byCompactKey[compactKey] = countVal.num;
            }
          }

          resolve({
            byAr,
            byCustomer,
            byCompactKey,
          });
        } catch (error) {
          reject(error);
        }
      },
      error: (err) => reject(err),
    });
  });
}

/**
 * Resolves the outlet count for an AR customer row using Collection Targeting
 * (gid=1641977075, Column B). Returns null if the customer is not listed.
 */
export function resolveArCustomerOutletCount(customerName, arOutletsData) {
  if (!customerName || !arOutletsData || !arOutletsData.byCustomer) return null;

  const normCust = normalizeCustomerLookupKey(customerName);
  if (!normCust) return null;

  if (arOutletsData.byCustomer[normCust] != null) {
    return arOutletsData.byCustomer[normCust];
  }

  if (arOutletsData.byCompactKey) {
    const compact = compactCustomerLookupKey(normCust);
    if (compact && arOutletsData.byCompactKey[compact] != null) {
      return arOutletsData.byCompactKey[compact];
    }
  }

  return null;
}

/**
 * Backward compatibility alias for existing code
 */
export async function fetchSheetData() {
  return fetchSalesData();
}
