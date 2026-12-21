// src/utils/fetchOrderTracking.js
// Fetches SQL Accounting Sales Orders (synced via Firebird -> Sales Supabase)
// starting from Nov 2026 onward, and updates manual status overrides & delivery remarks.

export const SALES_SUPABASE_URL = (
  import.meta.env?.VITE_SALES_SUPABASE_URL || 'https://mjichzlfjhmmjuxwizaj.supabase.co'
)
  .trim()
  .replace(/\/+$/, '');

export const SALES_SUPABASE_ANON_KEY = (
  import.meta.env?.VITE_SALES_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qaWNoemxmamhtbWp1eHdpemFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1NTkxNDcsImV4cCI6MjExMzEzNTE0N30.jiZb474l8uJuBBLgHuRSwjVQoswz6j7JLI0JGiZWVrU'
).trim();

// Only track Sales Orders from Nov 2026 onward (open-ended so 2027+ months sync automatically)
export const ORDER_START_DATE = '2026-11-01';

export const SOURCE_DB_LABELS = {
  'ACC-0002': 'WMG',
  'ACC-0006': 'WMD',
};

export const ORDER_STAGE_OPTIONS = [
  { value: 'order_received', label: 'Order Received', mode: 'auto' },
  { value: 'out_for_delivery', label: 'Out for Delivery', mode: 'auto' },
  { value: 'delivered', label: 'Delivered', mode: 'manual' },
];

// Alias kept for backwards compatibility
export const ORDER_STATUS_OPTIONS = ORDER_STAGE_OPTIONS;

export const ORDER_STAGE_LABEL_MAP = ORDER_STAGE_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.label;
  return acc;
}, {});

export const DISPATCH_STATUS_LABEL_MAP = {
  on_track: 'On Track',
  on_time: 'On Time',
  late: 'Late',
};

const VALID_STAGE_VALUES = new Set(ORDER_STAGE_OPTIONS.map((o) => o.value));

export const LATE_THRESHOLD_DAYS = 7;

const ORDERS_CACHE_KEY = 'wmd_order_tracking_cache_v2';
const ORDERS_CACHE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes stale-while-revalidate

/**
 * Returns local calendar date string YYYY-MM-DD.
 */
export function getLocalTodayIso(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats a YYYY-MM month key into a human label like "Nov 2026" or "Jan 2027".
 */
export function formatYearMonthLabel(ymKey) {
  if (!ymKey) return '';
  const [yStr, mStr] = String(ymKey).split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!y || !m || m < 1 || m > 12) return ymKey;
  return `${months[m - 1]} ${y}`;
}

/**
 * Whole calendar days between two YYYY-MM-DD dates (end - start).
 */
export function calendarDaysBetween(startIso, endIso) {
  if (!startIso || !endIso) return 0;
  const [sy, sm, sd] = String(startIso).slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = String(endIso).slice(0, 10).split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.floor((endUtc - startUtc) / 86400000);
}

/**
 * Computes two independent statuses for a Sales Order:
 *
 * 1. Order Stage (`effectiveStage`):
 *    - Auto:
 *      - `order_received`: SO exists, no Invoice and no DO yet
 *      - `out_for_delivery`: Invoice or DO exists (loaded & left warehouse)
 *    - Manual override (`manual_status`):
 *      - Staff can mark `delivered` (or override stage manually)
 *
 * 2. Warehouse Dispatch SLA (`dispatchStatus` — 7 calendar days rule):
 *    - Primary dispatch date = `first_invoice_date` (loading day)
 *    - Fallback dispatch date = `first_do_date` when DO exists without Invoice
 *      (flagged via `isMissingInvoice = true` -> "Invoice not issued")
 *    - If dispatched (Invoice or DO exists with date):
 *      - (dispatchDate - doc_date) <= 7 -> `on_time` (locked)
 *      - (dispatchDate - doc_date) > 7  -> `late` (locked)
 *    - If not yet dispatched (still Order Received):
 *      - (today - doc_date) <= 7 -> `on_track`
 *      - (today - doc_date) > 7  -> `late`
 */
export function computeOrderStatusMeta(order, todayIso = getLocalTodayIso()) {
  const hasDo = Boolean(order.has_do);
  const hasInvoice = Boolean(order.has_invoice);
  const docDate = order.doc_date ? String(order.doc_date).slice(0, 10) : '';
  const firstInvoiceDate = order.first_invoice_date
    ? String(order.first_invoice_date).slice(0, 10)
    : '';
  const firstDoDate = order.first_do_date ? String(order.first_do_date).slice(0, 10) : '';

  const daysElapsed = docDate ? calendarDaysBetween(docDate, todayIso) : 0;

  // Dispatch date: Invoice date (loading day) is primary; fall back to DO date if DO exists without Invoice
  const isMissingInvoice = hasDo && !hasInvoice;
  let dispatchDate = '';
  let dispatchSource = null; // 'invoice' | 'do' | null
  if (hasInvoice && firstInvoiceDate) {
    dispatchDate = firstInvoiceDate;
    dispatchSource = 'invoice';
  } else if (hasDo && firstDoDate) {
    dispatchDate = firstDoDate;
    dispatchSource = 'do';
  }

  const isDispatched = hasInvoice || hasDo;
  const dispatchDays =
    dispatchDate && docDate ? calendarDaysBetween(docDate, dispatchDate) : null;

  let dispatchStatus = 'on_track';
  if (dispatchDays !== null) {
    dispatchStatus = dispatchDays > LATE_THRESHOLD_DAYS ? 'late' : 'on_time';
  } else {
    dispatchStatus = daysElapsed > LATE_THRESHOLD_DAYS ? 'late' : 'on_track';
  }

  // Auto stage
  const autoStage = isDispatched ? 'out_for_delivery' : 'order_received';

  // Only honor valid 3-stage manual overrides (ignore legacy ready_for_* / late values)
  const rawManual = order.manual_status || null;
  const manualStage = rawManual && VALID_STAGE_VALUES.has(rawManual) ? rawManual : null;
  const effectiveStage = manualStage || autoStage;

  const isCompleted = effectiveStage === 'delivered';
  const isLate = dispatchStatus === 'late';
  const isOnTime = dispatchStatus === 'on_time';
  const isOnTrack = dispatchStatus === 'on_track';
  const isOverdueActive = !isCompleted && isLate;

  return {
    // Stage (Order Received / Out for Delivery / Delivered)
    effectiveStage,
    effectiveStageLabel: ORDER_STAGE_LABEL_MAP[effectiveStage] || 'Order Received',
    autoStage,
    autoStageLabel: ORDER_STAGE_LABEL_MAP[autoStage] || 'Order Received',
    isManualStage: Boolean(manualStage),

    // Dispatch SLA (On Track / On Time / Late)
    dispatchStatus,
    dispatchLabel: DISPATCH_STATUS_LABEL_MAP[dispatchStatus] || 'On Track',
    dispatchSource,
    dispatchDate,
    dispatchDays,
    daysElapsed,
    isDispatched,
    isMissingInvoice,

    // Convenience flags
    isCompleted,
    isLate,
    isOnTime,
    isOnTrack,
    isOverdueActive,
    isHighlightedRed: isOverdueActive,
    estDeliveryDate: firstDoDate || '',
    yearMonth: docDate ? docDate.slice(0, 7) : '',
  };
}

function getHeaders(extra = {}) {
  return {
    apikey: SALES_SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SALES_SUPABASE_ANON_KEY}`,
    ...extra,
  };
}

/**
 * Keyset-paginated reader for a Supabase REST table (avoids 1000-row cap)
 * with optional extra PostgREST filter query fragment (e.g. `doc_date=gte.2026-11-01`).
 */
async function fetchAllKeyset(table, selectCols, filterQuery = '') {
  const pageSize = 1000;
  const all = [];
  let afterId = 0;
  const filterSuffix = filterQuery ? `&${filterQuery}` : '';

  while (true) {
    const url = `${SALES_SUPABASE_URL}/rest/v1/${table}?select=${encodeURIComponent(
      selectCols
    )}${filterSuffix}&id=gt.${afterId}&order=id.asc&limit=${pageSize}`;
    const res = await fetch(url, { headers: getHeaders() });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const err = new Error(
        `Supabase ${table} fetch failed (${res.status}): ${text || res.statusText}`
      );
      err.status = res.status;
      err.responseText = text;
      throw err;
    }
    const page = await res.json();
    if (!Array.isArray(page) || page.length === 0) break;
    all.push(...page);
    const tailId = page[page.length - 1]?.id;
    if (page.length < pageSize || typeof tailId !== 'number' || tailId <= afterId) {
      break;
    }
    afterId = tailId;
  }

  return all;
}

/**
 * Fetches `sales_order_items` strictly for the given order IDs in parallel chunks,
 * avoiding downloading tens of thousands of pre-Nov-2026 line items.
 */
async function fetchItemsForOrderIds(orderIds, itemCols) {
  if (!Array.isArray(orderIds) || orderIds.length === 0) return [];
  const chunkSize = 150;
  const chunks = [];
  for (let i = 0; i < orderIds.length; i += chunkSize) {
    chunks.push(orderIds.slice(i, i + chunkSize));
  }

  const results = await Promise.all(
    chunks.map((ids) =>
      fetchAllKeyset('sales_order_items', itemCols, `sales_order_id=in.(${ids.join(',')})`)
    )
  );
  return results.flat();
}

const BASE_ORDER_COLS = [
  'id',
  'source_db',
  'doc_key',
  'doc_no',
  'doc_date',
  'po_code',
  'company_code',
  'company_name',
  'amount',
  'has_invoice',
  'invoice_nos',
  'first_invoice_date',
  'has_do',
  'do_nos',
  'first_do_date',
  'auto_status',
  'manual_status',
  'manual_status_updated_by',
  'manual_status_updated_at',
  'synced_at',
];

const REMARK_ORDER_COLS = [
  'delivery_remark',
  'delivery_remark_updated_by',
  'delivery_remark_updated_at',
];

export function readCachedOrderTracking() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ORDERS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.orders) ||
      Date.now() - (Number(parsed.savedAt) || 0) > ORDERS_CACHE_MAX_AGE_MS
    ) {
      return null;
    }
    return {
      orders: parsed.orders,
      syncedAt: parsed.syncedAt || null,
    };
  } catch {
    return null;
  }
}

export function writeCachedOrderTracking(data) {
  if (typeof window === 'undefined' || !data) return;
  try {
    window.sessionStorage.setItem(
      ORDERS_CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        orders: data.orders || [],
        syncedAt: data.syncedAt || null,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches synced Sales Orders from Nov 2026 onward (`doc_date >= 2026-11-01`,
 * open-ended for 2027+ months) and their matching SKU line items from Sales Supabase.
 * Falls back gracefully if `delivery_remark` columns have not been migrated yet.
 */
export async function fetchOrderTrackingData(startDate = ORDER_START_DATE) {
  const itemCols = [
    'id',
    'sales_order_id',
    'source_db',
    'dtl_key',
    'seq',
    'item_code',
    'item_desc',
    'uom',
    'ordered_qty',
    'delivered_qty',
    'balance_qty',
    'unit_price',
    'amount',
  ].join(',');

  const dateFilter = startDate ? `doc_date=gte.${startDate}` : '';

  const fetchOrdersWithFallback = async () => {
    try {
      return await fetchAllKeyset(
        'sales_orders',
        [...BASE_ORDER_COLS, ...REMARK_ORDER_COLS].join(','),
        dateFilter
      );
    } catch (err) {
      if (
        err?.status === 400 &&
        String(err?.responseText || err?.message || '').includes('delivery_remark')
      ) {
        return await fetchAllKeyset('sales_orders', BASE_ORDER_COLS.join(','), dateFilter);
      }
      throw err;
    }
  };

  // Step 1: Fetch orders from Nov 2026 onward
  const orders = await fetchOrdersWithFallback();
  // Step 2: Fetch ONLY line items belonging to those orders
  const orderIds = orders.map((o) => o.id).filter((id) => typeof id === 'number');
  const items = await fetchItemsForOrderIds(orderIds, itemCols);

  const itemsByOrderId = new Map();
  for (const item of items) {
    const list = itemsByOrderId.get(item.sales_order_id);
    const normalized = {
      id: item.id,
      dtl_key: item.dtl_key,
      seq: Number(item.seq) || 0,
      item_code: item.item_code || '',
      item_desc: item.item_desc || '',
      uom: item.uom || '',
      ordered_qty: Number(item.ordered_qty) || 0,
      delivered_qty: Number(item.delivered_qty) || 0,
      balance_qty: Number(item.balance_qty) || 0,
      unit_price: Number(item.unit_price) || 0,
      amount: Number(item.amount) || 0,
    };
    if (list) {
      list.push(normalized);
    } else {
      itemsByOrderId.set(item.sales_order_id, [normalized]);
    }
  }

  let latestSyncedAt = null;
  const enriched = orders.map((order) => {
    if (order.synced_at && (!latestSyncedAt || order.synced_at > latestSyncedAt)) {
      latestSyncedAt = order.synced_at;
    }
    const orderItems = (itemsByOrderId.get(order.id) || []).sort(
      (a, b) => a.seq - b.seq || a.id - b.id
    );
    return {
      ...order,
      delivery_remark: order.delivery_remark ?? null,
      delivery_remark_updated_by: order.delivery_remark_updated_by ?? null,
      delivery_remark_updated_at: order.delivery_remark_updated_at ?? null,
      amount: Number(order.amount) || 0,
      source_label: SOURCE_DB_LABELS[order.source_db] || order.source_db,
      items: orderItems,
    };
  });

  const payload = {
    orders: enriched,
    syncedAt: latestSyncedAt,
  };
  writeCachedOrderTracking(payload);
  return payload;
}

/**
 * Updates `manual_status` on a Sales Order in Sales Supabase.
 * Pass `null` as `manualStatus` to reset back to automatic SQL-driven stage.
 */
export async function updateOrderManualStatus(orderId, manualStatus, updatedByEmail = '') {
  const payload = {
    manual_status: manualStatus || null,
    manual_status_updated_by: manualStatus ? String(updatedByEmail || '').trim() || null : null,
    manual_status_updated_at: manualStatus ? new Date().toISOString() : null,
  };

  const url = `${SALES_SUPABASE_URL}/rest/v1/sales_orders?id=eq.${encodeURIComponent(orderId)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: getHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Failed to update order stage (${res.status}): ${text || res.statusText}`);
  }

  const rows = await res.json();
  return Array.isArray(rows) ? rows[0] : rows;
}

/**
 * Updates `delivery_remark` on any Sales Order in Sales Supabase.
 * Pass empty string or `null` to clear the remark.
 */
export async function updateOrderRemark(orderId, remarkText, updatedByEmail = '') {
  const cleaned = String(remarkText || '').trim();
  const payload = {
    delivery_remark: cleaned || null,
    delivery_remark_updated_by: cleaned ? String(updatedByEmail || '').trim() || null : null,
    delivery_remark_updated_at: cleaned ? new Date().toISOString() : null,
  };

  const url = `${SALES_SUPABASE_URL}/rest/v1/sales_orders?id=eq.${encodeURIComponent(orderId)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: getHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 400 && text.includes('delivery_remark')) {
      throw new Error(
        'Remark columns are not in Supabase yet. Run the SQL migration in supabase_sales_schema.sql first.'
      );
    }
    throw new Error(`Failed to save remark (${res.status}): ${text || res.statusText}`);
  }

  const rows = await res.json();
  return Array.isArray(rows) ? rows[0] : rows;
}
