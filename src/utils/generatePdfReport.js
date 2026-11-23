// src/utils/generatePdfReport.js
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import wmdLogoUrl from '../assets/wmd-logo.jpg';
import { formatCurrency, normalizeMonth } from './fetchSheet';

// Only these Account Managers appear in the KPI sections (Director excluded)
export const REPORT_ACCOUNT_MANAGERS = ['LINDA', 'KAVITA', 'SHAKTI'];

const AM_THEMES = {
  LINDA: {
    displayName: 'Linda',
    accent: [217, 119, 6],      // Warm amber
    softBg: [254, 243, 199],    // Soft peach/amber
    border: [252, 211, 77],
  },
  KAVITA: {
    displayName: 'Kavita',
    accent: [2, 132, 199],      // Sky blue
    softBg: [224, 242, 254],    // Soft sky
    border: [125, 211, 252],
  },
  SHAKTI: {
    displayName: 'Shakti',
    accent: [5, 150, 105],      // Emerald mint
    softBg: [209, 250, 229],    // Soft mint
    border: [110, 231, 183],
  },
};

function renderTable(doc, options) {
  if (typeof autoTable !== 'function') {
    throw new Error('PDF table generator could not be initialized');
  }
  autoTable(doc, options);
}

function loadImageData(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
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

function getKpiStatus(avgKpi) {
  if (avgKpi === null || isNaN(avgKpi)) return { label: 'No Data', color: [100, 116, 139], bg: [241, 245, 249] };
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

/**
 * Computes how much of the selected report month has elapsed as of referenceDate.
 * - Current month: calendar day / total days in month
 * - Past month: 100% elapsed (month completed)
 * - Future month: 0% elapsed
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
      summaryText: `Day ${elapsedDays} of ${totalDays} (${elapsedPct.toFixed(1)}% Elapsed)`,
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
      summaryText: `Month Completed (${totalDays}/${totalDays} Days • 100.0% Elapsed)`,
    };
  }

  if (reportYear > nowYear || (reportYear === nowYear && reportMonthIdx > nowMonthIdx)) {
    return {
      mode: 'future',
      elapsedDays: 0,
      totalDays,
      elapsedPct: 0,
      summaryText: `Upcoming Month (0/${totalDays} Days • 0.0% Elapsed)`,
    };
  }

  const elapsedDays = Math.min(now.getDate(), totalDays);
  const elapsedPct = (elapsedDays / totalDays) * 100;
  return {
    mode: 'current',
    elapsedDays,
    totalDays,
    elapsedPct,
    summaryText: `Day ${elapsedDays} of ${totalDays} (${elapsedPct.toFixed(1)}% Elapsed)`,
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

/**
 * Computes overall company totals (including Director) and
 * per-AM KPI profiles strictly for Linda, Kavita, and Shakti.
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
  const monthSalesRows = targetCode && targetCode !== 'ALL'
    ? salesRows.filter((r) => normalizeMonth(r.month) === targetCode)
    : salesRows;

  // 1. Overall Company Sales Totals (INCLUDES Director & all outlets)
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

  // 2. Overall Company Collection Totals (INCLUDES Director & all customers)
  const paymentRows = paymentData?.rows || [];
  const paymentPics = paymentData?.picList || [];
  const paymentSummary = paymentData?.summary || {};

  const overallCollTarget = paymentSummary.totalTarget ?? 0;
  const overallCollCollected = paymentSummary.totalCollected ?? 0;
  const overallCollPending = paymentSummary.totalPending ?? 0;
  const overallCollRate = paymentSummary.overallCollectionRate ?? null;
  const overallCustomerCount = paymentSummary.totalCustomers ?? paymentRows.length;

  // 3. Per-Account Manager KPI Profiles (ONLY Linda, Kavita, Shakti — Director excluded)
  const amProfiles = REPORT_ACCOUNT_MANAGERS.map((amKey) => {
    const theme = AM_THEMES[amKey];

    // Sales rows for this AM
    const amSalesRows = monthSalesRows.filter(
      (r) => String(r.person || '').trim().toUpperCase() === amKey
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

    // Collection rows & PIC summary for this AM
    const amPaymentRows = paymentRows.filter(
      (r) => String(r.person || '').trim().toUpperCase() === amKey
    );
    const matchedPic = paymentPics.find(
      (p) => String(p.name || '').trim().toUpperCase() === amKey
    );

    let collTarget = 0;
    let collCollected = 0;
    let collPending = 0;
    let customerCount = amPaymentRows.length;

    if (matchedPic) {
      collTarget = matchedPic.target ?? 0;
      collCollected = matchedPic.collected ?? 0;
      collPending = matchedPic.pending ?? 0;
      customerCount = matchedPic.customerCount ?? amPaymentRows.length;
    } else {
      amPaymentRows.forEach((r) => {
        if (r.target) collTarget += r.target;
        if (r.collected) collCollected += r.collected;
        if (r.pending) collPending += r.pending;
      });
    }

    const effectivePending =
      collPending > 0 ? collPending : Math.max(0, collTarget - collCollected);
    const collBasis = collTarget > 0 ? collTarget : collCollected + effectivePending;
    const collectionRate = collBasis > 0 ? (collCollected / collBasis) * 100 : 0;

    const topPending = [...amPaymentRows]
      .filter((r) => r.pending !== null && r.pending > 0)
      .sort((a, b) => (b.pending || 0) - (a.pending || 0))
      .slice(0, 3);

    const avgKpi = (salesRate + collectionRate) / 2;

    // Month-to-Date (MTD) Pacing metrics (scaled to how much of the month has elapsed)
    const elapsedPct = pacing.elapsedPct;
    const expectedSalesToDate = salesTarget * (elapsedPct / 100);
    const expectedCollToDate = collBasis * (elapsedPct / 100);
    const salesPace =
      elapsedPct > 0 && salesTarget > 0
        ? (salesRate / elapsedPct) * 100
        : null;
    const collectionPace =
      elapsedPct > 0 && collBasis > 0
        ? (collectionRate / elapsedPct) * 100
        : null;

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
      status: getKpiStatus(avgKpi),
      expectedSalesToDate,
      expectedCollToDate,
      salesPace,
      collectionPace,
      avgPace,
      paceStatus: getPaceStatus(avgPace),
    };
  });

  // Rank AMs by Avg KPI descending
  const rankedAMs = [...amProfiles]
    .sort((a, b) => b.avgKpi - a.avgKpi || a.name.localeCompare(b.name))
    .map((am, idx) => ({ ...am, rank: idx + 1 }));

  // AM Team Subtotal (Linda + Kavita + Shakti)
  const amSubSalesTarget = rankedAMs.reduce((s, a) => s + a.salesTarget, 0);
  const amSubSalesActual = rankedAMs.reduce((s, a) => s + a.salesActual, 0);
  const amSubSalesRate = amSubSalesTarget > 0 ? (amSubSalesActual / amSubSalesTarget) * 100 : 0;
  const amSubCollTarget = rankedAMs.reduce((s, a) => s + a.collTarget, 0);
  const amSubCollCollected = rankedAMs.reduce((s, a) => s + a.collCollected, 0);
  const amSubCollPending = rankedAMs.reduce((s, a) => s + a.collPending, 0);
  const amSubCollBasis = amSubCollTarget > 0 ? amSubCollTarget : amSubCollCollected + amSubCollPending;
  const amSubCollRate = amSubCollBasis > 0 ? (amSubCollCollected / amSubCollBasis) * 100 : 0;
  const amSubAvgKpi = (amSubSalesRate + amSubCollRate) / 2;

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

export async function generateExecutivePdfReport({
  salesRows = [],
  selectedMonth = '',
  monthLabel = '',
  paymentData = {},
  currentUserEmail = '',
}) {
  const now = new Date();
  const report = computeMonthlyReportData({
    salesRows,
    monthCode: selectedMonth,
    monthLabel,
    paymentData,
    referenceDate: now,
  });

  const periodDisplay = (monthLabel || `${selectedMonth} ${now.getFullYear()}`).trim();
  const periodFileSlug = periodDisplay.toUpperCase().replace(/[^A-Z0-9]+/g, '_');

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 13;
  const contentWidth = pageWidth - marginX * 2; // 184mm

  const logoInfo = await loadImageData(wmdLogoUrl);

  const dateFormatted = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Palette
  const NAVY = [11, 45, 97];
  const GOLD = [251, 229, 70];
  const GREEN = [22, 101, 52];
  const AMBER = [180, 83, 9];
  const RED = [185, 28, 28];
  const TEXT_DARK = [15, 23, 42];
  const TEXT_MUTED = [100, 116, 139];
  const CARD_BG = [248, 250, 252];
  const BORDER = [226, 232, 240];

  // Helpers
  const drawSummaryCard = (x, y, w, h, label, value, sub, accentColor, softBg = CARD_BG) => {
    const padX = 3.2;
    const innerW = w - padX * 2;

    doc.setFillColor(softBg[0], softBg[1], softBg[2]);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, w, h, 2.2, 2.2, 'FD');

    // Top accent strip inside card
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
    doc.roundedRect(marginX, y, contentWidth, 6.8, 1.8, 1.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(title.toUpperCase(), marginX + 3.5, y + 4.6);

    if (rightBadge) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(GOLD[0], GOLD[1], GOLD[2]);
      doc.text(String(rightBadge), marginX + contentWidth - 3.5, y + 4.6, { align: 'right' });
    }
  };

  const drawProgressBar = (x, y, w, h, pct, fillColor) => {
    const clamped = Math.max(0, Math.min(100, pct || 0));
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(x, y, w, h, h / 2, h / 2, 'F');
    if (clamped > 0) {
      const fillW = Math.max(h, (clamped / 100) * w);
      doc.setFillColor(fillColor[0], fillColor[1], fillColor[2]);
      doc.roundedRect(x, y, Math.min(w, fillW), h, h / 2, h / 2, 'F');
    }
  };

  // Reusable AM breakdown card (supports dynamic card height so Page 1 & Page 2 both breathe)
  const drawCompactAmCard = ({
    y,
    h = 41.5,
    am,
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
    const x = marginX;
    const { accent, softBg, border } = am.theme;

    // Outer card shell
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.32);
    doc.roundedRect(x, y, contentWidth, h, 2.6, 2.6, 'FD');

    // Soft pastel header strip (8.6mm)
    const headerH = 8.6;
    doc.setFillColor(softBg[0], softBg[1], softBg[2]);
    doc.roundedRect(x + 0.3, y + 0.3, contentWidth - 0.6, headerH, 2.3, 2.3, 'F');
    doc.rect(x + 0.3, y + headerH - 3.1, contentWidth - 0.6, 3.4, 'F');

    // Rank pill
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.roundedRect(x + 2.8, y + 1.6, 8.5, 5.4, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(255, 255, 255);
    doc.text(`#${rank}`, x + 7.05, y + 5.3, { align: 'center' });

    // Manager Name & count
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(am.name.toUpperCase(), x + 13.5, y + 5.7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(countText, x + 36, y + 5.6);

    // Rate pill on right
    const pillStr = `${rateLabel}: ${fmtPct(rateValue)}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    const pillW = doc.getTextWidth(pillStr) + 6.5;
    const pillX = x + contentWidth - pillW - 2.8;
    doc.setFillColor(barColor[0], barColor[1], barColor[2]);
    doc.roundedRect(pillX, y + 1.7, pillW, 5.2, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.text(pillStr, pillX + pillW / 2, y + 5.2, { align: 'center' });

    // Body: Left KPI summary (75mm) | Right mini-table (~98.6mm)
    const bodyY = y + headerH + 2.2;
    const bodyH = h - headerH - 4.4;
    const leftX = x + 3.2;
    const leftW = 75;
    const rightX = leftX + leftW + 4;
    const rightW = contentWidth - 6.4 - leftW - 4;

    // Left: Progress bar + 3 metrics
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.2);
    doc.roundedRect(leftX, bodyY, leftW, bodyH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('PROGRESS', leftX + 3.0, bodyY + 4.8);
    doc.setFontSize(7.8);
    doc.setTextColor(barColor[0], barColor[1], barColor[2]);
    doc.text(fmtPct(rateValue), leftX + leftW - 3.0, bodyY + 4.8, { align: 'right' });

    drawProgressBar(leftX + 3.0, bodyY + 7.0, leftW - 6.0, 2.8, rateValue, barColor);

    const mColW = (leftW - 6.0) / 3;
    const metricLabelY = bodyY + bodyH - 8.6;
    const metricValY = bodyY + bodyH - 3.8;

    metrics.forEach((m, idx) => {
      const mx = leftX + 3.0 + idx * mColW;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.7);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(m.label, mx, metricLabelY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      const c = m.color || TEXT_DARK;
      doc.setTextColor(c[0], c[1], c[2]);
      doc.text(fitTextToWidth(doc, m.value, mColW - 1.5), mx, metricValY);
    });

    // Right: Top 3 Mini-Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(miniTitleColor[0], miniTitleColor[1], miniTitleColor[2]);
    doc.text(miniTitle, rightX, bodyY + 2.4);

    const tblY = bodyY + 4.0;
    const tblHeaderH = 4.8;
    const rowH = (bodyH - 4.0 - tblHeaderH) / 3;

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.18);
    doc.roundedRect(rightX, tblY, rightW, tblHeaderH, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Name', rightX + 2.4, tblY + 3.3);
    doc.text(col2Label, rightX + rightW - 21, tblY + 3.3, { align: 'right' });
    doc.text(col3Label, rightX + rightW - 2.4, tblY + 3.3, { align: 'right' });

    if (miniRows.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(6.3);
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
        doc.setFontSize(6.2);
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

  // =========================================================================
  // PAGE 1: COMPANY SUMMARY, AM KPI TABLE & AM SALES BREAKDOWN
  // =========================================================================
  doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.rect(0, 0, pageWidth, 3.2, 'F');
  doc.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
  doc.rect(0, 3.2, pageWidth, 0.9, 'F');

  let curY = 8.5;

  // Logo on right (sized before title so they never touch)
  let logoW = 0;
  const logoH = 11.5;
  if (logoInfo?.dataUrl) {
    logoW = Math.min(42, logoH * (logoInfo.aspectRatio || 1.8));
    try {
      doc.addImage(logoInfo.dataUrl, 'JPEG', marginX + contentWidth - logoW, curY - 1, logoW, logoH);
    } catch {
      logoW = 0;
    }
  }
  const headerMaxW = contentWidth - (logoW > 0 ? logoW + 4 : 0);

  // Title & Period Pill
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.2);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text(
    fitTextToWidth(doc, 'SALES & COLLECTION MONTHLY PERFORMANCE REPORT', headerMaxW),
    marginX,
    curY + 3.5
  );

  // Gold period pill
  const pillText = periodDisplay.toUpperCase();
  doc.setFontSize(7.1);
  const pillW = doc.getTextWidth(pillText) + 7;
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(252, 211, 77);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, curY + 5.8, pillW, 5.2, 2.4, 2.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(146, 64, 14);
  doc.text(pillText, marginX + 3.5, curY + 9.4);

  // Metadata beside pill
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text(
    `Generated: ${dateFormatted}, ${timeFormatted}`,
    marginX + pillW + 3.5,
    curY + 9.4
  );

  curY += 14.5;

  // Divider line
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.25);
  doc.line(marginX, curY, marginX + contentWidth, curY);
  curY += 3.8;

  // OVERALL COMPANY SUMMARY (3 Evenly Spaced Cards — Online Removed)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.3);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('OVERALL COMPANY SUMMARY', marginX, curY + 2.2);
  curY += 4.4;

  const cardGap = 3.5;
  const cardW = (contentWidth - cardGap * 2) / 3; // ~59mm per card
  const cardH = 18.0;

  drawSummaryCard(
    marginX,
    curY,
    cardW,
    cardH,
    'Total Sales',
    fmtShortMoney(report.overall.salesActual),
    report.overall.salesRate !== null
      ? `${fmtPct(report.overall.salesRate)} of ${fmtShortMoney(report.overall.salesTarget)} target`
      : `${report.overall.storeCount} outlets`,
    NAVY,
    [241, 245, 255]
  );

  drawSummaryCard(
    marginX + (cardW + cardGap),
    curY,
    cardW,
    cardH,
    'Total Collected',
    fmtShortMoney(report.overall.collCollected),
    report.overall.collRate !== null
      ? `${fmtPct(report.overall.collRate)} of ${fmtShortMoney(report.overall.collTarget)} target`
      : `${report.overall.customerCount} accounts`,
    GREEN,
    [240, 253, 244]
  );

  drawSummaryCard(
    marginX + (cardW + cardGap) * 2,
    curY,
    cardW,
    cardH,
    'Total Pending',
    fmtShortMoney(report.overall.collPending),
    `${report.overall.customerCount} total accounts`,
    report.overall.collPending > 0 ? RED : GREEN,
    report.overall.collPending > 0 ? [254, 242, 242] : [240, 253, 244]
  );

  curY += cardH + 2.8;

  // Compact Sales Target Gap Strip
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, curY, contentWidth, 6.4, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('REMAINING SALES TARGET BALANCE', marginX + 3.5, curY + 4.3);

  doc.setFontSize(7.4);
  doc.setTextColor(report.overall.salesBalance > 0 ? AMBER[0] : GREEN[0], report.overall.salesBalance > 0 ? AMBER[1] : GREEN[1], report.overall.salesBalance > 0 ? AMBER[2] : GREEN[2]);
  doc.text(
    `${fmtShortMoney(report.overall.salesBalance)}  (${report.overall.storeCount} Outlets)`,
    marginX + contentWidth - 3.5,
    curY + 4.3,
    { align: 'right' }
  );

  curY += 10.5;

  // =========================================================================
  // SECTION 1: ACCOUNT MANAGERS KPI SUMMARY (LINDA, KAVITA, SHAKTI ONLY)
  // =========================================================================
  drawSectionPillHeader(
    curY,
    '1. Account Managers KPI Summary',
    'Linda, Kavita & Shakti',
    NAVY
  );
  curY += 8.6;

  const amTableHead = [[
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
  ]];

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

  // Add AM Team Subtotal row
  amTableBody.push([
    '-',
    'AM Team Subtotal',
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
    margin: { left: marginX, right: marginX },
    head: amTableHead,
    body: amTableBody,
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
      0: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 25, fontStyle: 'bold' },
      2: { cellWidth: 19, halign: 'right' },
      3: { cellWidth: 19, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 12, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 19, halign: 'right' },
      6: { cellWidth: 19, halign: 'right', fontStyle: 'bold', textColor: GREEN },
      7: { cellWidth: 18, halign: 'right', textColor: RED },
      8: { cellWidth: 12, halign: 'right', fontStyle: 'bold' },
      9: { cellWidth: 14, halign: 'right', fontStyle: 'bold', textColor: NAVY },
      10: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const isSubtotal = data.row.index === amTableBody.length - 1;
        if (isSubtotal) {
          data.cell.styles.fillColor = [238, 242, 255];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = NAVY;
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

  curY = doc.lastAutoTable.finalY + 4.2;

  // =========================================================================
  // MONTH-TO-DATE (MTD) PACING CHECK — LINDA, KAVITA & SHAKTI
  // Compares actual % achieved vs. how much of the month has elapsed today.
  // =========================================================================
  const pacingHeaderH = 5.8;
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, curY, contentWidth, pacingHeaderH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('MONTH-TO-DATE PACE CHECK  •  LINDA, KAVITA & SHAKTI', marginX + 3.2, curY + 3.9);

  const pacingRightLabel =
    report.pacing.elapsedPct > 0
      ? `${report.pacing.summaryText}  •  100% Pace = ${report.pacing.elapsedPct.toFixed(1)}% Target`
      : report.pacing.summaryText;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.1);
  doc.setTextColor(30, 58, 108);
  doc.text(
    fitTextToWidth(doc, pacingRightLabel, contentWidth - 88),
    marginX + contentWidth - 3.2,
    curY + 3.9,
    { align: 'right' }
  );

  curY += pacingHeaderH + 1.8;

  const paceCardGap = 3.5;
  const paceCardW = (contentWidth - paceCardGap * 2) / 3; // ~59mm
  const paceCardH = 26.2;

  report.rankedAMs.forEach((am, idx) => {
    const px = marginX + idx * (paceCardW + paceCardGap);
    const { accent, border } = am.theme;

    // Card shell
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.28);
    doc.roundedRect(px, curY, paceCardW, paceCardH, 2.0, 2.0, 'FD');

    // Left vertical accent bar
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.roundedRect(px + 0.3, curY + 0.3, 1.8, paceCardH - 0.6, 0.9, 0.9, 'F');

    const innerLeft = px + 4.0;
    const innerRight = px + paceCardW - 2.8;
    const innerW = innerRight - innerLeft;

    // Row 1: AM Name + Pace Status Pill
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(am.name.toUpperCase(), innerLeft, curY + 5.0);

    const statusLabel = am.paceStatus.label;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.7);
    const statusPillW = doc.getTextWidth(statusLabel) + 4.4;
    const statusPillX = innerRight - statusPillW;
    doc.setFillColor(am.paceStatus.bg[0], am.paceStatus.bg[1], am.paceStatus.bg[2]);
    doc.roundedRect(statusPillX, curY + 1.7, statusPillW, 4.2, 1.4, 1.4, 'F');
    doc.setTextColor(am.paceStatus.color[0], am.paceStatus.color[1], am.paceStatus.color[2]);
    doc.text(statusLabel, statusPillX + statusPillW / 2, curY + 4.5, { align: 'center' });

    // Row 2: Sales Pace
    const salesPaceColor =
      am.salesPace === null
        ? TEXT_MUTED
        : am.salesPace >= 95
          ? GREEN
          : am.salesPace >= 75
            ? AMBER
            : RED;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.7);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Sales Pace', innerLeft, curY + 10.1);

    const salesPaceText =
      am.salesPace !== null
        ? `${fmtPct(am.salesPace)}  (${fmtPct(am.salesRate)} act.)`
        : '-';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(salesPaceColor[0], salesPaceColor[1], salesPaceColor[2]);
    doc.text(fitTextToWidth(doc, salesPaceText, innerW - 14), innerRight, curY + 10.1, { align: 'right' });

    drawProgressBar(innerLeft, curY + 11.4, innerW, 2.0, am.salesPace ?? 0, salesPaceColor);

    // Row 3: Collection Pace
    const collPaceColor =
      am.collectionPace === null
        ? TEXT_MUTED
        : am.collectionPace >= 95
          ? GREEN
          : am.collectionPace >= 75
            ? AMBER
            : RED;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.7);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Coll. Pace', innerLeft, curY + 17.4);

    const collPaceText =
      am.collectionPace !== null
        ? `${fmtPct(am.collectionPace)}  (${fmtPct(am.collectionRate)} act.)`
        : '-';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(collPaceColor[0], collPaceColor[1], collPaceColor[2]);
    doc.text(fitTextToWidth(doc, collPaceText, innerW - 14), innerRight, curY + 17.4, { align: 'right' });

    drawProgressBar(innerLeft, curY + 18.7, innerW, 2.0, am.collectionPace ?? 0, collPaceColor);

    // Footer row: Avg Pace
    doc.setDrawColor(238, 242, 247);
    doc.setLineWidth(0.18);
    doc.line(innerLeft, curY + 21.8, innerRight, curY + 21.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.6);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Avg MTD Pace', innerLeft, curY + 24.7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(fmtPct(am.avgPace), innerRight, curY + 24.7, { align: 'right' });
  });

  curY += paceCardH + 4.8;

  // =========================================================================
  // SECTION 2: ACCOUNT MANAGERS — SALES BREAKDOWN (FITS CLEANLY ON PAGE 1)
  // =========================================================================
  drawSectionPillHeader(
    curY,
    '2. Account Managers — Sales Breakdown',
    'Linda, Kavita & Shakti (Ranked by Sales %)',
    NAVY
  );
  curY += 8.4;

  const salesRankedAMs = [...report.rankedAMs].sort(
    (a, b) => b.salesRate - a.salesRate || a.name.localeCompare(b.name)
  );

  // Dynamically size card height to evenly fill remaining Page 1 space down to footer
  const page1BottomTarget = pageHeight - 15;
  const page1AvailH = page1BottomTarget - curY;
  const page1CardGap = 2.8;
  const page1CardH = Math.min(43, (page1AvailH - page1CardGap * 2) / 3);

  salesRankedAMs.forEach((am, idx) => {
    drawCompactAmCard({
      y: curY,
      h: page1CardH,
      am,
      rank: idx + 1,
      countText: `${am.storeCount} Outlets Managed`,
      rateLabel: 'SALES',
      rateValue: am.salesRate,
      barColor: NAVY,
      metrics: [
        { label: 'Target', value: fmtShortMoney(am.salesTarget) },
        { label: 'Actual Sales', value: fmtShortMoney(am.salesActual), color: NAVY },
        { label: 'Balance', value: fmtShortMoney(am.salesBalance), color: am.salesBalance > 0 ? AMBER : GREEN },
      ],
      miniTitle: 'TOP 3 STORES (SALES)',
      miniTitleColor: NAVY,
      col2Label: 'Sales',
      col3Label: 'S vs T',
      miniRows: am.topStores.map((st) => ({
        name: st.store,
        col2: fmtShortMoney(st.sales),
        col2Color: NAVY,
        col3: st.salesPercent !== null ? fmtPct(st.salesPercent) : '-',
      })),
      emptyText: 'No store sales recorded',
    });
    curY += page1CardH + page1CardGap;
  });

  // =========================================================================
  // PAGE 2: ACCOUNT MANAGERS — COLLECTION BREAKDOWN (LINDA, KAVITA, SHAKTI)
  // =========================================================================
  doc.addPage();

  // Running Header
  doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.rect(0, 0, pageWidth, 2.5, 'F');
  doc.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
  doc.rect(0, 2.5, pageWidth, 0.7, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('SALES & COLLECTION MONTHLY PERFORMANCE REPORT', marginX, 7.6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text(`${periodDisplay}`, marginX + contentWidth, 7.6, { align: 'right' });

  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.25);
  doc.line(marginX, 9.8, marginX + contentWidth, 9.8);

  // -------------------------------------------------------------------------
  // SECTION 3: ACCOUNT MANAGERS — COLLECTION BREAKDOWN (RANKED BY COLL. %)
  // -------------------------------------------------------------------------
  curY = 13.0;
  drawSectionPillHeader(
    curY,
    '3. Account Managers — Collection Breakdown',
    'Linda, Kavita & Shakti (Ranked by Collection %)',
    GREEN
  );
  curY += 9.5;

  const collectionRankedAMs = [...report.rankedAMs].sort(
    (a, b) => b.collectionRate - a.collectionRate || a.name.localeCompare(b.name)
  );

  // Generous, evenly spaced 46mm cards on Page 2
  const page2CardH = 46.0;
  const page2CardGap = 4.5;

  collectionRankedAMs.forEach((am, idx) => {
    drawCompactAmCard({
      y: curY,
      h: page2CardH,
      am,
      rank: idx + 1,
      countText: `${am.customerCount} Customer Accounts`,
      rateLabel: 'COLLECTION',
      rateValue: am.collectionRate,
      barColor: GREEN,
      metrics: [
        { label: 'Target', value: fmtShortMoney(am.collTarget) },
        { label: 'Collected', value: fmtShortMoney(am.collCollected), color: GREEN },
        { label: 'Pending', value: fmtShortMoney(am.collPending), color: am.collPending > 0 ? RED : GREEN },
      ],
      miniTitle: 'TOP 3 PENDING ACCOUNTS',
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
    curY += page2CardH + page2CardGap;
  });

  // =========================================================================
  // GLOBAL PAGE FOOTERS
  // =========================================================================
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageHeight - 10, marginX + contentWidth, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    const footerLeft = `Sales & Collection Monthly Performance Report  •  ${periodDisplay}  •  Generated by ${currentUserEmail || 'Admin'}`;
    doc.text(
      fitTextToWidth(doc, footerLeft, contentWidth - 25),
      marginX,
      pageHeight - 6.2
    );
    doc.text(`Page ${i} of ${totalPages}`, marginX + contentWidth, pageHeight - 6.2, { align: 'right' });
  }

  const filename = `Sales&Col_Monthly_Report_${periodFileSlug}.pdf`;
  doc.save(filename);

  return {
    success: true,
    filename,
    pages: totalPages,
  };
}