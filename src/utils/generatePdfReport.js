// src/utils/generatePdfReport.js
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import wmdLogoUrl from '../assets/wmd-logo.jpg';
import { formatCurrency, normalizeMonth } from './fetchSheet';
import {
  ACCOUNT_MANAGER_NAMES,
  AR_TEAM_NAMES,
  SE_TEAM_NAMES,
  AWI_NAME,
  normalizePersonName,
} from './userAccess';

export const REPORT_ACCOUNT_MANAGERS = ACCOUNT_MANAGER_NAMES;
export const REPORT_AR_MEMBERS = AR_TEAM_NAMES;
export const REPORT_SE_MEMBERS = SE_TEAM_NAMES;

const AR_KPI_TARGET_PERCENT = 95; // 95% collection = 100% AR KPI (capped at 100%)

const MEMBER_THEMES = {
  // Account Managers (preserve existing Linda/Kavita/Shakti accents + add Muugaa, Jay, Awi)
  LINDA: {
    displayName: 'Linda',
    accent: [217, 119, 6],
    softBg: [254, 243, 199],
    border: [252, 211, 77],
  },
  KAVITA: {
    displayName: 'Kavita',
    accent: [2, 132, 199],
    softBg: [224, 242, 254],
    border: [125, 211, 252],
  },
  SHAKTI: {
    displayName: 'Shakti',
    accent: [5, 150, 105],
    softBg: [209, 250, 229],
    border: [110, 231, 183],
  },
  MUUGAA: {
    displayName: 'Muugaa',
    accent: [234, 88, 12],
    softBg: [255, 237, 213],
    border: [253, 186, 116],
  },
  JAY: {
    displayName: 'Jay',
    accent: [124, 67, 24],
    softBg: [243, 227, 211],
    border: [207, 163, 126],
  },
  AWI: {
    displayName: 'Awi',
    accent: [30, 41, 59],
    softBg: [241, 245, 249],
    border: [148, 163, 184],
  },

  // AR Team
  USHA: {
    displayName: 'Usha',
    accent: [71, 85, 105],
    softBg: [226, 232, 240],
    border: [148, 163, 184],
  },
  KIRTHI: {
    displayName: 'Kirthi',
    accent: [202, 138, 4],
    softBg: [254, 249, 195],
    border: [253, 224, 71],
  },
  NANTHINI: {
    displayName: 'Nanthini',
    accent: [224, 122, 95],
    softBg: [255, 228, 214],
    border: [249, 185, 158],
  },

  // SE Team
  MALIK: {
    displayName: 'Malik',
    accent: [5, 150, 105],
    softBg: [209, 250, 229],
    border: [110, 231, 183],
  },
  WAN: {
    displayName: 'Wan',
    accent: [79, 70, 229],
    softBg: [224, 231, 255],
    border: [165, 180, 252],
  },
  WINNIE: {
    displayName: 'Winnie',
    accent: [219, 39, 119],
    softBg: [252, 231, 243],
    border: [249, 168, 212],
  },
  LYNA: {
    displayName: 'Lyna',
    accent: [162, 28, 175],
    softBg: [250, 232, 255],
    border: [232, 121, 249],
  },
  ERIE: {
    displayName: 'Erie',
    accent: [2, 132, 199],
    softBg: [224, 242, 254],
    border: [125, 211, 252],
  },
  KHAIRUL: {
    displayName: 'Khairul',
    accent: [217, 119, 6],
    softBg: [254, 243, 199],
    border: [252, 211, 77],
  },
  HAMKA: {
    displayName: 'Hamka',
    accent: [13, 148, 136],
    softBg: [204, 251, 241],
    border: [94, 234, 212],
  },
};

function getMemberTheme(key) {
  const upper = normalizePersonName(key);
  if (MEMBER_THEMES[upper]) return MEMBER_THEMES[upper];
  const displayName = upper
    ? upper.charAt(0) + upper.slice(1).toLowerCase()
    : 'Member';
  return {
    displayName,
    accent: [11, 45, 97],
    softBg: [241, 245, 255],
    border: [199, 210, 254],
  };
}

// Palette
const NAVY = [11, 45, 97];
const GOLD = [251, 229, 70];
const GREEN = [22, 101, 52];
const AMBER = [180, 83, 9];
const RED = [185, 28, 28];
const PURPLE = [109, 40, 217];
const TEXT_DARK = [15, 23, 42];
const TEXT_MUTED = [100, 116, 139];
const CARD_BG = [248, 250, 252];
const BORDER = [226, 232, 240];

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_X = 13;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 184mm

function renderTable(doc, options) {
  if (typeof autoTable !== 'function') {
    throw new Error('PDF table generator could not be initialized');
  }
  autoTable(doc, options);
}

function loadImageData(url) {
  return new Promise((resolve) => {
    if (!url || typeof Image === 'undefined') return resolve(null);
    try {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 200;
          canvas.height = img.naturalHeight || 200;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.9),
            aspectRatio: canvas.width / canvas.height,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

function fitTextToWidth(doc, text, maxWidth) {
  const str = String(text || '').trim();
  if (!str || maxWidth <= 0) return '';
  if (doc.getTextWidth(str) <= maxWidth) return str;
  const ellipsis = '…';
  const ellW = doc.getTextWidth(ellipsis);
  let end = str.length;
  while (end > 0 && doc.getTextWidth(str.slice(0, end)) + ellW > maxWidth) {
    end -= 1;
  }
  return end > 0 ? `${str.slice(0, end)}${ellipsis}` : '';
}

function getKpiStatus(avgKpi, hasData = true) {
  if (!hasData || avgKpi === null || isNaN(avgKpi)) {
    return { label: 'No Data', color: [100, 116, 139], bg: [241, 245, 249] };
  }
  if (avgKpi >= 90) return { label: 'Excellent', color: [22, 101, 52], bg: [220, 252, 231] };
  if (avgKpi >= 70) return { label: 'On Track', color: [3, 105, 161], bg: [224, 242, 254] };
  if (avgKpi >= 40) return { label: 'In Progress', color: [180, 83, 9], bg: [254, 243, 199] };
  return { label: 'Needs Push', color: [153, 27, 27], bg: [254, 226, 226] };
}

const MONTH_INDEX_MAP = {
  JAN: 0,
  FEB: 1,
  MAR: 2,
  APR: 3,
  MAY: 4,
  JUN: 5,
  JUL: 6,
  AUG: 7,
  SEP: 8,
  OCT: 9,
  NOV: 10,
  DEC: 11,
};

function getPaceStatus(pacePct) {
  if (pacePct === null || isNaN(pacePct)) {
    return { label: 'Pending', color: [100, 116, 139], bg: [241, 245, 249] };
  }
  if (pacePct >= 105) {
    return { label: 'Ahead', color: [22, 101, 52], bg: [220, 252, 231] };
  }
  if (pacePct >= 95) {
    return { label: 'On Pace', color: [5, 150, 105], bg: [209, 250, 229] };
  }
  if (pacePct >= 75) {
    return { label: 'Lagging', color: [180, 83, 9], bg: [254, 243, 199] };
  }
  return { label: 'Behind', color: [153, 27, 27], bg: [254, 226, 226] };
}

function getPaceColor(paceVal) {
  if (paceVal === null || isNaN(paceVal)) return TEXT_MUTED;
  if (paceVal >= 95) return GREEN;
  if (paceVal >= 75) return AMBER;
  return RED;
}

/**
 * Computes how much of the selected report month has elapsed as of referenceDate.
 */
export function computeMonthPacing(monthCode = '', monthLabel = '', referenceDate = new Date()) {
  const now = referenceDate instanceof Date ? referenceDate : new Date();
  const normalizedCode = normalizeMonth(monthCode);
  const reportMonthIdx = MONTH_INDEX_MAP[normalizedCode];

  const yearMatch = String(monthLabel || '').match(/\b(20\d{2})\b/);
  const reportYear = yearMatch ? Number(yearMatch[1]) : now.getFullYear();

  if (reportMonthIdx === undefined) {
    const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const elapsedDays = Math.min(now.getDate(), totalDays);
    const elapsedPct = (elapsedDays / totalDays) * 100;
    return {
      mode: 'current',
      elapsedDays,
      totalDays,
      elapsedPct,
      summaryText: `Day ${elapsedDays}/${totalDays} (${elapsedPct.toFixed(1)}%)`,
    };
  }

  const totalDays = new Date(reportYear, reportMonthIdx + 1, 0).getDate();
  const nowYear = now.getFullYear();
  const nowMonthIdx = now.getMonth();

  if (reportYear < nowYear || (reportYear === nowYear && reportMonthIdx < nowMonthIdx)) {
    return {
      mode: 'past',
      elapsedDays: totalDays,
      totalDays,
      elapsedPct: 100,
      summaryText: `Completed (${totalDays}/${totalDays} Days)`,
    };
  }

  if (reportYear > nowYear || (reportYear === nowYear && reportMonthIdx > nowMonthIdx)) {
    return {
      mode: 'future',
      elapsedDays: 0,
      totalDays,
      elapsedPct: 0,
      summaryText: `Upcoming (0/${totalDays} Days)`,
    };
  }

  const elapsedDays = Math.min(now.getDate(), totalDays);
  const elapsedPct = (elapsedDays / totalDays) * 100;
  return {
    mode: 'current',
    elapsedDays,
    totalDays,
    elapsedPct,
    summaryText: `Day ${elapsedDays}/${totalDays} (${elapsedPct.toFixed(1)}%)`,
  };
}

function fmtShortMoney(val) {
  if (val === null || val === undefined || isNaN(val)) return '-';
  return formatCurrency(val, true, '-');
}

function fmtPct(val) {
  if (val === null || val === undefined || isNaN(val)) return '-';
  return `${Number(val).toFixed(1)}%`;
}

// ===========================================================================
// DATA COMPUTATION HELPERS
// ===========================================================================

/**
 * Computes General Credit Note analytics (Summary + By Reason + Top Outlets).
 */
export function computeCreditNoteReportData(cnRows = [], monthCode = '') {
  const targetCode = normalizeMonth(monthCode);
  const rows =
    targetCode && targetCode !== 'ALL'
      ? (Array.isArray(cnRows) ? cnRows : []).filter(
          (r) => !r.month || normalizeMonth(r.month) === targetCode
        )
      : Array.isArray(cnRows)
        ? cnRows
        : [];

  let totalAmount = 0;
  const reasonMap = new Map();
  const outletMap = new Map();

  rows.forEach((r) => {
    const amt = Number(r.total) || 0;
    totalAmount += amt;

    const reasonKey = String(r.reason || 'UNSPECIFIED').trim() || 'UNSPECIFIED';
    if (!reasonMap.has(reasonKey)) {
      reasonMap.set(reasonKey, { name: reasonKey, total: 0, count: 0 });
    }
    const rEntry = reasonMap.get(reasonKey);
    rEntry.total += amt;
    rEntry.count += 1;

    const outletKey = String(r.mainOutlet || r.customer || 'Unknown').trim() || 'Unknown';
    if (!outletMap.has(outletKey)) {
      outletMap.set(outletKey, {
        name: outletKey,
        total: 0,
        count: 0,
        reasons: new Map(),
      });
    }
    const oEntry = outletMap.get(outletKey);
    oEntry.total += amt;
    oEntry.count += 1;
    oEntry.reasons.set(reasonKey, (oEntry.reasons.get(reasonKey) || 0) + amt);
  });

  const reasons = Array.from(reasonMap.values())
    .map((item) => ({
      ...item,
      share: totalAmount > 0 ? (item.total / totalAmount) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total || b.count - a.count);

  const outlets = Array.from(outletMap.values())
    .map((o) => {
      const topReasonEntry = Array.from(o.reasons.entries()).sort((a, b) => b[1] - a[1])[0];
      return {
        name: o.name,
        total: o.total,
        count: o.count,
        share: totalAmount > 0 ? (o.total / totalAmount) * 100 : 0,
        topReason: topReasonEntry ? topReasonEntry[0] : '-',
      };
    })
    .sort((a, b) => b.total - a.total || b.count - a.count);

  return {
    hasData: rows.length > 0,
    totalAmount,
    totalCount: rows.length,
    outletCount: outlets.length,
    reasons,
    outlets,
    topReason: reasons[0] || null,
    topOutlet: outlets[0] || null,
  };
}

/**
 * Computes AM report data: overall company totals, all 5 Account Managers
 * (Shakti, Kavita, Linda, Muugaa, Jay), and Awi (Team Avg).
 */
export function computeMonthlyReportData({
  salesRows = [],
  monthCode = '',
  monthLabel = '',
  paymentData = {},
  referenceDate = new Date(),
}) {
  const pacing = computeMonthPacing(monthCode, monthLabel, referenceDate);
  const targetCode = normalizeMonth(monthCode);
  const monthSalesRows =
    targetCode && targetCode !== 'ALL'
      ? salesRows.filter((r) => normalizeMonth(r.month) === targetCode)
      : salesRows;

  // 1. Overall Company Sales Totals
  let overallSalesTarget = 0;
  let overallSalesActual = 0;
  let hasOverallSalesTarget = false;
  let hasOverallSalesActual = false;

  monthSalesRows.forEach((row) => {
    if (row.target !== null && !isNaN(row.target)) {
      overallSalesTarget += row.target;
      hasOverallSalesTarget = true;
    }
    if (row.sales !== null && !isNaN(row.sales)) {
      overallSalesActual += row.sales;
      hasOverallSalesActual = true;
    }
  });

  const overallSalesBalance = hasOverallSalesTarget
    ? Math.max(0, overallSalesTarget - overallSalesActual)
    : 0;
  const overallSalesRate =
    hasOverallSalesTarget && overallSalesTarget > 0
      ? (overallSalesActual / overallSalesTarget) * 100
      : null;

  // 2. Overall Company Collection Totals
  const paymentRows = paymentData?.rows || [];
  const paymentSummary = paymentData?.summary || {};

  const overallCollTarget = paymentSummary.totalTarget ?? 0;
  const overallCollCollected = paymentSummary.totalCollected ?? 0;
  const overallCollPending = paymentSummary.totalPending ?? 0;
  const overallCollRate = paymentSummary.overallCollectionRate ?? null;
  const overallCustomerCount = paymentSummary.totalCustomers ?? paymentRows.length;

  // 3. Per-Account Manager KPI Profiles (all 5 AMs)
  const amProfiles = REPORT_ACCOUNT_MANAGERS.map((amKey) => {
    const theme = getMemberTheme(amKey);

    const amSalesRows = monthSalesRows.filter(
      (r) => normalizePersonName(r.person) === amKey
    );
    let salesTarget = 0;
    let salesActual = 0;
    amSalesRows.forEach((r) => {
      if (r.target !== null && !isNaN(r.target)) salesTarget += r.target;
      if (r.sales !== null && !isNaN(r.sales)) salesActual += r.sales;
    });
    const salesBalance = Math.max(0, salesTarget - salesActual);
    const salesRate = salesTarget > 0 ? (salesActual / salesTarget) * 100 : 0;

    const topStores = [...amSalesRows]
      .filter((r) => r.sales !== null && r.sales > 0)
      .sort((a, b) => (b.sales || 0) - (a.sales || 0))
      .slice(0, 3);

    const amPaymentRows = paymentRows.filter(
      (r) => normalizePersonName(r.accountManager ?? r.person) === amKey
    );
    let collTarget = 0;
    let collCollected = 0;
    let collPending = 0;
    amPaymentRows.forEach((r) => {
      if (r.target !== null && !isNaN(r.target)) collTarget += r.target;
      if (r.collected !== null && !isNaN(r.collected)) collCollected += r.collected;
      if (r.pending !== null && !isNaN(r.pending)) collPending += r.pending;
    });
    const customerCount = amPaymentRows.length;

    const effectivePending =
      collPending > 0 ? collPending : Math.max(0, collTarget - collCollected);
    const collBasis = collTarget > 0 ? collTarget : collCollected + effectivePending;
    const collectionRate = collBasis > 0 ? (collCollected / collBasis) * 100 : 0;

    const topPending = [...amPaymentRows]
      .filter((r) => r.pending !== null && r.pending > 0)
      .sort((a, b) => (b.pending || 0) - (a.pending || 0))
      .slice(0, 3);

    const avgKpi = (salesRate + collectionRate) / 2;
    const hasData = salesTarget > 0 || salesActual > 0 || collTarget > 0 || collCollected > 0;

    const elapsedPct = pacing.elapsedPct;
    const salesPace =
      elapsedPct > 0 && salesTarget > 0 ? (salesRate / elapsedPct) * 100 : null;
    const collectionPace =
      elapsedPct > 0 && collBasis > 0 ? (collectionRate / elapsedPct) * 100 : null;

    let avgPace = null;
    if (salesPace !== null && collectionPace !== null) {
      avgPace = (salesPace + collectionPace) / 2;
    } else if (salesPace !== null) {
      avgPace = salesPace;
    } else if (collectionPace !== null) {
      avgPace = collectionPace;
    }

    return {
      key: amKey,
      name: theme.displayName,
      theme,
      salesTarget,
      salesActual,
      salesBalance,
      salesRate,
      storeCount: amSalesRows.length,
      topStores,
      collTarget,
      collCollected,
      collPending: effectivePending,
      collectionRate,
      customerCount,
      topPending,
      avgKpi,
      hasData,
      status: getKpiStatus(avgKpi, hasData),
      salesPace,
      collectionPace,
      avgPace,
      paceStatus: getPaceStatus(avgPace),
    };
  });

  const rankedAMs = [...amProfiles]
    .sort((a, b) => b.avgKpi - a.avgKpi || a.name.localeCompare(b.name))
    .map((am, idx) => ({ ...am, rank: idx + 1 }));

  // AM Team Subtotal (weighted totals across 5 AMs)
  const amSubSalesTarget = rankedAMs.reduce((s, a) => s + a.salesTarget, 0);
  const amSubSalesActual = rankedAMs.reduce((s, a) => s + a.salesActual, 0);
  const amSubSalesRate = amSubSalesTarget > 0 ? (amSubSalesActual / amSubSalesTarget) * 100 : 0;
  const amSubCollTarget = rankedAMs.reduce((s, a) => s + a.collTarget, 0);
  const amSubCollCollected = rankedAMs.reduce((s, a) => s + a.collCollected, 0);
  const amSubCollPending = rankedAMs.reduce((s, a) => s + a.collPending, 0);
  const amSubCollBasis =
    amSubCollTarget > 0 ? amSubCollTarget : amSubCollCollected + amSubCollPending;
  const amSubCollRate = amSubCollBasis > 0 ? (amSubCollCollected / amSubCollBasis) * 100 : 0;
  const amSubAvgKpi = (amSubSalesRate + amSubCollRate) / 2;

  // Awi (Team Avg — mirrors KpiDashboard.jsx: mean of the 5 AMs' rates & KPI)
  const amCount = rankedAMs.length || 1;
  const awiSalesRate = rankedAMs.reduce((s, a) => s + a.salesRate, 0) / amCount;
  const awiCollRate = rankedAMs.reduce((s, a) => s + a.collectionRate, 0) / amCount;
  const awiAvgKpi = rankedAMs.reduce((s, a) => s + a.avgKpi, 0) / amCount;
  const awiHasData =
    amSubSalesTarget > 0 || amSubSalesActual > 0 || amSubCollTarget > 0 || amSubCollCollected > 0;
  const elapsedPct = pacing.elapsedPct;
  const awiSalesPace =
    elapsedPct > 0 && amSubSalesTarget > 0 ? (awiSalesRate / elapsedPct) * 100 : null;
  const awiCollPace =
    elapsedPct > 0 && amSubCollBasis > 0 ? (awiCollRate / elapsedPct) * 100 : null;
  let awiAvgPace = null;
  if (awiSalesPace !== null && awiCollPace !== null) {
    awiAvgPace = (awiSalesPace + awiCollPace) / 2;
  } else if (awiSalesPace !== null) {
    awiAvgPace = awiSalesPace;
  } else if (awiCollPace !== null) {
    awiAvgPace = awiCollPace;
  }

  const awiProfile = {
    key: AWI_NAME,
    name: `${getMemberTheme(AWI_NAME).displayName} (Team Avg)`,
    shortName: getMemberTheme(AWI_NAME).displayName,
    theme: getMemberTheme(AWI_NAME),
    salesTarget: amSubSalesTarget,
    salesActual: amSubSalesActual,
    salesBalance: Math.max(0, amSubSalesTarget - amSubSalesActual),
    salesRate: awiSalesRate,
    collTarget: amSubCollTarget,
    collCollected: amSubCollCollected,
    collPending: Math.max(0, amSubCollTarget - amSubCollCollected),
    collectionRate: awiCollRate,
    avgKpi: awiAvgKpi,
    hasData: awiHasData,
    status: getKpiStatus(awiAvgKpi, awiHasData),
    salesPace: awiSalesPace,
    collectionPace: awiCollPace,
    avgPace: awiAvgPace,
    paceStatus: getPaceStatus(awiAvgPace),
  };

  return {
    pacing,
    overall: {
      salesTarget: hasOverallSalesTarget ? overallSalesTarget : 0,
      salesActual: hasOverallSalesActual ? overallSalesActual : 0,
      salesBalance: overallSalesBalance,
      salesRate: overallSalesRate,
      storeCount: monthSalesRows.length,
      collTarget: overallCollTarget,
      collCollected: overallCollCollected,
      collPending: overallCollPending,
      collRate: overallCollRate,
      customerCount: overallCustomerCount,
    },
    rankedAMs,
    awiProfile,
    amSubtotal: {
      salesTarget: amSubSalesTarget,
      salesActual: amSubSalesActual,
      salesRate: amSubSalesRate,
      collTarget: amSubCollTarget,
      collCollected: amSubCollCollected,
      collPending: amSubCollPending,
      collRate: amSubCollRate,
      avgKpi: amSubAvgKpi,
    },
  };
}

/**
 * Computes AR report data (Usha, Kirthi, Nanthini — Collection + 95%=100% AR KPI).
 */
export function computeArReportData({
  monthCode = '',
  monthLabel = '',
  paymentData = {},
  referenceDate = new Date(),
}) {
  const pacing = computeMonthPacing(monthCode, monthLabel, referenceDate);
  const paymentRows = paymentData?.rows || [];
  const elapsedPct = pacing.elapsedPct;

  const arProfiles = REPORT_AR_MEMBERS.map((arKey) => {
    const theme = getMemberTheme(arKey);
    const arRows = paymentRows.filter((r) => normalizePersonName(r.ar) === arKey);

    let collTarget = 0;
    let collCollected = 0;
    let collPending = 0;
    arRows.forEach((r) => {
      if (r.target !== null && !isNaN(r.target)) collTarget += r.target;
      if (r.collected !== null && !isNaN(r.collected)) collCollected += r.collected;
      if (r.pending !== null && !isNaN(r.pending)) collPending += r.pending;
    });

    const effectivePending =
      collPending > 0 ? collPending : Math.max(0, collTarget - collCollected);
    const collBasis = collTarget > 0 ? collTarget : collCollected + effectivePending;
    const collectionRate = collBasis > 0 ? (collCollected / collBasis) * 100 : 0;
    const scaledKpi =
      collectionRate > 0 ? Math.min(100, (collectionRate / AR_KPI_TARGET_PERCENT) * 100) : 0;
    const hasData = collTarget > 0 || collCollected > 0;

    const topPending = [...arRows]
      .filter((r) => r.pending !== null && r.pending > 0)
      .sort((a, b) => (b.pending || 0) - (a.pending || 0))
      .slice(0, 3);

    const collectionPace =
      elapsedPct > 0 && collBasis > 0 ? (collectionRate / elapsedPct) * 100 : null;

    return {
      key: arKey,
      name: theme.displayName,
      theme,
      collTarget,
      collCollected,
      collPending: effectivePending,
      collectionRate,
      scaledKpi,
      customerCount: arRows.length,
      topPending,
      hasData,
      status: getKpiStatus(scaledKpi, hasData),
      collectionPace,
      paceStatus: getPaceStatus(collectionPace),
    };
  });

  const rankedARs = [...arProfiles]
    .sort((a, b) => b.scaledKpi - a.scaledKpi || b.collectionRate - a.collectionRate || a.name.localeCompare(b.name))
    .map((ar, idx) => ({ ...ar, rank: idx + 1 }));

  const totalTarget = rankedARs.reduce((s, a) => s + a.collTarget, 0);
  const totalCollected = rankedARs.reduce((s, a) => s + a.collCollected, 0);
  const totalPending = rankedARs.reduce((s, a) => s + a.collPending, 0);
  const totalCustomers = rankedARs.reduce((s, a) => s + a.customerCount, 0);
  const basis = totalTarget > 0 ? totalTarget : totalCollected + totalPending;
  const overallRate = basis > 0 ? (totalCollected / basis) * 100 : 0;
  const overallKpi =
    overallRate > 0 ? Math.min(100, (overallRate / AR_KPI_TARGET_PERCENT) * 100) : 0;

  return {
    pacing,
    rankedARs,
    summary: {
      totalTarget,
      totalCollected,
      totalPending,
      totalCustomers,
      overallRate,
      overallKpi,
    },
  };
}

/**
 * Computes SE report data (Malik, Wan, Winnie, Lyna, Erie, Khairul, Hamka — Sales only).
 */
export function computeSeReportData({
  seSalesRows = [],
  monthCode = '',
  monthLabel = '',
  referenceDate = new Date(),
}) {
  const pacing = computeMonthPacing(monthCode, monthLabel, referenceDate);
  const targetCode = normalizeMonth(monthCode);
  const monthSeRows =
    targetCode && targetCode !== 'ALL'
      ? seSalesRows.filter((r) => normalizeMonth(r.month) === targetCode)
      : seSalesRows;

  const elapsedPct = pacing.elapsedPct;

  const seProfiles = REPORT_SE_MEMBERS.map((seKey) => {
    const theme = getMemberTheme(seKey);
    const rows = monthSeRows.filter((r) => normalizePersonName(r.person) === seKey);

    let salesTarget = 0;
    let salesActual = 0;
    rows.forEach((r) => {
      if (r.target !== null && !isNaN(r.target)) salesTarget += r.target;
      if (r.sales !== null && !isNaN(r.sales)) salesActual += r.sales;
    });

    const salesBalance = Math.max(0, salesTarget - salesActual);
    const salesRate = salesTarget > 0 ? (salesActual / salesTarget) * 100 : 0;
    const hasData = salesTarget > 0 || salesActual > 0;

    const topStores = [...rows]
      .filter((r) => r.sales !== null && r.sales > 0)
      .sort((a, b) => (b.sales || 0) - (a.sales || 0))
      .slice(0, 3);

    const salesPace =
      elapsedPct > 0 && salesTarget > 0 ? (salesRate / elapsedPct) * 100 : null;

    return {
      key: seKey,
      name: theme.displayName,
      theme,
      salesTarget,
      salesActual,
      salesBalance,
      salesRate,
      storeCount: rows.length,
      topStores,
      hasData,
      status: getKpiStatus(salesRate, hasData),
      salesPace,
      paceStatus: getPaceStatus(salesPace),
    };
  });

  const rankedSEs = [...seProfiles]
    .sort((a, b) => b.salesRate - a.salesRate || b.salesActual - a.salesActual || a.name.localeCompare(b.name))
    .map((se, idx) => ({ ...se, rank: idx + 1 }));

  const totalTarget = rankedSEs.reduce((s, a) => s + a.salesTarget, 0);
  const totalActual = rankedSEs.reduce((s, a) => s + a.salesActual, 0);
  const totalBalance = Math.max(0, totalTarget - totalActual);
  const totalOutlets = rankedSEs.reduce((s, a) => s + a.storeCount, 0);
  const overallRate = totalTarget > 0 ? (totalActual / totalTarget) * 100 : 0;

  return {
    pacing,
    rankedSEs,
    summary: {
      totalTarget,
      totalActual,
      totalBalance,
      totalOutlets,
      overallRate,
    },
  };
}

// ===========================================================================
// SHARED PDF DRAWING PRIMITIVES
// ===========================================================================

function createDrawingKit(doc, { reportTitle, periodDisplay, dateFormatted, timeFormatted, logoInfo }) {
  const drawSummaryCard = (x, y, w, h, label, value, sub, accentColor, softBg = CARD_BG) => {
    const padX = 3.2;
    const innerW = w - padX * 2;

    doc.setFillColor(softBg[0], softBg[1], softBg[2]);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, w, h, 2.2, 2.2, 'FD');

    doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.roundedRect(x + padX, y + 2.3, 11, 1.3, 0.6, 0.6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(fitTextToWidth(doc, label.toUpperCase(), innerW), x + padX, y + 6.6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.text(fitTextToWidth(doc, String(value), innerW), x + padX, y + 11.8);

    if (sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.1);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(fitTextToWidth(doc, String(sub), innerW), x + padX, y + 15.6);
    }
  };

  const drawSectionPillHeader = (y, title, rightBadge = '', bgColor = NAVY) => {
    doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
    doc.roundedRect(MARGIN_X, y, CONTENT_WIDTH, 6.6, 1.8, 1.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(255, 255, 255);
    doc.text(title.toUpperCase(), MARGIN_X + 3.5, y + 4.5);

    if (rightBadge) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(GOLD[0], GOLD[1], GOLD[2]);
      doc.text(String(rightBadge), MARGIN_X + CONTENT_WIDTH - 3.5, y + 4.5, { align: 'right' });
    }
  };

  const drawProgressBar = (x, y, w, h, pct, fillColor, markerPct = null) => {
    const clamped = Math.max(0, Math.min(100, pct || 0));
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(x, y, w, h, h / 2, h / 2, 'F');
    if (clamped > 0) {
      const fillW = Math.max(h, (clamped / 100) * w);
      doc.setFillColor(fillColor[0], fillColor[1], fillColor[2]);
      doc.roundedRect(x, y, Math.min(w, fillW), h, h / 2, h / 2, 'F');
    }
    if (markerPct !== null && markerPct > 0 && markerPct < 100) {
      const mx = x + (markerPct / 100) * w;
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(mx - 0.3, y - 0.8, 0.6, h + 1.6, 0.25, 0.25, 'F');
    }
  };

  const formatPacingHeaderLabel = (pacing) => {
    if (!pacing) return '';
    if (pacing.mode === 'past') return `Completed  •  Target: 100%`;
    if (pacing.mode === 'future') return `Upcoming Month`;
    return `Day ${pacing.elapsedDays}/${pacing.totalDays}  •  Today's Mark: ${pacing.elapsedPct.toFixed(1)}%`;
  };

  const drawPage1Header = () => {
    doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.rect(0, 0, PAGE_WIDTH, 3.2, 'F');
    doc.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
    doc.rect(0, 3.2, PAGE_WIDTH, 0.9, 'F');

    let curY = 8.5;
    let logoW = 0;
    const logoH = 11.2;
    if (logoInfo?.dataUrl) {
      logoW = Math.min(40, logoH * (logoInfo.aspectRatio || 1.8));
      try {
        doc.addImage(
          logoInfo.dataUrl,
          'JPEG',
          MARGIN_X + CONTENT_WIDTH - logoW,
          curY - 1,
          logoW,
          logoH
        );
      } catch {
        logoW = 0;
      }
    }
    const headerMaxW = CONTENT_WIDTH - (logoW > 0 ? logoW + 4 : 0);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(fitTextToWidth(doc, reportTitle.toUpperCase(), headerMaxW), MARGIN_X, curY + 3.5);

    const pillText = periodDisplay.toUpperCase();
    doc.setFontSize(7);
    const pillW = doc.getTextWidth(pillText) + 7;
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(252, 211, 77);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, curY + 5.8, pillW, 5.0, 2.3, 2.3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(146, 64, 14);
    doc.text(pillText, MARGIN_X + 3.5, curY + 9.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(`${dateFormatted}, ${timeFormatted}`, MARGIN_X + pillW + 3.5, curY + 9.2);

    curY += 14.0;
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, curY, MARGIN_X + CONTENT_WIDTH, curY);
    return curY + 3.6;
  };

  const addContinuationPage = () => {
    doc.addPage();
    doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.rect(0, 0, PAGE_WIDTH, 2.5, 'F');
    doc.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
    doc.rect(0, 2.5, PAGE_WIDTH, 0.7, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(reportTitle.toUpperCase(), MARGIN_X, 7.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(periodDisplay, MARGIN_X + CONTENT_WIDTH, 7.6, { align: 'right' });

    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, 9.6, MARGIN_X + CONTENT_WIDTH, 9.6);
    return 12.6;
  };

  const drawCompactMemberCard = ({
    y,
    h = 45,
    member,
    rank,
    countText,
    rateLabel,
    rateValue,
    barColor,
    metrics,
    miniTitle,
    miniTitleColor,
    col2Label,
    col3Label,
    miniRows,
    emptyText,
  }) => {
    const x = MARGIN_X;
    const { accent, softBg, border } = member.theme;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.32);
    doc.roundedRect(x, y, CONTENT_WIDTH, h, 2.6, 2.6, 'FD');

    const headerH = 8.4;
    doc.setFillColor(softBg[0], softBg[1], softBg[2]);
    doc.roundedRect(x + 0.3, y + 0.3, CONTENT_WIDTH - 0.6, headerH, 2.3, 2.3, 'F');
    doc.rect(x + 0.3, y + headerH - 3.0, CONTENT_WIDTH - 0.6, 3.3, 'F');

    // Rank pill
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.roundedRect(x + 2.8, y + 1.5, 8.5, 5.3, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    doc.setTextColor(255, 255, 255);
    doc.text(`#${rank}`, x + 7.05, y + 5.1, { align: 'center' });

    // Member Name & count
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.0);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(member.name.toUpperCase(), x + 13.5, y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(countText, x + 40, y + 5.4);

    // Rate pill on right
    const pillStr = `${rateLabel}: ${fmtPct(rateValue)}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    const pillW = doc.getTextWidth(pillStr) + 6.5;
    const pillX = x + CONTENT_WIDTH - pillW - 2.8;
    doc.setFillColor(barColor[0], barColor[1], barColor[2]);
    doc.roundedRect(pillX, y + 1.6, pillW, 5.1, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.text(pillStr, pillX + pillW / 2, y + 5.0, { align: 'center' });

    // Body: Left summary (75mm) | Right mini-table
    const bodyY = y + headerH + 2.0;
    const bodyH = h - headerH - 4.0;
    const leftX = x + 3.2;
    const leftW = 75;
    const rightX = leftX + leftW + 4;
    const rightW = CONTENT_WIDTH - 6.4 - leftW - 4;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.2);
    doc.roundedRect(leftX, bodyY, leftW, bodyH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('PROGRESS', leftX + 3.0, bodyY + 4.8);
    doc.setFontSize(7.6);
    doc.setTextColor(barColor[0], barColor[1], barColor[2]);
    doc.text(fmtPct(rateValue), leftX + leftW - 3.0, bodyY + 4.8, { align: 'right' });

    drawProgressBar(leftX + 3.0, bodyY + 6.8, leftW - 6.0, 2.7, rateValue, barColor);

    const mColW = (leftW - 6.0) / 3;
    const metricLabelY = bodyY + bodyH - 8.4;
    const metricValY = bodyY + bodyH - 3.6;

    metrics.forEach((m, idx) => {
      const mx = leftX + 3.0 + idx * mColW;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(m.label, mx, metricLabelY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.7);
      const c = m.color || TEXT_DARK;
      doc.setTextColor(c[0], c[1], c[2]);
      doc.text(fitTextToWidth(doc, m.value, mColW - 1.5), mx, metricValY);
    });

    // Right: Top 3 Mini-Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(miniTitleColor[0], miniTitleColor[1], miniTitleColor[2]);
    doc.text(miniTitle, rightX, bodyY + 2.4);

    const tblY = bodyY + 4.0;
    const tblHeaderH = 4.6;
    const rowH = (bodyH - 4.0 - tblHeaderH) / 3;

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.18);
    doc.roundedRect(rightX, tblY, rightW, tblHeaderH, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.7);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Name', rightX + 2.4, tblY + 3.2);
    doc.text(col2Label, rightX + rightW - 21, tblY + 3.2, { align: 'right' });
    doc.text(col3Label, rightX + rightW - 2.4, tblY + 3.2, { align: 'right' });

    if (miniRows.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(6.2);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(emptyText, rightX + 2.4, tblY + tblHeaderH + rowH * 0.8);
    } else {
      miniRows.forEach((r, idx) => {
        const ry = tblY + tblHeaderH + idx * rowH;
        const textBaselineY = ry + rowH * 0.66;
        if (idx % 2 === 1) {
          doc.setFillColor(250, 252, 255);
          doc.rect(rightX, ry, rightW, rowH, 'F');
        }
        doc.setDrawColor(238, 242, 247);
        doc.line(rightX, ry + rowH, rightX + rightW, ry + rowH);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.1);
        doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
        const maxNameWidth = rightW - 44;
        doc.text(
          fitTextToWidth(doc, `${idx + 1}. ${r.name}`, maxNameWidth),
          rightX + 2.4,
          textBaselineY
        );

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(r.col2Color[0], r.col2Color[1], r.col2Color[2]);
        doc.text(r.col2, rightX + rightW - 21, textBaselineY, { align: 'right' });

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
        doc.text(r.col3, rightX + rightW - 2.4, textBaselineY, { align: 'right' });
      });
    }
  };

  /**
   * Draws a compact single-metric MTD Pace Card (used for AR & SE reports).
   * Displays only the member's actual % with a vertical today-mark tick on the bar.
   */
  const drawSingleMetricPaceCard = ({
    x,
    y,
    w,
    h,
    member,
    metricLabel,
    paceValue,
    actualRate,
    markerPct = null,
  }) => {
    const { accent, border } = member.theme;
    const paceColor = getPaceColor(paceValue);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, w, h, 2.0, 2.0, 'FD');

    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.roundedRect(x + 0.3, y + 0.3, 1.8, h - 0.6, 0.9, 0.9, 'F');

    const innerLeft = x + 4.0;
    const innerRight = x + w - 2.8;
    const innerW = innerRight - innerLeft;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(fitTextToWidth(doc, member.name.toUpperCase(), innerW - 18), innerLeft, y + 5.2);

    const statusLabel = member.paceStatus.label;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    const statusPillW = doc.getTextWidth(statusLabel) + 4.2;
    const statusPillX = innerRight - statusPillW;
    doc.setFillColor(member.paceStatus.bg[0], member.paceStatus.bg[1], member.paceStatus.bg[2]);
    doc.roundedRect(statusPillX, y + 1.8, statusPillW, 4.1, 1.4, 1.4, 'F');
    doc.setTextColor(member.paceStatus.color[0], member.paceStatus.color[1], member.paceStatus.color[2]);
    doc.text(statusLabel, statusPillX + statusPillW / 2, y + 4.6, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(metricLabel, innerLeft, y + 10.6);

    const actualText = paceValue !== null ? fmtPct(actualRate) : '-';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(paceColor[0], paceColor[1], paceColor[2]);
    doc.text(actualText, innerRight, y + 10.6, { align: 'right' });

    drawProgressBar(innerLeft, y + 12.4, innerW, 2.3, actualRate ?? 0, paceColor, markerPct);
  };

  /**
   * Draws a clean, dedicated General Credit Note page (Summary + By Reason + Top Outlets).
   * Shared by both AM and AR reports.
   */
  const drawCreditNotePage = (sectionNumber, cnSummary) => {
    let curY = addContinuationPage();

    drawSectionPillHeader(
      curY,
      `${sectionNumber}. Credit Note Summary`,
      cnSummary.hasData ? `${cnSummary.totalCount} Entries` : 'No Records',
      PURPLE
    );
    curY += 9.2;

    if (!cnSummary.hasData) {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
      doc.setLineWidth(0.3);
      doc.roundedRect(MARGIN_X, curY, CONTENT_WIDTH, 22, 2.2, 2.2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(
        `No Credit Note records for ${periodDisplay}.`,
        MARGIN_X + CONTENT_WIDTH / 2,
        curY + 12.2,
        { align: 'center' }
      );
      return;
    }

    // 3 Summary Cards
    const cardGap = 3.5;
    const cardW = (CONTENT_WIDTH - cardGap * 2) / 3;
    const cardH = 18.0;

    drawSummaryCard(
      MARGIN_X,
      curY,
      cardW,
      cardH,
      'Total CN Amount',
      fmtShortMoney(cnSummary.totalAmount),
      `${cnSummary.totalCount} CN entries`,
      PURPLE,
      [245, 243, 255]
    );

    drawSummaryCard(
      MARGIN_X + (cardW + cardGap),
      curY,
      cardW,
      cardH,
      'Affected Outlets',
      String(cnSummary.outletCount),
      cnSummary.topOutlet ? `Top: ${cnSummary.topOutlet.name}` : '-',
      NAVY,
      [241, 245, 255]
    );

    drawSummaryCard(
      MARGIN_X + (cardW + cardGap) * 2,
      curY,
      cardW,
      cardH,
      'Top Reason',
      cnSummary.topReason ? cnSummary.topReason.name : '-',
      cnSummary.topReason
        ? `${fmtShortMoney(cnSummary.topReason.total)} (${fmtPct(cnSummary.topReason.share)})`
        : '-',
      AMBER,
      [255, 251, 235]
    );

    curY += cardH + 6.5;

    // Table 1: Breakdown by Reason
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text('BY REASON', MARGIN_X, curY);
    curY += 2.6;

    const topReasons = cnSummary.reasons.slice(0, 8);
    const otherReasons = cnSummary.reasons.slice(8);
    const reasonBody = topReasons.map((r, idx) => [
      `#${idx + 1}`,
      r.name,
      String(r.count),
      fmtShortMoney(r.total),
      fmtPct(r.share),
    ]);
    if (otherReasons.length > 0) {
      const otherAmt = otherReasons.reduce((s, r) => s + r.total, 0);
      const otherCnt = otherReasons.reduce((s, r) => s + r.count, 0);
      reasonBody.push([
        '-',
        `Others (${otherReasons.length})`,
        String(otherCnt),
        fmtShortMoney(otherAmt),
        fmtPct(cnSummary.totalAmount > 0 ? (otherAmt / cnSummary.totalAmount) * 100 : 0),
      ]);
    }
    reasonBody.push([
      '',
      'Total',
      String(cnSummary.totalCount),
      fmtShortMoney(cnSummary.totalAmount),
      '100.0%',
    ]);

    renderTable(doc, {
      startY: curY,
      margin: { left: MARGIN_X, right: MARGIN_X },
      head: [['#', 'Reason', 'Entries', 'CN Amount', 'Share']],
      body: reasonBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 6.7,
        cellPadding: 2.0,
        textColor: TEXT_DARK,
        lineColor: BORDER,
        lineWidth: 0.2,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [88, 28, 135],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.4,
        halign: 'center',
        cellPadding: 2.2,
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 94, fontStyle: 'bold' },
        2: { cellWidth: 20, halign: 'center' },
        3: { cellWidth: 34, halign: 'right', fontStyle: 'bold', textColor: PURPLE },
        4: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === reasonBody.length - 1) {
          data.cell.styles.fillColor = [245, 243, 255];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = PURPLE;
        }
      },
    });

    curY = doc.lastAutoTable.finalY + 7.5;

    // Table 2: Top Outlets
    const remainingSpace = PAGE_HEIGHT - 16 - curY;
    const maxOutletRows = Math.max(5, Math.min(10, Math.floor((remainingSpace - 18) / 7.2)));
    const topOutlets = cnSummary.outlets.slice(0, maxOutletRows);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(`TOP OUTLETS (TOP ${topOutlets.length})`, MARGIN_X, curY);
    curY += 2.6;

    const outletBody = topOutlets.map((o, idx) => [
      `#${idx + 1}`,
      o.name,
      String(o.count),
      fmtShortMoney(o.total),
      fmtPct(o.share),
      o.topReason,
    ]);

    renderTable(doc, {
      startY: curY,
      margin: { left: MARGIN_X, right: MARGIN_X },
      head: [['#', 'Main Outlet', 'Entries', 'CN Amount', 'Share', 'Top Reason']],
      body: outletBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 6.6,
        cellPadding: 2.0,
        textColor: TEXT_DARK,
        lineColor: BORDER,
        lineWidth: 0.2,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [30, 58, 108],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.3,
        halign: 'center',
        cellPadding: 2.2,
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 68, fontStyle: 'bold' },
        2: { cellWidth: 16, halign: 'center' },
        3: { cellWidth: 30, halign: 'right', fontStyle: 'bold', textColor: RED },
        4: { cellWidth: 18, halign: 'right', fontStyle: 'bold' },
        5: { cellWidth: 42, halign: 'left', textColor: TEXT_MUTED },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
  };

  const applyFooters = () => {
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
      doc.setLineWidth(0.2);
      doc.line(MARGIN_X, PAGE_HEIGHT - 10, MARGIN_X + CONTENT_WIDTH, PAGE_HEIGHT - 10);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(
        fitTextToWidth(doc, `${reportTitle}  •  ${periodDisplay}`, CONTENT_WIDTH - 25),
        MARGIN_X,
        PAGE_HEIGHT - 6.2
      );
      doc.text(`Page ${i} of ${totalPages}`, MARGIN_X + CONTENT_WIDTH, PAGE_HEIGHT - 6.2, {
        align: 'right',
      });
    }
    return totalPages;
  };

  return {
    drawSummaryCard,
    drawSectionPillHeader,
    drawProgressBar,
    formatPacingHeaderLabel,
    drawPage1Header,
    addContinuationPage,
    drawCompactMemberCard,
    drawSingleMetricPaceCard,
    drawCreditNotePage,
    applyFooters,
  };
}

// ===========================================================================
// 1. AM REPORT BUILDER (KPI + Sales + Collection + General CN)
// ===========================================================================

function buildAmPdfDocument({
  salesRows = [],
  selectedMonth = '',
  monthLabel = '',
  paymentData = {},
  cnRows = [],
  now = new Date(),
  logoInfo = null,
}) {
  const report = computeMonthlyReportData({
    salesRows,
    monthCode: selectedMonth,
    monthLabel,
    paymentData,
    referenceDate: now,
  });
  const cnSummary = computeCreditNoteReportData(cnRows, selectedMonth);

  const periodDisplay = (monthLabel || `${selectedMonth} ${now.getFullYear()}`).trim();
  const periodFileSlug = periodDisplay.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const dateFormatted = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const kit = createDrawingKit(doc, {
    reportTitle: 'AM Monthly Performance Report',
    periodDisplay,
    dateFormatted,
    timeFormatted,
    logoInfo,
  });

  // PAGE 1: OVERALL SUMMARY + AM KPI TABLE (5 AMs + AWI) + MTD PACE CHECK
  let curY = kit.drawPage1Header();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('OVERALL SUMMARY', MARGIN_X, curY + 2.0);
  curY += 4.2;

  const cardGap = 3.5;
  const cardW = (CONTENT_WIDTH - cardGap * 2) / 3;
  const cardH = 18.0;

  kit.drawSummaryCard(
    MARGIN_X,
    curY,
    cardW,
    cardH,
    'Total Sales',
    fmtShortMoney(report.overall.salesActual),
    report.overall.salesRate !== null
      ? `${fmtPct(report.overall.salesRate)} of ${fmtShortMoney(report.overall.salesTarget)}`
      : `${report.overall.storeCount} outlets`,
    NAVY,
    [241, 245, 255]
  );

  kit.drawSummaryCard(
    MARGIN_X + (cardW + cardGap),
    curY,
    cardW,
    cardH,
    'Total Collected',
    fmtShortMoney(report.overall.collCollected),
    report.overall.collRate !== null
      ? `${fmtPct(report.overall.collRate)} of ${fmtShortMoney(report.overall.collTarget)}`
      : `${report.overall.customerCount} accounts`,
    GREEN,
    [240, 253, 244]
  );

  kit.drawSummaryCard(
    MARGIN_X + (cardW + cardGap) * 2,
    curY,
    cardW,
    cardH,
    'Total Pending',
    fmtShortMoney(report.overall.collPending),
    `${report.overall.customerCount} accounts`,
    report.overall.collPending > 0 ? RED : GREEN,
    report.overall.collPending > 0 ? [254, 242, 242] : [240, 253, 244]
  );

  curY += cardH + 2.8;

  // Compact Sales Target Balance Strip
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, curY, CONTENT_WIDTH, 6.2, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('SALES TARGET BALANCE', MARGIN_X + 3.5, curY + 4.1);

  const balColor = report.overall.salesBalance > 0 ? AMBER : GREEN;
  doc.setFontSize(7.2);
  doc.setTextColor(balColor[0], balColor[1], balColor[2]);
  doc.text(
    `${fmtShortMoney(report.overall.salesBalance)}  (${report.overall.storeCount} Outlets)`,
    MARGIN_X + CONTENT_WIDTH - 3.5,
    curY + 4.1,
    { align: 'right' }
  );

  curY += 10.2;

  // Section 1: AM KPI Summary Table (5 AMs + Awi Team Avg + Team Total)
  kit.drawSectionPillHeader(curY, '1. Account Managers KPI Summary', '5 AMs + Awi', NAVY);
  curY += 8.4;

  const amTableBody = report.rankedAMs.map((am) => [
    `#${am.rank}`,
    am.name,
    fmtShortMoney(am.salesTarget),
    fmtShortMoney(am.salesActual),
    fmtPct(am.salesRate),
    fmtShortMoney(am.collTarget),
    fmtShortMoney(am.collCollected),
    fmtShortMoney(am.collPending),
    fmtPct(am.collectionRate),
    fmtPct(am.avgKpi),
    am.status.label,
  ]);

  // Awi (Team Avg) row
  const awiRowIdx = amTableBody.length;
  amTableBody.push([
    'AVG',
    'Awi (Team Avg)',
    fmtShortMoney(report.awiProfile.salesTarget),
    fmtShortMoney(report.awiProfile.salesActual),
    fmtPct(report.awiProfile.salesRate),
    fmtShortMoney(report.awiProfile.collTarget),
    fmtShortMoney(report.awiProfile.collCollected),
    fmtShortMoney(report.awiProfile.collPending),
    fmtPct(report.awiProfile.collectionRate),
    fmtPct(report.awiProfile.avgKpi),
    report.awiProfile.status.label,
  ]);

  // AM Team Total row
  const subtotalRowIdx = amTableBody.length;
  amTableBody.push([
    '-',
    'AM Team Total',
    fmtShortMoney(report.amSubtotal.salesTarget),
    fmtShortMoney(report.amSubtotal.salesActual),
    fmtPct(report.amSubtotal.salesRate),
    fmtShortMoney(report.amSubtotal.collTarget),
    fmtShortMoney(report.amSubtotal.collCollected),
    fmtShortMoney(report.amSubtotal.collPending),
    fmtPct(report.amSubtotal.collRate),
    fmtPct(report.amSubtotal.avgKpi),
    '',
  ]);

  renderTable(doc, {
    startY: curY,
    margin: { left: MARGIN_X, right: MARGIN_X },
    head: [[
      '#',
      'Account Manager',
      'Sales Target',
      'Actual Sales',
      'Sales %',
      'Coll. Target',
      'Collected',
      'Pending',
      'Coll. %',
      'Avg KPI',
      'Status',
    ]],
    body: amTableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6.1,
      cellPadding: 1.8,
      textColor: TEXT_DARK,
      lineColor: BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [30, 58, 108],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.0,
      halign: 'center',
      cellPadding: 2.0,
    },
    columnStyles: {
      0: { cellWidth: 8.5, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 23, fontStyle: 'bold' },
      2: { cellWidth: 20.5, halign: 'right' },
      3: { cellWidth: 20.5, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 11, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 20.5, halign: 'right' },
      6: { cellWidth: 20.5, halign: 'right', fontStyle: 'bold', textColor: GREEN },
      7: { cellWidth: 19.5, halign: 'right', textColor: RED },
      8: { cellWidth: 11, halign: 'right', fontStyle: 'bold' },
      9: { cellWidth: 12.5, halign: 'right', fontStyle: 'bold', textColor: NAVY },
      10: { cellWidth: 16.5, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (data) => {
      if (data.section === 'body') {
        if (data.row.index === subtotalRowIdx) {
          data.cell.styles.fillColor = [238, 242, 255];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = NAVY;
        } else if (data.row.index === awiRowIdx) {
          data.cell.styles.fillColor = [241, 245, 249];
          data.cell.styles.fontStyle = 'bold';
          if (data.column.index === 10) {
            data.cell.styles.textColor = report.awiProfile.status.color;
            data.cell.styles.fillColor = report.awiProfile.status.bg;
          }
        } else if (data.column.index === 10) {
          const am = report.rankedAMs[data.row.index];
          if (am) {
            data.cell.styles.textColor = am.status.color;
            data.cell.styles.fillColor = am.status.bg;
          }
        }
      }
    },
  });

  curY = doc.lastAutoTable.finalY + 6.0;

  // MTD Pace Check (3x2 grid: 5 AMs + Awi Team Avg)
  const pacingHeaderH = 5.8;
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, curY, CONTENT_WIDTH, pacingHeaderH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('MTD PACE CHECK', MARGIN_X + 3.2, curY + 3.9);

  const pacingRightLabel = kit.formatPacingHeaderLabel(report.pacing);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.1);
  doc.setTextColor(30, 58, 108);
  doc.text(
    fitTextToWidth(doc, pacingRightLabel, CONTENT_WIDTH - 55),
    MARGIN_X + CONTENT_WIDTH - 3.2,
    curY + 3.9,
    { align: 'right' }
  );

  curY += pacingHeaderH + 2.4;

  const paceCards = [...report.rankedAMs, report.awiProfile];
  const paceCardGapX = 3.5;
  const paceCardGapY = 3.5;
  const paceCardW = (CONTENT_WIDTH - paceCardGapX * 2) / 3;
  const paceCardH = 23.0;
  const todayMarkerPct = report.pacing.elapsedPct;

  paceCards.forEach((am, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const px = MARGIN_X + col * (paceCardW + paceCardGapX);
    const py = curY + row * (paceCardH + paceCardGapY);
    const { accent, border } = am.theme;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.28);
    doc.roundedRect(px, py, paceCardW, paceCardH, 2.0, 2.0, 'FD');

    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.roundedRect(px + 0.3, py + 0.3, 1.8, paceCardH - 0.6, 0.9, 0.9, 'F');

    const innerLeft = px + 4.0;
    const innerRight = px + paceCardW - 2.8;
    const innerW = innerRight - innerLeft;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    const titleStr = am.shortName ? `${am.shortName.toUpperCase()} (AVG)` : am.name.toUpperCase();
    doc.text(fitTextToWidth(doc, titleStr, innerW - 18), innerLeft, py + 5.1);

    const statusLabel = am.paceStatus.label;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    const statusPillW = doc.getTextWidth(statusLabel) + 4.2;
    const statusPillX = innerRight - statusPillW;
    doc.setFillColor(am.paceStatus.bg[0], am.paceStatus.bg[1], am.paceStatus.bg[2]);
    doc.roundedRect(statusPillX, py + 1.7, statusPillW, 4.1, 1.4, 1.4, 'F');
    doc.setTextColor(am.paceStatus.color[0], am.paceStatus.color[1], am.paceStatus.color[2]);
    doc.text(statusLabel, statusPillX + statusPillW / 2, py + 4.5, { align: 'center' });

    const salesPaceColor = getPaceColor(am.salesPace);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Sales', innerLeft, py + 10.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(salesPaceColor[0], salesPaceColor[1], salesPaceColor[2]);
    doc.text(am.salesPace !== null ? fmtPct(am.salesRate) : '-', innerRight, py + 10.3, { align: 'right' });
    kit.drawProgressBar(innerLeft, py + 11.7, innerW, 2.2, am.salesRate ?? 0, salesPaceColor, todayMarkerPct);

    const collPaceColor = getPaceColor(am.collectionPace);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Collection', innerLeft, py + 17.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(collPaceColor[0], collPaceColor[1], collPaceColor[2]);
    doc.text(am.collectionPace !== null ? fmtPct(am.collectionRate) : '-', innerRight, py + 17.8, { align: 'right' });
    kit.drawProgressBar(innerLeft, py + 19.2, innerW, 2.2, am.collectionRate ?? 0, collPaceColor, todayMarkerPct);
  });

  // PAGE 2: 2. ACCOUNT MANAGERS — SALES BREAKDOWN (ALL 5 AMs)
  curY = kit.addContinuationPage();
  kit.drawSectionPillHeader(curY, '2. Sales Breakdown', 'Ranked by Sales %', NAVY);
  curY += 8.8;

  const salesRankedAMs = [...report.rankedAMs].sort(
    (a, b) => b.salesRate - a.salesRate || a.name.localeCompare(b.name)
  );
  const amCardGap = 3.4;
  const amCardH = Math.min(48.0, (PAGE_HEIGHT - 14 - curY - amCardGap * (salesRankedAMs.length - 1)) / salesRankedAMs.length);

  salesRankedAMs.forEach((am, idx) => {
    kit.drawCompactMemberCard({
      y: curY,
      h: amCardH,
      member: am,
      rank: idx + 1,
      countText: `${am.storeCount} ${am.storeCount === 1 ? 'Outlet' : 'Outlets'}`,
      rateLabel: 'SALES',
      rateValue: am.salesRate,
      barColor: NAVY,
      metrics: [
        { label: 'Target', value: fmtShortMoney(am.salesTarget) },
        { label: 'Actual', value: fmtShortMoney(am.salesActual), color: NAVY },
        { label: 'Balance', value: fmtShortMoney(am.salesBalance), color: am.salesBalance > 0 ? AMBER : GREEN },
      ],
      miniTitle: 'TOP 3 OUTLETS',
      miniTitleColor: NAVY,
      col2Label: 'Sales',
      col3Label: 'S vs T',
      miniRows: am.topStores.map((st) => ({
        name: st.store,
        col2: fmtShortMoney(st.sales),
        col2Color: NAVY,
        col3: st.salesPercent !== null ? fmtPct(st.salesPercent) : '-',
      })),
      emptyText: 'No sales recorded',
    });
    curY += amCardH + amCardGap;
  });

  // PAGE 3: 3. ACCOUNT MANAGERS — COLLECTION BREAKDOWN (ALL 5 AMs)
  curY = kit.addContinuationPage();
  kit.drawSectionPillHeader(curY, '3. Collection Breakdown', 'Ranked by Collection %', GREEN);
  curY += 8.8;

  const collectionRankedAMs = [...report.rankedAMs].sort(
    (a, b) => b.collectionRate - a.collectionRate || a.name.localeCompare(b.name)
  );

  collectionRankedAMs.forEach((am, idx) => {
    kit.drawCompactMemberCard({
      y: curY,
      h: amCardH,
      member: am,
      rank: idx + 1,
      countText: `${am.customerCount} ${am.customerCount === 1 ? 'Account' : 'Accounts'}`,
      rateLabel: 'COLLECTION',
      rateValue: am.collectionRate,
      barColor: GREEN,
      metrics: [
        { label: 'Target', value: fmtShortMoney(am.collTarget) },
        { label: 'Collected', value: fmtShortMoney(am.collCollected), color: GREEN },
        { label: 'Pending', value: fmtShortMoney(am.collPending), color: am.collPending > 0 ? RED : GREEN },
      ],
      miniTitle: 'TOP 3 PENDING',
      miniTitleColor: RED,
      col2Label: 'Pending',
      col3Label: 'Coll. %',
      miniRows: am.topPending.map((c) => ({
        name: c.customer,
        col2: fmtShortMoney(c.pending),
        col2Color: RED,
        col3: c.collectionRate !== null ? `${c.collectionRate.toFixed(0)}%` : '0%',
      })),
      emptyText: 'No pending balances',
    });
    curY += amCardH + amCardGap;
  });

  // PAGE 4: 4. GENERAL CREDIT NOTE SUMMARY
  kit.drawCreditNotePage(4, cnSummary);

  const pages = kit.applyFooters();
  const filename = `AM_Monthly_Report_${periodFileSlug}.pdf`;
  return { doc, team: 'AM', filename, pages };
}

// ===========================================================================
// 2. AR REPORT BUILDER (KPI + Collection + General CN)
// ===========================================================================

function buildArPdfDocument({
  selectedMonth = '',
  monthLabel = '',
  paymentData = {},
  cnRows = [],
  now = new Date(),
  logoInfo = null,
}) {
  const report = computeArReportData({
    monthCode: selectedMonth,
    monthLabel,
    paymentData,
    referenceDate: now,
  });
  const cnSummary = computeCreditNoteReportData(cnRows, selectedMonth);

  const periodDisplay = (monthLabel || `${selectedMonth} ${now.getFullYear()}`).trim();
  const periodFileSlug = periodDisplay.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const dateFormatted = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const kit = createDrawingKit(doc, {
    reportTitle: 'AR Monthly Performance Report',
    periodDisplay,
    dateFormatted,
    timeFormatted,
    logoInfo,
  });

  // PAGE 1: AR COLLECTION SUMMARY + KPI TABLE + MTD PACE + COLLECTION BREAKDOWN (3 ARs)
  let curY = kit.drawPage1Header();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('AR COLLECTION SUMMARY', MARGIN_X, curY + 2.0);
  curY += 4.2;

  const cardGap = 3.5;
  const cardW = (CONTENT_WIDTH - cardGap * 2) / 3;
  const cardH = 17.5;

  kit.drawSummaryCard(
    MARGIN_X,
    curY,
    cardW,
    cardH,
    'Collection Target',
    fmtShortMoney(report.summary.totalTarget),
    `${report.summary.totalCustomers} accounts`,
    NAVY,
    [241, 245, 255]
  );

  kit.drawSummaryCard(
    MARGIN_X + (cardW + cardGap),
    curY,
    cardW,
    cardH,
    'Total Collected',
    fmtShortMoney(report.summary.totalCollected),
    `${fmtPct(report.summary.overallRate)} • KPI ${fmtPct(report.summary.overallKpi)}`,
    GREEN,
    [240, 253, 244]
  );

  kit.drawSummaryCard(
    MARGIN_X + (cardW + cardGap) * 2,
    curY,
    cardW,
    cardH,
    'Total Pending',
    fmtShortMoney(report.summary.totalPending),
    '95% Coll. = 100% KPI',
    report.summary.totalPending > 0 ? RED : GREEN,
    report.summary.totalPending > 0 ? [254, 242, 242] : [240, 253, 244]
  );

  curY += cardH + 5.2;

  // Section 1: AR KPI Table
  kit.drawSectionPillHeader(curY, '1. AR Team KPI Summary', '95% Coll. = 100% KPI', GREEN);
  curY += 8.2;

  const arTableBody = report.rankedARs.map((ar) => [
    `#${ar.rank}`,
    ar.name,
    String(ar.customerCount),
    fmtShortMoney(ar.collTarget),
    fmtShortMoney(ar.collCollected),
    fmtShortMoney(ar.collPending),
    fmtPct(ar.collectionRate),
    fmtPct(ar.scaledKpi),
    ar.status.label,
  ]);

  const totalRowIdx = arTableBody.length;
  arTableBody.push([
    '-',
    'AR Team Total',
    String(report.summary.totalCustomers),
    fmtShortMoney(report.summary.totalTarget),
    fmtShortMoney(report.summary.totalCollected),
    fmtShortMoney(report.summary.totalPending),
    fmtPct(report.summary.overallRate),
    fmtPct(report.summary.overallKpi),
    '',
  ]);

  renderTable(doc, {
    startY: curY,
    margin: { left: MARGIN_X, right: MARGIN_X },
    head: [['#', 'AR Member', 'Accounts', 'Target', 'Collected', 'Pending', 'Coll. %', 'AR KPI', 'Status']],
    body: arTableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6.6,
      cellPadding: 1.9,
      textColor: TEXT_DARK,
      lineColor: BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [22, 101, 52],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.3,
      halign: 'center',
      cellPadding: 2.1,
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 30, fontStyle: 'bold' },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 25, halign: 'right' },
      4: { cellWidth: 25, halign: 'right', fontStyle: 'bold', textColor: GREEN },
      5: { cellWidth: 24, halign: 'right', textColor: RED },
      6: { cellWidth: 17, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 17, halign: 'right', fontStyle: 'bold', textColor: NAVY },
      8: { cellWidth: 21, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (data) => {
      if (data.section === 'body') {
        if (data.row.index === totalRowIdx) {
          data.cell.styles.fillColor = [240, 253, 244];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = GREEN;
        } else if (data.column.index === 8) {
          const ar = report.rankedARs[data.row.index];
          if (ar) {
            data.cell.styles.textColor = ar.status.color;
            data.cell.styles.fillColor = ar.status.bg;
          }
        }
      }
    },
  });

  curY = doc.lastAutoTable.finalY + 4.5;

  // MTD Pace Check (3 cards in 1 row)
  const pacingHeaderH = 5.6;
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, curY, CONTENT_WIDTH, pacingHeaderH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(GREEN[0], GREEN[1], GREEN[2]);
  doc.text('MTD PACE CHECK', MARGIN_X + 3.2, curY + 3.8);

  const pacingRightLabel = kit.formatPacingHeaderLabel(report.pacing);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.0);
  doc.text(
    fitTextToWidth(doc, pacingRightLabel, CONTENT_WIDTH - 55),
    MARGIN_X + CONTENT_WIDTH - 3.2,
    curY + 3.8,
    { align: 'right' }
  );

  curY += pacingHeaderH + 2.0;

  const paceCardH = 17.5;
  report.rankedARs.forEach((ar, idx) => {
    const px = MARGIN_X + idx * (cardW + cardGap);
    kit.drawSingleMetricPaceCard({
      x: px,
      y: curY,
      w: cardW,
      h: paceCardH,
      member: ar,
      metricLabel: 'Collection',
      paceValue: ar.collectionPace,
      actualRate: ar.collectionRate,
      markerPct: report.pacing.elapsedPct,
    });
  });

  curY += paceCardH + 5.2;

  // Section 2: AR Collection Breakdown Cards (all 3 fit cleanly on Page 1)
  kit.drawSectionPillHeader(curY, '2. Collection Breakdown', 'Ranked by Collection %', GREEN);
  curY += 8.4;

  const collRankedARs = [...report.rankedARs].sort(
    (a, b) => b.collectionRate - a.collectionRate || a.name.localeCompare(b.name)
  );
  const arCardGap = 3.2;
  const arCardH = Math.min(46.0, (PAGE_HEIGHT - 14 - curY - arCardGap * (collRankedARs.length - 1)) / collRankedARs.length);

  collRankedARs.forEach((ar, idx) => {
    kit.drawCompactMemberCard({
      y: curY,
      h: arCardH,
      member: ar,
      rank: idx + 1,
      countText: `${ar.customerCount} ${ar.customerCount === 1 ? 'Account' : 'Accounts'}`,
      rateLabel: 'COLLECTION',
      rateValue: ar.collectionRate,
      barColor: GREEN,
      metrics: [
        { label: 'Target', value: fmtShortMoney(ar.collTarget) },
        { label: 'Collected', value: fmtShortMoney(ar.collCollected), color: GREEN },
        { label: 'Pending', value: fmtShortMoney(ar.collPending), color: ar.collPending > 0 ? RED : GREEN },
      ],
      miniTitle: 'TOP 3 PENDING',
      miniTitleColor: RED,
      col2Label: 'Pending',
      col3Label: 'Coll. %',
      miniRows: ar.topPending.map((c) => ({
        name: c.customer,
        col2: fmtShortMoney(c.pending),
        col2Color: RED,
        col3: c.collectionRate !== null ? `${c.collectionRate.toFixed(0)}%` : '0%',
      })),
      emptyText: 'No pending balances',
    });
    curY += arCardH + arCardGap;
  });

  // PAGE 2: 3. GENERAL CREDIT NOTE SUMMARY
  kit.drawCreditNotePage(3, cnSummary);

  const pages = kit.applyFooters();
  const filename = `AR_Monthly_Report_${periodFileSlug}.pdf`;
  return { doc, team: 'AR', filename, pages };
}

// ===========================================================================
// 3. SE REPORT BUILDER (KPI + Sales only)
// ===========================================================================

function buildSePdfDocument({
  seSalesRows = [],
  selectedMonth = '',
  monthLabel = '',
  now = new Date(),
  logoInfo = null,
}) {
  const report = computeSeReportData({
    seSalesRows,
    monthCode: selectedMonth,
    monthLabel,
    referenceDate: now,
  });

  const periodDisplay = (monthLabel || `${selectedMonth} ${now.getFullYear()}`).trim();
  const periodFileSlug = periodDisplay.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const dateFormatted = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const kit = createDrawingKit(doc, {
    reportTitle: 'SE Monthly Performance Report',
    periodDisplay,
    dateFormatted,
    timeFormatted,
    logoInfo,
  });

  // PAGE 1: SE SALES SUMMARY + KPI TABLE + MTD PACE GRID (7 SEs)
  let curY = kit.drawPage1Header();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('SE SALES SUMMARY', MARGIN_X, curY + 2.0);
  curY += 4.2;

  const cardGap = 3.5;
  const cardW = (CONTENT_WIDTH - cardGap * 2) / 3;
  const cardH = 18.0;

  kit.drawSummaryCard(
    MARGIN_X,
    curY,
    cardW,
    cardH,
    'Sales Target',
    fmtShortMoney(report.summary.totalTarget),
    `${report.summary.totalOutlets} outlets`,
    NAVY,
    [241, 245, 255]
  );

  kit.drawSummaryCard(
    MARGIN_X + (cardW + cardGap),
    curY,
    cardW,
    cardH,
    'Actual Sales',
    fmtShortMoney(report.summary.totalActual),
    `${fmtPct(report.summary.overallRate)} achieved`,
    GREEN,
    [240, 253, 244]
  );

  kit.drawSummaryCard(
    MARGIN_X + (cardW + cardGap) * 2,
    curY,
    cardW,
    cardH,
    'Remaining Balance',
    fmtShortMoney(report.summary.totalBalance),
    `${report.rankedSEs.length} Sales Executives`,
    report.summary.totalBalance > 0 ? AMBER : GREEN,
    report.summary.totalBalance > 0 ? [255, 251, 235] : [240, 253, 244]
  );

  curY += cardH + 5.8;

  // Section 1: SE KPI Summary Table
  kit.drawSectionPillHeader(curY, '1. Sales Executives KPI Summary', `${report.rankedSEs.length} SEs`, NAVY);
  curY += 8.4;

  const seTableBody = report.rankedSEs.map((se) => [
    `#${se.rank}`,
    se.name,
    String(se.storeCount),
    fmtShortMoney(se.salesTarget),
    fmtShortMoney(se.salesActual),
    fmtShortMoney(se.salesBalance),
    fmtPct(se.salesRate),
    se.status.label,
  ]);

  const totalRowIdx = seTableBody.length;
  seTableBody.push([
    '-',
    'SE Team Total',
    String(report.summary.totalOutlets),
    fmtShortMoney(report.summary.totalTarget),
    fmtShortMoney(report.summary.totalActual),
    fmtShortMoney(report.summary.totalBalance),
    fmtPct(report.summary.overallRate),
    '',
  ]);

  renderTable(doc, {
    startY: curY,
    margin: { left: MARGIN_X, right: MARGIN_X },
    head: [['#', 'Sales Executive', 'Outlets', 'Target', 'Actual Sales', 'Balance', 'Sales %', 'Status']],
    body: seTableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6.6,
      cellPadding: 1.9,
      textColor: TEXT_DARK,
      lineColor: BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [30, 58, 108],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.3,
      halign: 'center',
      cellPadding: 2.1,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 34, fontStyle: 'bold' },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 27, halign: 'right' },
      4: { cellWidth: 27, halign: 'right', fontStyle: 'bold', textColor: NAVY },
      5: { cellWidth: 26, halign: 'right', textColor: AMBER },
      6: { cellWidth: 20, halign: 'right', fontStyle: 'bold', textColor: NAVY },
      7: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (data) => {
      if (data.section === 'body') {
        if (data.row.index === totalRowIdx) {
          data.cell.styles.fillColor = [238, 242, 255];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = NAVY;
        } else if (data.column.index === 7) {
          const se = report.rankedSEs[data.row.index];
          if (se) {
            data.cell.styles.textColor = se.status.color;
            data.cell.styles.fillColor = se.status.bg;
          }
        }
      }
    },
  });

  curY = doc.lastAutoTable.finalY + 5.8;

  // MTD Pace Check (3 columns x 3 rows, last single card centered)
  const pacingHeaderH = 5.6;
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, curY, CONTENT_WIDTH, pacingHeaderH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('MTD PACE CHECK', MARGIN_X + 3.2, curY + 3.8);

  const pacingRightLabel = kit.formatPacingHeaderLabel(report.pacing);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.0);
  doc.setTextColor(30, 58, 108);
  doc.text(
    fitTextToWidth(doc, pacingRightLabel, CONTENT_WIDTH - 55),
    MARGIN_X + CONTENT_WIDTH - 3.2,
    curY + 3.8,
    { align: 'right' }
  );

  curY += pacingHeaderH + 2.4;

  const paceCardH = 18.0;
  const paceGapY = 3.0;
  const totalCount = report.rankedSEs.length;

  report.rankedSEs.forEach((se, idx) => {
    const row = Math.floor(idx / 3);
    const col = idx % 3;
    const isLastRow = row === Math.floor((totalCount - 1) / 3);
    const itemsInRow = isLastRow ? totalCount - row * 3 : 3;

    // Center incomplete final row (e.g. 7th card centered cleanly)
    const rowWidth = itemsInRow * cardW + (itemsInRow - 1) * cardGap;
    const rowStartX = MARGIN_X + (CONTENT_WIDTH - rowWidth) / 2;
    const px = rowStartX + col * (cardW + cardGap);
    const py = curY + row * (paceCardH + paceGapY);

    kit.drawSingleMetricPaceCard({
      x: px,
      y: py,
      w: cardW,
      h: paceCardH,
      member: se,
      metricLabel: 'Sales',
      paceValue: se.salesPace,
      actualRate: se.salesRate,
      markerPct: report.pacing.elapsedPct,
    });
  });

  // PAGES 2 & 3: 2. SALES BREAKDOWN CARDS (5 per page, consistent height)
  const CARDS_PER_PAGE = 5;
  const seCardGap = 3.4;
  const seCardH = 47.5;

  for (let start = 0; start < report.rankedSEs.length; start += CARDS_PER_PAGE) {
    const slice = report.rankedSEs.slice(start, start + CARDS_PER_PAGE);
    curY = kit.addContinuationPage();
    const isCont = start > 0;
    kit.drawSectionPillHeader(
      curY,
      isCont ? '2. Sales Breakdown (Cont.)' : '2. Sales Breakdown',
      'Ranked by Sales %',
      NAVY
    );
    curY += 8.8;

    slice.forEach((se, idx) => {
      const rank = start + idx + 1;
      kit.drawCompactMemberCard({
        y: curY,
        h: seCardH,
        member: se,
        rank,
        countText: `${se.storeCount} ${se.storeCount === 1 ? 'Outlet' : 'Outlets'}`,
        rateLabel: 'SALES',
        rateValue: se.salesRate,
        barColor: NAVY,
        metrics: [
          { label: 'Target', value: fmtShortMoney(se.salesTarget) },
          { label: 'Actual', value: fmtShortMoney(se.salesActual), color: NAVY },
          { label: 'Balance', value: fmtShortMoney(se.salesBalance), color: se.salesBalance > 0 ? AMBER : GREEN },
        ],
        miniTitle: 'TOP 3 OUTLETS',
        miniTitleColor: NAVY,
        col2Label: 'Sales',
        col3Label: 'S vs T',
        miniRows: se.topStores.map((st) => ({
          name: st.store,
          col2: fmtShortMoney(st.sales),
          col2Color: NAVY,
          col3: st.salesPercent !== null ? fmtPct(st.salesPercent) : '-',
        })),
        emptyText: 'No sales recorded',
      });
      curY += seCardH + seCardGap;
    });
  }

  const pages = kit.applyFooters();
  const filename = `SE_Monthly_Report_${periodFileSlug}.pdf`;
  return { doc, team: 'SE', filename, pages };
}

// ===========================================================================
// PUBLIC ENTRYPOINTS
// ===========================================================================

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Generates and downloads all 3 separate PDF reports (AM, AR, SE) in one click.
 */
export async function generateMonthlyReportBundle({
  salesRows = [],
  seSalesRows = [],
  selectedMonth = '',
  monthLabel = '',
  paymentData = {},
  cnRows = [],
  currentUserEmail = '',
  skipSave = false,
}) {
  const now = new Date();
  const logoInfo = await loadImageData(wmdLogoUrl);

  const builtReports = [
    buildAmPdfDocument({
      salesRows,
      selectedMonth,
      monthLabel,
      paymentData,
      cnRows,
      now,
      logoInfo,
      currentUserEmail,
    }),
    buildArPdfDocument({
      selectedMonth,
      monthLabel,
      paymentData,
      cnRows,
      now,
      logoInfo,
      currentUserEmail,
    }),
    buildSePdfDocument({
      seSalesRows,
      selectedMonth,
      monthLabel,
      now,
      logoInfo,
      currentUserEmail,
    }),
  ];

  if (!skipSave) {
    for (let i = 0; i < builtReports.length; i++) {
      builtReports[i].doc.save(builtReports[i].filename);
      if (i < builtReports.length - 1) {
        await delay(350);
      }
    }
  }

  return {
    success: true,
    files: builtReports.map(({ team, filename, pages }) => ({ team, filename, pages })),
  };
}

/**
 * Backward-compatible single-report helper (generates AM report).
 */
export async function generateExecutivePdfReport({
  salesRows = [],
  selectedMonth = '',
  monthLabel = '',
  paymentData = {},
  cnRows = [],
  currentUserEmail = '',
}) {
  const now = new Date();
  const logoInfo = await loadImageData(wmdLogoUrl);
  const built = buildAmPdfDocument({
    salesRows,
    selectedMonth,
    monthLabel,
    paymentData,
    cnRows,
    now,
    logoInfo,
    currentUserEmail,
  });
  built.doc.save(built.filename);
  return {
    success: true,
    filename: built.filename,
    pages: built.pages,
  };
}
