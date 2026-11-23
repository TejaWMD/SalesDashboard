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

function truncateText(text, maxLen = 24) {
  const str = String(text || '').trim();
  if (str.length <= maxLen) return str;
  return `${str.slice(0, maxLen - 1)}...`;
}

function getKpiStatus(avgKpi) {
  if (avgKpi === null || isNaN(avgKpi)) return { label: 'No Data', color: [100, 116, 139], bg: [241, 245, 249] };
  if (avgKpi >= 90) return { label: 'Excellent', color: [22, 101, 52], bg: [220, 252, 231] };
  if (avgKpi >= 70) return { label: 'On Track', color: [3, 105, 161], bg: [224, 242, 254] };
  if (avgKpi >= 40) return { label: 'In Progress', color: [180, 83, 9], bg: [254, 243, 199] };
  return { label: 'Needs Push', color: [153, 27, 27], bg: [254, 226, 226] };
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
  paymentData = {},
  onlineData = {},
}) {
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

  // 3. Online E-Commerce (Standalone — not under any Account Manager)
  const online = {
    shopeeTotal: onlineData?.shopeeTotal ?? 0,
    tiktokTotal: onlineData?.tiktokTotal ?? 0,
    totalSales: onlineData?.totalSales ?? 0,
    shopeePercent: onlineData?.shopeePercent ?? 0,
    tiktokPercent: onlineData?.tiktokPercent ?? 0,
    activeDaysCount: onlineData?.activeDaysCount ?? 0,
    dailyAverage: onlineData?.dailyAverage ?? 0,
    peakDay: onlineData?.peakDay || null,
    topDays: [...(onlineData?.dailyRecords || [])]
      .sort((a, b) => (b.total || 0) - (a.total || 0))
      .slice(0, 5),
  };

  // 4. Per-Account Manager KPI Profiles (ONLY Linda, Kavita, Shakti — Director excluded)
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
    overall: {
      salesTarget: hasOverallSalesTarget ? overallSalesTarget : 0,
      salesActual: hasOverallSalesActual ? overallSalesActual : 0,
      salesRate: overallSalesRate,
      storeCount: monthSalesRows.length,
      collTarget: overallCollTarget,
      collCollected: overallCollCollected,
      collPending: overallCollPending,
      collRate: overallCollRate,
      customerCount: overallCustomerCount,
      combinedRevenue: overallSalesActual + online.totalSales,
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
    online,
  };
}

export async function generateExecutivePdfReport({
  salesRows = [],
  selectedMonth = '',
  monthLabel = '',
  paymentData = {},
  onlineData = {},
  currentUserEmail = '',
  dataAvailability = { hasSales: true, hasCollection: true, hasOnline: true },
}) {
  const report = computeMonthlyReportData({
    salesRows,
    monthCode: selectedMonth,
    paymentData,
    onlineData,
  });

  const periodDisplay = (monthLabel || `${selectedMonth} ${new Date().getFullYear()}`).trim();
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

  const now = new Date();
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
  const TEAL = [13, 148, 136];
  const GREEN = [22, 101, 52];
  const RED = [185, 28, 28];
  const TEXT_DARK = [15, 23, 42];
  const TEXT_MUTED = [100, 116, 139];
  const CARD_BG = [248, 250, 252];
  const BORDER = [226, 232, 240];

  // Helpers
  const drawSummaryCard = (x, y, w, h, label, value, sub, accentColor, softBg = CARD_BG) => {
    doc.setFillColor(softBg[0], softBg[1], softBg[2]);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, w, h, 2.2, 2.2, 'FD');

    // Cute top accent strip inside card
    doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.roundedRect(x + 2.5, y + 2.2, 10, 1.3, 0.6, 0.6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(label.toUpperCase(), x + 2.5, y + 6.4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.text(String(value), x + 2.5, y + 11.2);

    if (sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(String(sub), x + 2.5, y + 14.8);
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

  // =========================================================================
  // PAGE 1: EXECUTIVE SUMMARY, AM KPI TABLE & ONLINE STANDALONE
  // =========================================================================
  doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.rect(0, 0, pageWidth, 3.2, 'F');
  doc.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
  doc.rect(0, 3.2, pageWidth, 0.9, 'F');

  let curY = 8.5;

  // Title & Period Pill
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('SALES & COLLECTION MONTHLY PERFORMANCE REPORT', marginX, curY + 3.5);

  // Cute gold period pill
  const pillText = periodDisplay.toUpperCase();
  doc.setFontSize(7.2);
  const pillW = doc.getTextWidth(pillText) + 7;
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(252, 211, 77);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, curY + 5.8, pillW, 5.2, 2.4, 2.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(146, 64, 14);
  doc.text(pillText, marginX + 3.5, curY + 9.4);

  // Compact metadata right beside pill
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text(`Generated: ${dateFormatted}, ${timeFormatted}`,
    marginX + pillW + 3.5,
    curY + 9.4
  );

  // Logo on right
  if (logoInfo?.dataUrl) {
    const logoH = 11.5;
    const logoW = logoH * (logoInfo.aspectRatio || 1.8);
    try {
      doc.addImage(logoInfo.dataUrl, 'JPEG', marginX + contentWidth - logoW, curY - 1, logoW, logoH);
    } catch {
      // ignore logo render error
    }
  }

  curY += 14.5;

  // Divider line
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.25);
  doc.line(marginX, curY, marginX + contentWidth, curY);
  curY += 3.5;

  // OVERALL COMPANY SUMMARY (INCLUDES DIRECTOR)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('OVERALL COMPANY SUMMARY', marginX, curY + 2.2);

  curY += 4.2;

  const cardGap = 2.6;
  const cardW = (contentWidth - cardGap * 3) / 4;
  const cardH = 16.5;

  drawSummaryCard(
    marginX,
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

  drawSummaryCard(
    marginX + (cardW + cardGap),
    curY,
    cardW,
    cardH,
    'Total Collected',
    fmtShortMoney(report.overall.collCollected),
    report.overall.collRate !== null
      ? `${fmtPct(report.overall.collRate)} collected`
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
    [254, 242, 242]
  );

  drawSummaryCard(
    marginX + (cardW + cardGap) * 3,
    curY,
    cardW,
    cardH,
    'Online Sales',
    fmtShortMoney(report.online.totalSales),
    `Shopee ${report.online.shopeePercent.toFixed(0)}% | TikTok ${report.online.tiktokPercent.toFixed(0)}%`,
    TEAL,
    [240, 253, 250]
  );

  curY += cardH + 2.5;

  // Compact Combined Revenue Strip
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, curY, contentWidth, 6, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  doc.text('COMBINED COMMERCIAL REVENUE (ALL SALES + ONLINE)', marginX + 3.5, curY + 4);
  doc.setFontSize(8);
  doc.text(fmtShortMoney(report.overall.combinedRevenue), marginX + contentWidth - 3.5, curY + 4, { align: 'right' });

  curY += 10;

  // =========================================================================
  // SECTION 1: ACCOUNT MANAGERS KPI SUMMARY (LINDA, KAVITA, SHAKTI ONLY)
  // =========================================================================
  drawSectionPillHeader(
    curY,
    '1. Account Managers KPI Summary',
    'Linda, Kavita & Shakti',
    NAVY
  );
  curY += 8.5;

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
      fontSize: 6.5,
      cellPadding: 1.7,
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

  curY = doc.lastAutoTable.finalY + 9;

  // =========================================================================
  // SECTION 2: ONLINE E-COMMERCE PERFORMANCE (STANDALONE)
  // =========================================================================
  drawSectionPillHeader(
    curY,
    '2. Online E-Commerce Performance',
    'Standalone',
    TEAL
  );
  curY += 8.5;

  if (!dataAvailability.hasOnline && report.online.totalSales === 0) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(252, 211, 77);
    doc.roundedRect(marginX, curY, contentWidth, 10, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(146, 64, 14);
    doc.text(`No Online E-Commerce data available for ${periodDisplay}.`, marginX + 4, curY + 6.2);
  } else {
    const oCardH = 15.5;
    drawSummaryCard(
      marginX,
      curY,
      cardW,
      oCardH,
      'Total Online',
      fmtShortMoney(report.online.totalSales),
      'Shopee + TikTok Shop',
      TEAL,
      [240, 253, 250]
    );
    drawSummaryCard(
      marginX + (cardW + cardGap),
      curY,
      cardW,
      oCardH,
      'Daily Average',
      fmtShortMoney(report.online.dailyAverage),
      `${report.online.activeDaysCount} active days`,
      NAVY,
      CARD_BG
    );
    drawSummaryCard(
      marginX + (cardW + cardGap) * 2,
      curY,
      cardW,
      oCardH,
      'Peak Day',
      fmtShortMoney(report.online.peakDay?.total),
      report.online.peakDay ? report.online.peakDay.date : '-',
      GREEN,
      [240, 253, 244]
    );
    const topPlatform = report.online.tiktokTotal >= report.online.shopeeTotal ? 'TikTok Shop' : 'Shopee';
    const topShare = Math.max(report.online.tiktokPercent, report.online.shopeePercent);
    drawSummaryCard(
      marginX + (cardW + cardGap) * 3,
      curY,
      cardW,
      oCardH,
      'Top Platform',
      topPlatform,
      `${topShare.toFixed(1)}% share`,
      [217, 119, 6],
      [255, 251, 235]
    );

    curY += oCardH + 4;

    // Platform Breakdown Table
    renderTable(doc, {
      startY: curY,
      margin: { left: marginX, right: marginX },
      head: [['Platform', 'Gross Sales (RM)', 'Share %', 'Daily Avg (RM)', 'Active Days']],
      body: [
        [
          'Shopee Official Store',
          fmtShortMoney(report.online.shopeeTotal),
          fmtPct(report.online.shopeePercent),
          fmtShortMoney(report.online.activeDaysCount > 0 ? report.online.shopeeTotal / report.online.activeDaysCount : 0),
          `${report.online.activeDaysCount} days`,
        ],
        [
          'TikTok Shop',
          fmtShortMoney(report.online.tiktokTotal),
          fmtPct(report.online.tiktokPercent),
          fmtShortMoney(report.online.activeDaysCount > 0 ? report.online.tiktokTotal / report.online.activeDaysCount : 0),
          `${report.online.activeDaysCount} days`,
        ],
        [
          'Total Online Sales',
          fmtShortMoney(report.online.totalSales),
          '100.0%',
          fmtShortMoney(report.online.dailyAverage),
          `${report.online.activeDaysCount} days`,
        ],
      ],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 6.7,
        cellPadding: 1.6,
        textColor: TEXT_DARK,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.6,
      },
      columnStyles: {
        0: { cellWidth: 56, fontStyle: 'bold' },
        1: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
        2: { cellWidth: 28, halign: 'right' },
        3: { cellWidth: 36, halign: 'right' },
        4: { cellWidth: 26, halign: 'center' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === 2) {
          data.cell.styles.fillColor = [240, 253, 250];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = TEAL;
        }
      },
    });

    curY = doc.lastAutoTable.finalY + 5;

    // Top 5 Peak Days Mini Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(TEAL[0], TEAL[1], TEAL[2]);
    doc.text('Top 5 Peak Sales Days', marginX, curY + 2);
    curY += 3.8;

    const topDaysBody =
      report.online.topDays.length > 0
        ? report.online.topDays.map((d, i) => [
            `#${i + 1}`,
            d.date,
            fmtShortMoney(d.shopee),
            fmtShortMoney(d.tiktok),
            fmtShortMoney(d.total),
          ])
        : [['-', 'No daily records found', '-', '-', '-']];

    renderTable(doc, {
      startY: curY,
      margin: { left: marginX, right: marginX },
      head: [['#', 'Date', 'Shopee (RM)', 'TikTok Shop (RM)', 'Daily Total (RM)']],
      body: topDaysBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 6.5,
        cellPadding: 1.4,
        textColor: TEXT_DARK,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [30, 58, 108],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.5,
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 42, fontStyle: 'bold' },
        2: { cellWidth: 44, halign: 'right' },
        3: { cellWidth: 44, halign: 'right' },
        4: { cellWidth: 44, halign: 'right', fontStyle: 'bold', textColor: TEAL },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });
  }

  // =========================================================================
  // PAGE 2: SEPARATE SALES & COLLECTION BREAKDOWN (LINDA, KAVITA, SHAKTI)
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

  // Reusable compact single-section AM card (38.5mm tall)
  const drawCompactAmCard = ({
    y,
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
    const h = 38.5;
    const { accent, softBg, border } = am.theme;

    // Outer card shell
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.setLineWidth(0.32);
    doc.roundedRect(x, y, contentWidth, h, 2.6, 2.6, 'FD');

    // Soft pastel header strip (8.4mm)
    doc.setFillColor(softBg[0], softBg[1], softBg[2]);
    doc.roundedRect(x + 0.3, y + 0.3, contentWidth - 0.6, 8.4, 2.3, 2.3, 'F');
    doc.rect(x + 0.3, y + 5.5, contentWidth - 0.6, 3.2, 'F');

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
    doc.text(am.name.toUpperCase(), x + 13.5, y + 5.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text(countText, x + 36, y + 5.5);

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

    // Body: Left KPI summary (76mm) | Right mini-table (98mm)
    const bodyY = y + 10.6;
    const leftX = x + 3.2;
    const leftW = 75;
    const rightX = leftX + leftW + 4;
    const rightW = contentWidth - 6.4 - leftW - 4; // ~98.6mm

    // Left: Progress bar + 3 metrics
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.2);
    doc.roundedRect(leftX, bodyY, leftW, 25.5, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('PROGRESS', leftX + 2.8, bodyY + 4.4);
    doc.setFontSize(7.6);
    doc.setTextColor(barColor[0], barColor[1], barColor[2]);
    doc.text(fmtPct(rateValue), leftX + leftW - 2.8, bodyY + 4.4, { align: 'right' });

    drawProgressBar(leftX + 2.8, bodyY + 6.4, leftW - 5.6, 2.6, rateValue, barColor);

    const mColW = (leftW - 5.6) / 3;
    metrics.forEach((m, idx) => {
      const mx = leftX + 2.8 + idx * mColW;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(m.label, mx, bodyY + 14.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      const c = m.color || TEXT_DARK;
      doc.setTextColor(c[0], c[1], c[2]);
      doc.text(m.value, mx, bodyY + 18.8);
    });

    // Right: Simple Top 3 Mini-Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(miniTitleColor[0], miniTitleColor[1], miniTitleColor[2]);
    doc.text(miniTitle, rightX, bodyY + 2.3);

    const tblY = bodyY + 3.8;
    const rowH = 5.4;

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.18);
    doc.roundedRect(rightX, tblY, rightW, 4.8, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.7);
    doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    doc.text('Name', rightX + 2.2, tblY + 3.3);
    doc.text(col2Label, rightX + rightW - 21, tblY + 3.3, { align: 'right' });
    doc.text(col3Label, rightX + rightW - 2.2, tblY + 3.3, { align: 'right' });

    if (miniRows.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(6.2);
      doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      doc.text(emptyText, rightX + 2.2, tblY + 9.5);
    } else {
      miniRows.forEach((r, idx) => {
        const ry = tblY + 4.8 + idx * rowH;
        if (idx % 2 === 1) {
          doc.setFillColor(250, 252, 255);
          doc.rect(rightX, ry, rightW, rowH, 'F');
        }
        doc.setDrawColor(238, 242, 247);
        doc.line(rightX, ry + rowH, rightX + rightW, ry + rowH);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.1);
        doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
        doc.text(`${idx + 1}. ${truncateText(r.name, 30)}`, rightX + 2.2, ry + 3.7);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(r.col2Color[0], r.col2Color[1], r.col2Color[2]);
        doc.text(r.col2, rightX + rightW - 21, ry + 3.7, { align: 'right' });

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
        doc.text(r.col3, rightX + rightW - 2.2, ry + 3.7, { align: 'right' });
      });
    }
  };

  // -------------------------------------------------------------------------
  // SECTION 3: ACCOUNT MANAGERS — SALES BREAKDOWN (RANKED BY SALES %)
  // -------------------------------------------------------------------------
  curY = 12;
  drawSectionPillHeader(
    curY,
    '3. Account Managers — Sales Breakdown',
    'Linda, Kavita & Shakti (Ranked by Sales %)',
    NAVY
  );
  curY += 8.6;

  const salesRankedAMs = [...report.rankedAMs].sort(
    (a, b) => b.salesRate - a.salesRate || a.name.localeCompare(b.name)
  );

  salesRankedAMs.forEach((am, idx) => {
    drawCompactAmCard({
      y: curY,
      am,
      rank: idx + 1,
      countText: `${am.storeCount} Outlets Managed`,
      rateLabel: 'SALES',
      rateValue: am.salesRate,
      barColor: NAVY,
      metrics: [
        { label: 'Target', value: fmtShortMoney(am.salesTarget) },
        { label: 'Actual Sales', value: fmtShortMoney(am.salesActual), color: NAVY },
        { label: 'Balance', value: fmtShortMoney(am.salesBalance), color: am.salesBalance > 0 ? [180, 83, 9] : GREEN },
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
    curY += 38.5 + 2.8;
  });

  curY += 2.5;

  // -------------------------------------------------------------------------
  // SECTION 4: ACCOUNT MANAGERS — COLLECTION BREAKDOWN (RANKED BY COLL. %)
  // -------------------------------------------------------------------------
  drawSectionPillHeader(
    curY,
    '4. Account Managers — Collection Breakdown',
    'Linda, Kavita & Shakti (Ranked by Collection %)',
    GREEN
  );
  curY += 8.6;

  const collectionRankedAMs = [...report.rankedAMs].sort(
    (a, b) => b.collectionRate - a.collectionRate || a.name.localeCompare(b.name)
  );

  collectionRankedAMs.forEach((am, idx) => {
    drawCompactAmCard({
      y: curY,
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
    curY += 38.5 + 2.8;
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
    doc.text(
      `Sales & Collection Monthly Performance Report  •  ${periodDisplay}  •  Generated by ${currentUserEmail || 'Admin'}`,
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
