// src/utils/exportOrderReceivedExcel.js
// Builds and downloads a styled 2-sheet Excel (.xlsx) workbook of Sales Orders
// still in "Order Received" (strictly no Invoice and no DO, and not manually
// marked as Out for Delivery or Delivered).

import {
  SOURCE_DB_LABELS,
  computeOrderStatusMeta,
  formatYearMonthLabel,
  getLocalTodayIso,
} from './fetchOrderTracking.js';

const BRAND_NAVY = 'FF0A387D';
const HEADER_TEXT = 'FFFFFFFF';
const LATE_ROW_FILL = 'FFFEE2E2';
const LATE_TEXT = 'FF991B1B';
const LATE_BORDER = 'FFFCA5A5';
const PENDING_TEXT = 'FF0369A1';
const ZEBRA_FILL = 'FFF8FAFC';
const WHITE_FILL = 'FFFFFFFF';
const BORDER_LIGHT = 'FFE2E8F0';
const TOTAL_FILL = 'FFEFF6FF';
const TOTAL_BORDER = 'FF93C5FD';
const TEXT_DARK = 'FF0F172A';

/**
 * Filters enriched (or raw) orders to strictly:
 *  - Active source DB filter (ALL / ACC-0002 / ACC-0006)
 *  - Active month filter (ALL / YYYY-MM)
 *  - Strictly no Invoice AND no DO (!has_invoice && !has_do)
 *  - Excludes any order manually marked Delivered or Out for Delivery
 *    (effectiveStage === 'order_received')
 *
 * Sorts Late (>7d) orders on top (oldest SO Date first), followed by
 * Pending (<=7d) orders (oldest SO Date first).
 */
export function getPendingOrderReceivedRows(
  ordersOrEnriched = [],
  { sourceFilter = 'ALL', monthFilter = 'ALL', todayIso = getLocalTodayIso() } = {}
) {
  const normalized = ordersOrEnriched.map((entry) => {
    if (entry && entry.order && entry.meta) return entry;
    return {
      order: entry,
      meta: computeOrderStatusMeta(entry, todayIso),
    };
  });

  const filtered = normalized.filter(({ order, meta }) => {
    if (!order) return false;
    if (sourceFilter !== 'ALL' && order.source_db !== sourceFilter) return false;
    if (monthFilter !== 'ALL' && meta.yearMonth !== monthFilter) return false;

    // Strictly no Invoice AND no DO
    if (order.has_invoice || order.has_do) return false;

    // Exclude orders manually overridden to Delivered / Out for Delivery
    if (meta.effectiveStage !== 'order_received') return false;

    return true;
  });

  filtered.sort((a, b) => {
    // Tier 0: Late (>7 days) at the top; Tier 1: Pending (<=7 days) below
    const tierA = a.meta.isLate ? 0 : 1;
    const tierB = b.meta.isLate ? 0 : 1;
    if (tierA !== tierB) return tierA - tierB;

    // Oldest SO Date first (most urgent / highest days pending at the top)
    const dateA = String(a.order.doc_date || '').slice(0, 10);
    const dateB = String(b.order.doc_date || '').slice(0, 10);
    if (dateA !== dateB) {
      if (!dateA) return 1;
      if (!dateB) return -1;
      return dateA.localeCompare(dateB);
    }

    // Deterministic tie-breaker by SO No ascending
    const docNoCmp = String(a.order.doc_no || '').localeCompare(
      String(b.order.doc_no || ''),
      undefined,
      { numeric: true, sensitivity: 'base' }
    );
    if (docNoCmp !== 0) return docNoCmp;

    return (Number(a.order.doc_key) || 0) - (Number(b.order.doc_key) || 0);
  });

  return filtered;
}

/**
 * Builds an informative filename reflecting active Entity, Month, and export date.
 * Example: Order_Received_WMG_Dec2026_2026-12-28.xlsx
 */
export function buildOrderReceivedFilename({
  sourceFilter = 'ALL',
  monthFilter = 'ALL',
  todayIso = getLocalTodayIso(),
} = {}) {
  const entityLabel =
    sourceFilter === 'ALL'
      ? 'All'
      : SOURCE_DB_LABELS[sourceFilter] || String(sourceFilter).replace(/[^A-Za-z0-9_-]/g, '');

  const monthLabel =
    monthFilter === 'ALL'
      ? 'AllMonths'
      : formatYearMonthLabel(monthFilter).replace(/\s+/g, '') || monthFilter;

  const safeDate = String(todayIso || getLocalTodayIso()).slice(0, 10);
  return `Order_Received_${entityLabel}_${monthLabel}_${safeDate}.xlsx`;
}

/**
 * Converts a YYYY-MM-DD string into a UTC midnight Date object for native Excel date cells.
 */
function parseIsoToExcelDate(isoStr) {
  if (!isoStr) return '';
  const [y, m, d] = String(isoStr).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return String(isoStr);
  return new Date(Date.UTC(y, m - 1, d));
}

function getEntityLabel(order) {
  return order.source_label || SOURCE_DB_LABELS[order.source_db] || order.source_db || '';
}

function styleHeaderRow(row) {
  row.height = 26;
  row.eachCell((cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: HEADER_TEXT },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: BRAND_NAVY },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: cell.alignment?.horizontal || 'left',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: BRAND_NAVY } },
      bottom: { style: 'medium', color: { argb: 'FF072B61' } },
      left: { style: 'thin', color: { argb: 'FF1E4E99' } },
      right: { style: 'thin', color: { argb: 'FF1E4E99' } },
    };
  });
}

function styleDataRow(row, { isLate, isAlt, slaColIdx, daysColIdx, wrapCols = [] }) {
  const bgArgb = isLate ? LATE_ROW_FILL : isAlt ? ZEBRA_FILL : WHITE_FILL;
  const borderArgb = isLate ? LATE_BORDER : BORDER_LIGHT;

  row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    const isSlaHighlight = isLate && (colNumber === slaColIdx || colNumber === daysColIdx);
    const isPendingSla = !isLate && colNumber === slaColIdx;

    cell.font = {
      name: 'Calibri',
      size: 10.5,
      bold: isSlaHighlight || isPendingSla || colNumber === 2,
      color: {
        argb: isSlaHighlight ? LATE_TEXT : isPendingSla ? PENDING_TEXT : TEXT_DARK,
      },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bgArgb },
    };
    cell.border = {
      top: { style: 'thin', color: { argb: borderArgb } },
      bottom: { style: 'thin', color: { argb: borderArgb } },
      left: { style: 'thin', color: { argb: borderArgb } },
      right: { style: 'thin', color: { argb: borderArgb } },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: cell.alignment?.horizontal || 'left',
      wrapText: wrapCols.includes(colNumber),
    };
  });
}

function styleTotalRow(row) {
  row.height = 24;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: BRAND_NAVY },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: TOTAL_FILL },
    };
    cell.border = {
      top: { style: 'medium', color: { argb: TOTAL_BORDER } },
      bottom: { style: 'double', color: { argb: BRAND_NAVY } },
      left: { style: 'thin', color: { argb: TOTAL_BORDER } },
      right: { style: 'thin', color: { argb: TOTAL_BORDER } },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: cell.alignment?.horizontal || 'left',
    };
  });
}

/**
 * Auto-fits each column width based on header & cell text lengths, clamped to min/max.
 */
function autoFitColumns(worksheet, columnConfigs) {
  columnConfigs.forEach((cfg, index) => {
    const col = worksheet.getColumn(index + 1);
    const minW = cfg.minWidth || 10;
    const maxW = cfg.maxWidth || 42;
    let maxLen = String(cfg.header || '').length + 3; // space for autofilter dropdown arrow

    col.eachCell({ includeEmpty: false }, (cell, rowNumber) => {
      if (rowNumber === 1) return;
      let val = cell.value;
      if (val && typeof val === 'object') {
        if (val instanceof Date) {
          val = '28 Dec 2026';
        } else if (val.result !== undefined) {
          val = val.result;
        } else if (val.formula) {
          val = '999,999.00';
        } else {
          val = '';
        }
      }
      if (typeof val === 'number') {
        val = val.toLocaleString('en-MY', {
          minimumFractionDigits: cfg.numFmt?.includes('.00') ? 2 : 0,
          maximumFractionDigits: 2,
        });
      }
      const str = String(val ?? '');
      // Measure longest single line if text contains line breaks
      const longestLine = str.split(/\r?\n/).reduce((m, s) => Math.max(m, s.length), 0);
      if (longestLine > maxLen) {
        maxLen = longestLine;
      }
    });

    col.width = Math.min(maxW, Math.max(minW, maxLen + 3));
  });
}

function columnLetter(colIndex1Based) {
  let n = colIndex1Based;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/**
 * Builds an ExcelJS Workbook with 2 worksheets:
 *  1. "Orders Summary" — 1 row per Sales Order
 *  2. "SKU Details"    — 1 row per SKU line item
 */
export async function buildOrderReceivedWorkbook(
  rows,
  { todayIso = getLocalTodayIso(), ExcelJSOverride = null } = {}
) {
  let ExcelJS = ExcelJSOverride;
  if (!ExcelJS) {
    const mod = await import('exceljs');
    ExcelJS =
      (mod?.default?.Workbook ? mod.default : null) ||
      (mod?.Workbook ? mod : null) ||
      (typeof globalThis !== 'undefined' && globalThis.ExcelJS?.Workbook
        ? globalThis.ExcelJS
        : null);
    if (!ExcelJS?.Workbook) {
      throw new Error('Failed to load ExcelJS workbook engine.');
    }
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'WMD Sales Dashboard';
  workbook.created = new Date();
  workbook.modified = new Date();

  // =========================================================================
  // SHEET 1: Orders Summary
  // =========================================================================
  const summarySheet = workbook.addWorksheet('Orders Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const summaryColumns = [
    { header: 'Entity', key: 'entity', minWidth: 10, maxWidth: 12, alignment: { horizontal: 'center' } },
    { header: 'SO No', key: 'soNo', minWidth: 15, maxWidth: 22, alignment: { horizontal: 'left' } },
    { header: 'SO Date', key: 'soDate', minWidth: 13, maxWidth: 16, alignment: { horizontal: 'center' }, numFmt: 'dd mmm yyyy' },
    { header: 'Days Pending', key: 'daysPending', minWidth: 14, maxWidth: 16, alignment: { horizontal: 'right' }, numFmt: '0' },
    { header: 'SLA Status', key: 'slaStatus', minWidth: 13, maxWidth: 15, alignment: { horizontal: 'center' } },
    { header: 'PO Code', key: 'poCode', minWidth: 14, maxWidth: 26, alignment: { horizontal: 'left' } },
    { header: 'Company', key: 'company', minWidth: 22, maxWidth: 44, alignment: { horizontal: 'left' } },
    { header: 'SKU Count', key: 'skuCount', minWidth: 12, maxWidth: 14, alignment: { horizontal: 'right' }, numFmt: '#,##0' },
    { header: 'Order Total (RM)', key: 'orderTotal', minWidth: 17, maxWidth: 20, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' },
    { header: 'Remark', key: 'remark', minWidth: 20, maxWidth: 46, alignment: { horizontal: 'left' } },
  ];

  summarySheet.columns = summaryColumns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.minWidth,
    style: {
      alignment: col.alignment,
      ...(col.numFmt ? { numFmt: col.numFmt } : {}),
    },
  }));

  styleHeaderRow(summarySheet.getRow(1));

  let lateOrderCount = 0;
  let totalSkuCount = 0;
  let totalOrderAmount = 0;

  rows.forEach(({ order, meta }, idx) => {
    const items = Array.isArray(order.items) ? order.items : [];
    const skuCount = items.length;
    const orderAmount = Number(order.amount) || 0;
    const daysPending = Math.max(0, Number(meta.daysElapsed) || 0);
    const slaStatus = meta.isLate ? 'Late' : 'Pending';

    if (meta.isLate) lateOrderCount += 1;
    totalSkuCount += skuCount;
    totalOrderAmount += orderAmount;

    const row = summarySheet.addRow({
      entity: getEntityLabel(order),
      soNo: order.doc_no || '',
      soDate: parseIsoToExcelDate(order.doc_date),
      daysPending,
      slaStatus,
      poCode: order.po_code || '',
      company: order.company_name || order.company_code || '',
      skuCount,
      orderTotal: orderAmount,
      remark: (order.delivery_remark || '').trim(),
    });

    row.height = 20;
    styleDataRow(row, {
      isLate: meta.isLate,
      isAlt: idx % 2 === 1,
      slaColIdx: 5,
      daysColIdx: 4,
      wrapCols: [7, 10],
    });
  });

  const lastSummaryDataRow = rows.length + 1;
  summarySheet.autoFilter = {
    from: 'A1',
    to: `${columnLetter(summaryColumns.length)}${Math.max(1, lastSummaryDataRow)}`,
  };

  if (rows.length > 0) {
    // Leave 1 blank separator row so the TOTAL row stays outside the AutoFilter range
    summarySheet.addRow({});
    const totalRow = summarySheet.addRow({
      entity: 'TOTAL',
      soNo: `${rows.length} Order${rows.length === 1 ? '' : 's'}`,
      soDate: '',
      daysPending: '',
      slaStatus: lateOrderCount > 0 ? `${lateOrderCount} Late` : '0 Late',
      poCode: '',
      company: `Exported ${todayIso}`,
      skuCount: { formula: `SUM(H2:H${lastSummaryDataRow})`, result: totalSkuCount },
      orderTotal: { formula: `SUM(I2:I${lastSummaryDataRow})`, result: totalOrderAmount },
      remark: '',
    });
    styleTotalRow(totalRow);
  }

  autoFitColumns(summarySheet, summaryColumns);

  // =========================================================================
  // SHEET 2: SKU Details
  // =========================================================================
  const detailSheet = workbook.addWorksheet('SKU Details', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const detailColumns = [
    { header: 'Entity', key: 'entity', minWidth: 10, maxWidth: 12, alignment: { horizontal: 'center' } },
    { header: 'SO No', key: 'soNo', minWidth: 15, maxWidth: 22, alignment: { horizontal: 'left' } },
    { header: 'SO Date', key: 'soDate', minWidth: 13, maxWidth: 16, alignment: { horizontal: 'center' }, numFmt: 'dd mmm yyyy' },
    { header: 'Days Pending', key: 'daysPending', minWidth: 14, maxWidth: 16, alignment: { horizontal: 'right' }, numFmt: '0' },
    { header: 'SLA Status', key: 'slaStatus', minWidth: 13, maxWidth: 15, alignment: { horizontal: 'center' } },
    { header: 'PO Code', key: 'poCode', minWidth: 14, maxWidth: 24, alignment: { horizontal: 'left' } },
    { header: 'Company', key: 'company', minWidth: 22, maxWidth: 40, alignment: { horizontal: 'left' } },
    { header: 'SKU Code', key: 'skuCode', minWidth: 15, maxWidth: 24, alignment: { horizontal: 'left' } },
    { header: 'Description', key: 'description', minWidth: 26, maxWidth: 48, alignment: { horizontal: 'left' } },
    { header: 'UOM', key: 'uom', minWidth: 9, maxWidth: 12, alignment: { horizontal: 'center' } },
    { header: 'Ordered Qty', key: 'orderedQty', minWidth: 14, maxWidth: 16, alignment: { horizontal: 'right' }, numFmt: '#,##0.##' },
    { header: 'Balance Qty', key: 'balanceQty', minWidth: 14, maxWidth: 16, alignment: { horizontal: 'right' }, numFmt: '#,##0.##' },
    { header: 'Unit Price (RM)', key: 'unitPrice', minWidth: 16, maxWidth: 18, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' },
    { header: 'Line Amount (RM)', key: 'lineAmount', minWidth: 17, maxWidth: 20, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' },
    { header: 'Remark', key: 'remark', minWidth: 20, maxWidth: 44, alignment: { horizontal: 'left' } },
  ];

  detailSheet.columns = detailColumns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.minWidth,
    style: {
      alignment: col.alignment,
      ...(col.numFmt ? { numFmt: col.numFmt } : {}),
    },
  }));

  styleHeaderRow(detailSheet.getRow(1));

  let detailRowCount = 0;
  let totalOrderedQty = 0;
  let totalBalanceQty = 0;
  let totalLineAmount = 0;

  rows.forEach(({ order, meta }) => {
    const items = Array.isArray(order.items) && order.items.length > 0 ? order.items : [null];
    const entity = getEntityLabel(order);
    const soNo = order.doc_no || '';
    const soDate = parseIsoToExcelDate(order.doc_date);
    const daysPending = Math.max(0, Number(meta.daysElapsed) || 0);
    const slaStatus = meta.isLate ? 'Late' : 'Pending';
    const poCode = order.po_code || '';
    const company = order.company_name || order.company_code || '';
    const remark = (order.delivery_remark || '').trim();

    items.forEach((item) => {
      const orderedQty = item ? Number(item.ordered_qty) || 0 : 0;
      const balanceQty = item ? Number(item.balance_qty) || 0 : 0;
      const unitPrice = item ? Number(item.unit_price) || 0 : 0;
      const lineAmount = item ? Number(item.amount) || 0 : 0;

      totalOrderedQty += orderedQty;
      totalBalanceQty += balanceQty;
      totalLineAmount += lineAmount;

      const row = detailSheet.addRow({
        entity,
        soNo,
        soDate,
        daysPending,
        slaStatus,
        poCode,
        company,
        skuCode: item ? item.item_code || '' : '—',
        description: item ? item.item_desc || '' : '(No SKU line items)',
        uom: item ? item.uom || '' : '',
        orderedQty: item ? orderedQty : '',
        balanceQty: item ? balanceQty : '',
        unitPrice: item ? unitPrice : '',
        lineAmount: item ? lineAmount : '',
        remark,
      });

      row.height = 20;
      styleDataRow(row, {
        isLate: meta.isLate,
        isAlt: detailRowCount % 2 === 1,
        slaColIdx: 5,
        daysColIdx: 4,
        wrapCols: [7, 9, 15],
      });
      detailRowCount += 1;
    });
  });

  const lastDetailDataRow = detailRowCount + 1;
  detailSheet.autoFilter = {
    from: 'A1',
    to: `${columnLetter(detailColumns.length)}${Math.max(1, lastDetailDataRow)}`,
  };

  if (detailRowCount > 0) {
    detailSheet.addRow({});
    const totalRow = detailSheet.addRow({
      entity: 'TOTAL',
      soNo: `${detailRowCount} Line${detailRowCount === 1 ? '' : 's'}`,
      soDate: '',
      daysPending: '',
      slaStatus: '',
      poCode: '',
      company: '',
      skuCode: '',
      description: '',
      uom: '',
      orderedQty: { formula: `SUM(K2:K${lastDetailDataRow})`, result: totalOrderedQty },
      balanceQty: { formula: `SUM(L2:L${lastDetailDataRow})`, result: totalBalanceQty },
      unitPrice: '',
      lineAmount: { formula: `SUM(N2:N${lastDetailDataRow})`, result: totalLineAmount },
      remark: '',
    });
    styleTotalRow(totalRow);
  }

  autoFitColumns(detailSheet, detailColumns);

  return workbook;
}

/**
 * Generates and triggers browser download of the styled Order Received Excel file.
 * Returns metadata about the export (`filename`, `orderCount`, `skuLineCount`).
 */
export async function exportOrderReceivedExcel(
  ordersOrEnriched,
  { sourceFilter = 'ALL', monthFilter = 'ALL', todayIso = getLocalTodayIso() } = {}
) {
  const rows = getPendingOrderReceivedRows(ordersOrEnriched, {
    sourceFilter,
    monthFilter,
    todayIso,
  });

  if (rows.length === 0) {
    return { exported: false, orderCount: 0, skuLineCount: 0, filename: '' };
  }

  const workbook = await buildOrderReceivedWorkbook(rows, { todayIso });
  const buffer = await workbook.xlsx.writeBuffer();
  const filename = buildOrderReceivedFilename({ sourceFilter, monthFilter, todayIso });

  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const skuLineCount = rows.reduce(
    (sum, { order }) => sum + (Array.isArray(order.items) ? order.items.length : 0),
    0
  );

  return { exported: true, orderCount: rows.length, skuLineCount, filename };
}
