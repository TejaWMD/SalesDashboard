// src/utils/fetchCreditNote.js
import Papa from 'papaparse';
import { parseSheetValue, MONTH_ORDER } from './fetchSheet';

/**
 * Credit Note Google Sheet (CN REPORT.xlsx) configuration
 */
export const CN_SHEET = {
  id: '1pwAgjyypihwOqW0bQoqlPf74kHQAp9x5',
  storeMappingTab: 'Store Names (T)',
};

/**
 * Configured monthly CN tabs.
 * Add new months here as they are created in CN REPORT.xlsx (e.g. JAN27, FEB27).
 */
export const CN_MONTHS = [
  { code: 'SEP', label: "SEP '26", tab: 'SEPT26', aliases: ["SEPT'26", 'SEP26', "SEP'26"] },
  { code: 'OCT', label: "OCT '26", tab: 'OCT26', aliases: ["OCT'26"] },
  { code: 'NOV', label: "NOV '26", tab: 'NOV26', aliases: ["NOV'26"] },
  { code: 'DEC', label: "DEC '26", tab: 'DEC26', aliases: ["DEC'26"] },
];

function normalizeKey(str) {
  return String(str || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

/**
 * Explicit alias overrides to align small naming differences between
 * CN REPORT.xlsx ("Store Names (T)") and COLLECTION TARGETING tabs.
 */
const CUSTOMER_MATCH_ALIASES = {
  'CB FROZEN': 'CB',
  'KENWINGSTON GROCER': 'KENWINGSTON',
  'KENWINGSTON GROCER SDN BHD': 'KENWINGSTON',
  'SB PROVISION': 'SB PROVISIONS STORE',
  'SHAIK DAWOOD': 'SHAIK DAWOOD FEROZ',
  'SHAIK DAWOOD FEROZ (SAP)': 'SHAIK DAWOOD FEROZ',
  'FARIDABI NOTHERN': 'FARIDABI NOTHERN STORE',
  'BINTANG FRESH': 'BINTANG FRESH KULIM',
  'BINTANG FRESH (KULIM)': 'BINTANG FRESH KULIM',
  'TT FRESH MART': 'TT FRESH MART PREMIUM',
};

/**
 * Produces a deterministic canonical key for matching customer names across
 * Collection Targeting and CN Report without changing how names are displayed.
 */
export function normalizeCustomerMatchKey(name) {
  let key = normalizeKey(name);
  if (!key) return '';

  // Remove trailing/embedded "(WMD)" tags and legal suffixes like "SDN. BHD."
  key = key
    .replace(/\(\s*WMD\s*\)/g, '')
    .replace(/\bSDN\.?\s*BHD\.?\b/g, '')
    .replace(/\bK\.C\.\s*HUAT\b/g, 'K.C.HUAT')
    .replace(/\s+/g, ' ')
    .trim();

  if (CUSTOMER_MATCH_ALIASES[key]) {
    key = CUSTOMER_MATCH_ALIASES[key];
  }

  return key;
}

function normalizeReason(rawReason) {
  const clean = normalizeKey(rawReason);
  if (!clean || clean === '0') return 'UNSPECIFIED';
  if (clean === 'TRANSPOTATION') return 'TRANSPORTATION';
  if (clean === 'OVER CHARGE') return 'OVERCHARGED';
  return clean;
}

/**
 * Formats messy date strings (01.09.2026, 01.09.26, 15/09/2026, 2026-09-01)
 * into a clean DD/MM/YYYY display string plus a sortable numeric timestamp.
 */
export function parseCnDate(raw) {
  const str = String(raw || '').trim();
  if (!str) return { display: '-', sortValue: 0 };

  // DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY (with 2- or 4-digit year)
  const dmy = str.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmy) {
    const day = parseInt(dmy[1], 10);
    const month = parseInt(dmy[2], 10);
    let year = parseInt(dmy[3], 10);
    if (year < 100) year += 2000;
    const dd = String(day).padStart(2, '0');
    const mm = String(month).padStart(2, '0');
    const dt = new Date(year, month - 1, day);
    return {
      display: `${dd}/${mm}/${year}`,
      sortValue: isNaN(dt.getTime()) ? 0 : dt.getTime(),
    };
  }

  // YYYY-MM-DD
  const ymd = str.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (ymd) {
    const year = parseInt(ymd[1], 10);
    const month = parseInt(ymd[2], 10);
    const day = parseInt(ymd[3], 10);
    const dd = String(day).padStart(2, '0');
    const mm = String(month).padStart(2, '0');
    const dt = new Date(year, month - 1, day);
    return {
      display: `${dd}/${mm}/${year}`,
      sortValue: isNaN(dt.getTime()) ? 0 : dt.getTime(),
    };
  }

  const parsed = Date.parse(str);
  return {
    display: str,
    sortValue: isNaN(parsed) ? 0 : parsed,
  };
}

/**
 * Cleans scientific-notation or trailing ".0" numbers from GRN Note / No cells.
 */
function cleanCodeField(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return '-';
  if (/^\d+\.0+$/.test(str)) return str.replace(/\.0+$/, '');
  return str;
}

async function fetchTabCsvByName(tabName) {
  const timestamp = Date.now();
  const encodedTab = encodeURIComponent(tabName);
  const url = `https://docs.google.com/spreadsheets/d/${CN_SHEET.id}/gviz/tq?tqx=out:csv&sheet=${encodedTab}&_t=${timestamp}`;
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for tab "${tabName}"`);
  }
  return response.text();
}

function parseCsvRows(csvText) {
  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: false,
      skipEmptyLines: false,
      complete: (results) => resolve(results.data || []),
      error: (err) => reject(err),
    });
  });
}

/**
 * Fetches the "Store Names (T)" tab and builds a normalized
 * branch (sub-outlet) -> main outlet lookup map.
 */
export async function fetchStoreNameMapping() {
  const map = new Map();
  try {
    const csvText = await fetchTabCsvByName(CN_SHEET.storeMappingTab);
    const rawRows = await parseCsvRows(csvText);

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i] || [];
      const outlet = String(row[0] || '').trim();
      const branch = String(row[1] || '').trim();
      if (!outlet || !branch) continue;

      // Skip header row (supports both legacy "OUTLET | BRANCH" and updated "CUSTOMER | OUTLET")
      const col0Upper = outlet.toUpperCase();
      const col1Upper = branch.toUpperCase();
      if (
        i === 0 &&
        ((col0Upper === 'OUTLET' && col1Upper === 'BRANCH') ||
          (col0Upper === 'CUSTOMER' && (col1Upper === 'OUTLET' || col1Upper === 'BRANCH')))
      ) {
        continue;
      }

      const key = normalizeKey(branch);
      if (key && !map.has(key)) {
        map.set(key, outlet);
      }
    }
  } catch (err) {
    console.warn('Failed to fetch Store Names (T) mapping tab:', err);
  }
  return map;
}

/**
 * Finds the header row index in a CN monthly tab CSV.
 * Returns -1 if the CSV does not look like a valid CN monthly tab
 * (protects against Google's silent fallback to the first tab).
 */
function findCnHeaderRowIndex(rawRows) {
  const scanLimit = Math.min(rawRows.length, 15);
  for (let i = 0; i < scanLimit; i++) {
    const row = rawRows[i] || [];
    const upperCells = row.map((c) => normalizeKey(c));
    const hasCnNo = upperCells.some((c) => c === 'CN NO' || c === 'CN NO.');
    const hasOutletOrCustomer =
      upperCells.includes('OUTLET') || upperCells.includes('CUSTOMER');
    const hasTotal = upperCells.includes('TOTAL');
    if (hasCnNo && hasOutletOrCustomer && hasTotal) {
      return i;
    }
  }
  return -1;
}

/**
 * Resolves column indices from the header row with positional fallbacks
 * matching the standard SEPT26..DEC26 layout (Columns B..O).
 */
function resolveCnColumns(headerRow = []) {
  const upper = headerRow.map((c) => normalizeKey(c));
  const findCol = (candidates, fallback) => {
    for (const cand of candidates) {
      const idx = upper.indexOf(cand);
      if (idx !== -1) return idx;
    }
    return fallback;
  };

  return {
    no: findCol(['NO', 'NO.'], 1),
    date: findCol(['DATE'], 2),
    cnNo: findCol(['CN NO', 'CN NO.'], 3),
    company: findCol(['COMPANY'], 4),
    grnNote: findCol(['GRN NOTE', 'GRN'], 5),
    customer: findCol(['OUTLET', 'CUSTOMER'], 6),
    reason: findCol(['REASON'], 7),
    otherIssue: findCol(['OTHER ISSUE'], 8),
    total: findCol(['TOTAL'], 9),
    batchNo: findCol(['BATCH NO'], 10),
    smDetails: findCol(['SM DETAILS', 'SM-DETAILS', 'LS'], 11),
    status: findCol(['STATUS'], 12),
    approvedDate: findCol(['APPROVED DATE'], 13),
    issueBy: findCol(['ISSUE BY', 'ISSUED BY'], 14),
  };
}

/**
 * Fetches and parses one monthly CN tab (e.g. SEPT26, OCT26, NOV26, DEC26).
 */
export async function fetchCnMonthTab(monthConfig, storeMap = new Map()) {
  const candidateTabs = [monthConfig.tab, ...(monthConfig.aliases || [])];
  let rawRows = null;
  let headerIdx = -1;
  let resolvedTab = monthConfig.tab;
  let lastError = null;

  for (const tabName of candidateTabs) {
    try {
      const csvText = await fetchTabCsvByName(tabName);
      const parsed = await parseCsvRows(csvText);
      const idx = findCnHeaderRowIndex(parsed);
      if (idx !== -1) {
        rawRows = parsed;
        headerIdx = idx;
        resolvedTab = tabName;
        break;
      }
      lastError = new Error(`Tab "${tabName}" did not match CN report columns`);
    } catch (err) {
      lastError = err;
    }
  }

  if (!rawRows || headerIdx === -1) {
    throw lastError || new Error(`Could not load CN tab for ${monthConfig.label}`);
  }

  const cols = resolveCnColumns(rawRows[headerIdx]);
  const records = [];

  for (let i = headerIdx + 1; i < rawRows.length; i++) {
    const row = rawRows[i] || [];
    const rawCustomer = String(row[cols.customer] || '').trim();
    const rawReason = String(row[cols.reason] || '').trim();
    const rawCnNo = String(row[cols.cnNo] || '').trim();
    const rawDate = String(row[cols.date] || '').trim();
    const rawNo = String(row[cols.no] || '').trim();

    const custUpper = normalizeKey(rawCustomer);
    const reasonUpper = normalizeKey(rawReason);

    // Stop cleanly at the bottom TOTAL / SUMMARY block so totals are never double-counted
    if (
      custUpper === 'TOTAL' ||
      reasonUpper === 'SUMMARY' ||
      reasonUpper === 'TOTAL CN' ||
      reasonUpper.includes('PDG FOR APPROVAL')
    ) {
      break;
    }

    // Skip blank separator rows
    if (!rawNo && !rawDate && !rawCnNo && !rawCustomer) {
      continue;
    }

    const totalParsed = parseSheetValue(row[cols.total]);
    const total = totalParsed.isBlank ? 0 : (totalParsed.num ?? 0);

    const customer = rawCustomer || 'Unknown Customer';
    const mappedOutlet = storeMap.get(normalizeKey(customer));
    const mainOutlet = mappedOutlet || customer;

    const dateInfo = parseCnDate(rawDate);
    const approvedDateInfo = parseCnDate(row[cols.approvedDate]);

    const company = normalizeKey(row[cols.company]);
    const smDetails = String(row[cols.smDetails] || '').trim().toUpperCase() || '-';
    // Keep STATUS exactly as entered in the sheet (e.g. USHA, MUUGA, NANTHINI, PRIYA, KIRTHI, PENDING)
    const status = String(row[cols.status] || '').trim().toUpperCase() || '-';
    const issueBy = String(row[cols.issueBy] || '').trim().toUpperCase() || '-';
    const otherIssue = String(row[cols.otherIssue] || '').trim();

    records.push({
      id: `cn-${monthConfig.code}-${i + 1}-${rawCnNo || rawNo}`,
      rowNumber: i + 1,
      month: monthConfig.code,
      monthLabel: monthConfig.label,
      tab: resolvedTab,
      no: cleanCodeField(rawNo),
      date: dateInfo.display,
      dateSortValue: dateInfo.sortValue,
      cnNo: cleanCodeField(rawCnNo),
      company: company || '-',
      grnNote: cleanCodeField(row[cols.grnNote]),
      customer,
      mainOutlet,
      isMappedOutlet: Boolean(mappedOutlet),
      reason: normalizeReason(rawReason),
      otherIssue,
      total,
      smDetails,
      status,
      approvedDate: approvedDateInfo.display,
      approvedDateSortValue: approvedDateInfo.sortValue,
      issueBy,
    });
  }

  return records;
}

let cachedCnStoreMap = null;

/**
 * Fetches Store Names (T) and configured CN monthly tabs concurrently.
 * Optimization: when `existingByMonth` is provided and `forceAll = false`,
 * closed past months already in memory are reused without re-downloading CSVs.
 */
export async function fetchAllCreditNoteData(
  monthsConfig = CN_MONTHS,
  { existingByMonth = null, forceAll = true } = {}
) {
  const latestCode = monthsConfig[monthsConfig.length - 1]?.code || '';
  const currentCode = MONTH_ORDER[new Date().getMonth()] || '';

  const byMonth = {};
  const toFetch = [];
  monthsConfig.forEach((cfg) => {
    const isLive = cfg.code === currentCode || cfg.code === latestCode;
    const cached = !forceAll && !isLive && existingByMonth?.[cfg.code];
    if (Array.isArray(cached) && cached.length > 0) {
      byMonth[cfg.code] = cached;
    } else {
      toFetch.push(cfg);
    }
  });

  const storeMapPromise =
    !forceAll && cachedCnStoreMap && cachedCnStoreMap.size > 0
      ? Promise.resolve(cachedCnStoreMap)
      : fetchStoreNameMapping().then((m) => {
          if (m && m.size > 0) cachedCnStoreMap = m;
          return m;
        });

  const [storeMap, results] = await Promise.all([
    storeMapPromise,
    Promise.allSettled(
      toFetch.map(async (monthCfg) => ({
        monthCfg,
        rows: await fetchCnMonthTab(monthCfg),
      }))
    ),
  ]);

  results.forEach((res) => {
    if (res.status === 'fulfilled' && res.value) {
      const { monthCfg, rows } = res.value;
      const mappedRows =
        storeMap.size > 0
          ? rows.map((row) => {
              const mappedOutlet = storeMap.get(normalizeKey(row.customer));
              return mappedOutlet
                ? { ...row, mainOutlet: mappedOutlet, isMappedOutlet: true }
                : row;
            })
          : rows;
      byMonth[monthCfg.code] = mappedRows;
    } else if (res.status === 'rejected') {
      console.warn('Failed to load CN month tab:', res.reason);
    }
  });

  const availableMonths = Object.keys(byMonth).sort((a, b) => {
    const ia = MONTH_ORDER.indexOf(a);
    const ib = MONTH_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    return a.localeCompare(b);
  });
  const allRows = availableMonths.flatMap((m) => byMonth[m] || []);

  return {
    rows: allRows,
    byMonth,
    availableMonths,
    storeMappingCount: storeMap.size,
  };
}

/**
 * Picks default CN month: current calendar month if available, else latest CN month.
 */
export function getDefaultCnMonth(availableMonths = [], date = new Date()) {
  if (!Array.isArray(availableMonths) || availableMonths.length === 0) {
    return 'DEC';
  }
  const currentCode = MONTH_ORDER[date.getMonth()] || 'DEC';
  if (availableMonths.includes(currentCode)) {
    return currentCode;
  }
  return availableMonths[availableMonths.length - 1];
}
