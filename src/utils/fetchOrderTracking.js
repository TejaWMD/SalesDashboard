// src/utils/fetchOrderTracking.js
// Fetches SQL Accounting Sales Orders (synced via Firebird -> Sales Supabase)
// and updates manual status overrides.

export const SALES_SUPABASE_URL = (
  import.meta.env?.VITE_SALES_SUPABASE_URL || 'https://mjichzlfjhmmjuxwizaj.supabase.co'
)
  .trim()
  .replace(/\/+$/, '');

export const SALES_SUPABASE_ANON_KEY = (
  import.meta.env?.VITE_SALES_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qaWNoemxmamhtbWp1eHdpemFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1NTkxNDcsImV4cCI6MjExMzEzNTE0N30.jiZb474l8uJuBBLgHuRSwjVQoswz6j7JLI0JGiZWVrU'
).trim();

export const SOURCE_DB_LABELS = {
  'ACC-0002': 'WMG',
  'ACC-0006': 'WMD',
};

export const ORDER_STATUS_OPTIONS = [
  { value: 'order_received', label: 'Order Received', mode: 'auto' },
  { value: 'ready_for_production', label: 'Ready for Production', mode: 'auto' },
  { value: 'ready_for_delivery', label: 'Ready for Delivery', mode: 'auto' },
  { value: 'out_for_delivery', label: 'Out for Delivery', mode: 'manual' },
  { value: 'delivered', label: 'Delivered', mode: 'manual' },
  { value: 'late', label: 'Late', mode: 'auto' },
];

export const ORDER_STATUS_LABEL_MAP = ORDER_STATUS_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.label;
  return acc;
}, {});

export const LATE_THRESHOLD_DAYS = 7;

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
 * Computes effective status, late highlight, completion flag, and day metrics for a Sales Order.
 *
 * Rules:
 * - Auto statuses driven by SQL Accounting (read-only sync -> Sales Supabase):
 *   - Order Received: SO exists (no IV, no DO)
 *   - Ready for Production: Invoice (SL_IV) exists
 *   - Ready for Delivery: Delivery Order (SL_DO) exists
 *   - Late:
 *     - If no DO yet and (today - doc_date) > 7 calendar days -> Late (red)
 *     - If DO exists and (first_do_date - doc_date) > 7 calendar days -> Late (red)
 * - Manual statuses edited by staff in the web app (saved in Sales Supabase `manual_status` only):
 *   - Out for Delivery: Order is out for delivery (still pending)
 *   - Delivered: Product is delivered and completed
 * - Manual override (`manual_status`) takes precedence over auto status.
 */
export function computeOrderStatusMeta(order, todayIso = getLocalTodayIso()) {
  const hasDo = Boolean(order.has_do);
  const hasInvoice = Boolean(order.has_invoice);
  const docDate = order.doc_date ? String(order.doc_date).slice(0, 10) : '';
  const firstDoDate = order.first_do_date ? String(order.first_do_date).slice(0, 10) : '';

  const daysElapsed = docDate ? calendarDaysBetween(docDate, todayIso) : 0;
  const deliveryDays = hasDo && docDate && firstDoDate ? calendarDaysBetween(docDate, firstDoDate) : null;

  const isAutoLate = hasDo
    ? deliveryDays !== null && deliveryDays > LATE_THRESHOLD_DAYS
    : daysElapsed > LATE_THRESHOLD_DAYS;

  let autoEffectiveStatus = 'order_received';
  if (isAutoLate) {
    autoEffectiveStatus = 'late';
  } else if (
    hasDo ||
    order.auto_status === 'ready_for_delivery' ||
    order.auto_status === 'out_for_delivery'
  ) {
    autoEffectiveStatus = 'ready_for_delivery';
  } else if (hasInvoice || order.auto_status === 'ready_for_production') {
    autoEffectiveStatus = 'ready_for_production';
  }

  const manualStatus = order.manual_status || null;
  const effectiveStatus = manualStatus || autoEffectiveStatus;

  // Completed only once marked Delivered ("Product is delivered and its completed")
  const isCompleted = effectiveStatus === 'delivered';
  const isLate = effectiveStatus === 'late';
  const isDeliveredLate = isCompleted && isAutoLate;
  const isOverduePending = !isCompleted && isLate;

  return {
    effectiveStatus,
    effectiveLabel: ORDER_STATUS_LABEL_MAP[effectiveStatus] || 'Order Received',
    autoEffectiveStatus,
    autoLabel: ORDER_STATUS_LABEL_MAP[autoEffectiveStatus] || 'Order Received',
    isManual: Boolean(manualStatus),
    isCompleted,
    isLate,
    isAutoLate,
    isDeliveredLate,
    isOverduePending,
    isHighlightedRed: isLate,
    daysElapsed,
    deliveryDays,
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
 * Keyset-paginated reader for a Supabase REST table (avoids 1000-row cap).
 */
async function fetchAllKeyset(table, selectCols) {
  const pageSize = 1000;
  const all = [];
  let afterId = 0;

  while (true) {
    const url = `${SALES_SUPABASE_URL}/rest/v1/${table}?select=${encodeURIComponent(
      selectCols
    )}&id=gt.${afterId}&order=id.asc&limit=${pageSize}`;
    const res = await fetch(url, { headers: getHeaders() });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Supabase ${table} fetch failed (${res.status}): ${text || res.statusText}`);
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
 * Fetches all synced Sales Orders and their SKU line items from Sales Supabase.
 */
export async function fetchOrderTrackingData() {
  const orderCols = [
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
  ].join(',');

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

  const [orders, items] = await Promise.all([
    fetchAllKeyset('sales_orders', orderCols),
    fetchAllKeyset('sales_order_items', itemCols),
  ]);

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
      amount: Number(order.amount) || 0,
      source_label: SOURCE_DB_LABELS[order.source_db] || order.source_db,
      items: orderItems,
    };
  });

  return {
    orders: enriched,
    syncedAt: latestSyncedAt,
  };
}

/**
 * Updates `manual_status` on a Sales Order in Sales Supabase.
 * Pass `null` as `manualStatus` to reset back to automatic SQL-driven status.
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
    throw new Error(`Failed to update order status (${res.status}): ${text || res.statusText}`);
  }

  const rows = await res.json();
  return Array.isArray(rows) ? rows[0] : rows;
}
