// src/components/OrderTrackingDashboard.jsx
import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  LATE_THRESHOLD_DAYS,
  ORDER_STAGE_OPTIONS,
  computeOrderStatusMeta,
  formatYearMonthLabel,
  getLocalTodayIso,
  updateOrderManualStatus,
  updateOrderRemark,
} from '../utils/fetchOrderTracking';
import {
  buildOrderReceivedFilename,
  exportOrderReceivedExcel,
  getPendingOrderReceivedRows,
} from '../utils/exportOrderReceivedExcel';
import './OrderTrackingDashboard.css';

const PAGE_SIZE_OPTIONS = [15, 25, 50];

function formatRM(val) {
  const num = Number(val) || 0;
  return `RM ${num.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatQty(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('en-MY', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatDateDisplay(isoStr) {
  if (!isoStr) return '—';
  const [y, m, d] = String(isoStr).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
}

function formatTimestampShort(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-MY', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function DispatchSlaBadge({ meta }) {
  const { dispatchStatus, dispatchLabel, dispatchDays, daysElapsed, dispatchSource, isMissingInvoice } =
    meta;

  let subText = '';
  let tooltip = '';

  if (dispatchDays !== null) {
    subText = `${dispatchDays}d`;
    const via = dispatchSource === 'do' ? 'DO date (Invoice not issued)' : 'Invoice date';
    tooltip = `${dispatchLabel}: Dispatched in ${dispatchDays} calendar day${
      dispatchDays === 1 ? '' : 's'
    } via ${via} (target: ≤${LATE_THRESHOLD_DAYS}d)`;
  } else if (dispatchStatus === 'late') {
    subText = `${daysElapsed}d`;
    tooltip = `Late: ${daysElapsed} calendar days since SO and not yet dispatched (target: ≤${LATE_THRESHOLD_DAYS}d)`;
  } else {
    subText = `Day ${Math.max(0, daysElapsed)}/${LATE_THRESHOLD_DAYS}`;
    tooltip = `Pending: ${daysElapsed} calendar day${
      daysElapsed === 1 ? '' : 's'
    } since SO (target: ≤${LATE_THRESHOLD_DAYS}d)`;
  }

  return (
    <div className="ot-sla-wrap" title={tooltip}>
      <span className={`ot-sla-badge ot-sla-badge--${dispatchStatus}`}>
        <span className="ot-sla-dot" />
        <span>{dispatchLabel}</span>
        {subText && <span className="ot-sla-days">{subText}</span>}
      </span>
      {isMissingInvoice && (
        <span
          className="ot-no-inv-tag"
          title="Delivery Order exists without an Invoice — 7-day check is using the DO date"
        >
          Invoice not issued
        </span>
      )}
    </div>
  );
}

function StageBadgeMenu({
  order,
  meta,
  isSaving,
  isOpen,
  openUpward = false,
  onToggleOpen,
  onSelectStage,
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onToggleOpen(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen, onToggleOpen]);

  const badgeToneClass = `ot-badge--${meta.effectiveStage}`;

  let tooltipText = meta.effectiveStageLabel;
  if (meta.isManualStage) {
    tooltipText += ` • Manually set (Auto: ${meta.autoStageLabel})`;
  } else {
    tooltipText += ' • Auto from SQL';
  }

  return (
    <div
      className="ot-badge-cell"
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className={`ot-badge ${badgeToneClass} ${meta.isManualStage ? 'ot-badge--manual' : ''}`}
        onClick={() => onToggleOpen(isOpen ? null : order.id)}
        disabled={isSaving}
        title={tooltipText}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="ot-badge-dot" />
        <span className="ot-badge-text">
          {isSaving ? 'Saving...' : meta.effectiveStageLabel}
        </span>
        <svg
          className={`ot-badge-caret ${isOpen ? 'open' : ''}`}
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div
          className={`ot-status-menu ${openUpward ? 'ot-status-menu--up' : ''}`}
          role="listbox"
          aria-label="Change order stage"
        >
          {ORDER_STAGE_OPTIONS.map((opt) => {
            const isSelected = meta.effectiveStage === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`ot-status-option ot-status-option--${opt.value} ${
                  isSelected ? 'selected' : ''
                }`}
                onClick={() => onSelectStage(order, meta, opt)}
              >
                <span className={`ot-option-dot ot-option-dot--${opt.value}`} />
                <span className="ot-option-label">{opt.label}</span>
                <span className={`ot-option-mode ot-option-mode--${opt.mode}`}>
                  {opt.mode === 'manual' ? 'Manual' : 'Auto'}
                </span>
                {isSelected && <span className="ot-option-check">✓</span>}
              </button>
            );
          })}

          {meta.isManualStage && (
            <>
              <div className="ot-status-menu-divider" />
              <button
                type="button"
                className="ot-status-option ot-status-option--reset"
                onClick={() => onSelectStage(order, meta, null)}
              >
                <span className="ot-option-label">
                  Reset to Auto ({meta.autoStageLabel})
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function RemarkEditor({ order, isSaving, onSaveRemark }) {
  const [draft, setDraft] = useState(order.delivery_remark || '');

  useEffect(() => {
    setDraft(order.delivery_remark || '');
  }, [order.delivery_remark, order.id]);

  const savedVal = (order.delivery_remark || '').trim();
  const draftTrimmed = draft.trim();
  const isDirty = draftTrimmed !== savedVal;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isDirty || isSaving) return;
    onSaveRemark(order, draftTrimmed);
  };

  return (
    <form className="ot-remark-box" onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
      <div className="ot-remark-header">
        <span className="ot-remark-title">Remark / Delay Reason</span>
        {order.delivery_remark_updated_at && (
          <span className="ot-remark-audit">
            Updated {formatTimestampShort(order.delivery_remark_updated_at)}
            {order.delivery_remark_updated_by ? ` by ${order.delivery_remark_updated_by}` : ''}
          </span>
        )}
      </div>
      <div className="ot-remark-row">
        <input
          type="text"
          className="ot-remark-input"
          placeholder="Add production delay, road delay, or delivery note..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isSaving}
          maxLength={400}
        />
        <div className="ot-remark-actions">
          <button
            type="submit"
            className="ot-remark-save-btn"
            disabled={!isDirty || isSaving}
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          {savedVal && (
            <button
              type="button"
              className="ot-remark-clear-btn"
              disabled={isSaving}
              onClick={() => onSaveRemark(order, '')}
              title="Clear remark"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function OrderDetailContent({ order, meta, isSavingRemark, onSaveRemark, compactMobile = false }) {
  return (
    <div className={`ot-detail-panel ${compactMobile ? 'ot-detail-panel--mobile' : ''}`}>
      <div className="ot-detail-meta">
        <div className="ot-meta-chip">
          <span className="ot-meta-label">PO Code (Ref 1):</span>
          <span className="ot-meta-val">{order.po_code || '—'}</span>
        </div>
        <div className={`ot-meta-chip ${meta.isMissingInvoice ? 'ot-meta-chip--warn' : ''}`}>
          <span className="ot-meta-label">Invoice (Loading Day):</span>
          <span className="ot-meta-val">
            {order.has_invoice
              ? `${(order.invoice_nos || []).join(', ') || 'Issued'}${
                  order.first_invoice_date ? ` (${formatDateDisplay(order.first_invoice_date)})` : ''
                }`
              : meta.isMissingInvoice
                ? 'Invoice not issued (using DO date)'
                : 'Not yet issued'}
          </span>
        </div>
        <div className="ot-meta-chip">
          <span className="ot-meta-label">DO (Est. Delivery):</span>
          <span className="ot-meta-val">
            {order.has_do
              ? `${(order.do_nos || []).join(', ') || 'Issued'}${
                  order.first_do_date ? ` (${formatDateDisplay(order.first_do_date)})` : ''
                }`
              : 'Pending DO'}
          </span>
        </div>
        <div className="ot-meta-chip">
          <span className="ot-meta-label">Warehouse Dispatch:</span>
          <span className={`ot-meta-val ${meta.isLate ? 'ot-meta-val--late' : ''}`}>
            {meta.dispatchDays !== null
              ? `${meta.dispatchDays} day${meta.dispatchDays === 1 ? '' : 's'} (SO → ${
                  meta.dispatchSource === 'do' ? 'DO' : 'Invoice'
                })`
              : `${meta.daysElapsed} day${meta.daysElapsed === 1 ? '' : 's'} since SO (Not dispatched)`}
          </span>
        </div>
      </div>

      <RemarkEditor
        order={order}
        isSaving={isSavingRemark}
        onSaveRemark={onSaveRemark}
      />

      {compactMobile ? (
        <div className="ot-mobile-sku-list">
          <div className="ot-mobile-sku-heading">
            SKU Items ({(order.items || []).length})
          </div>
          {order.items && order.items.length > 0 ? (
            order.items.map((item) => (
              <div key={item.id || item.dtl_key} className="ot-mobile-sku-card">
                <div className="ot-mobile-sku-top">
                  <span className="ot-sku-code">{item.item_code}</span>
                  <span className="ot-mobile-sku-amt">{formatRM(item.amount)}</span>
                </div>
                <div className="ot-mobile-sku-desc">{item.item_desc || '—'}</div>
                <div className="ot-mobile-sku-metrics">
                  <span>
                    Ord:{' '}
                    <strong>
                      {formatQty(item.ordered_qty)}
                      {item.uom ? ` ${item.uom}` : ''}
                    </strong>
                  </span>
                  <span className="ot-delivered-qty">
                    Del: <strong>{formatQty(item.delivered_qty)}</strong>
                  </span>
                  <span
                    className={
                      item.balance_qty > 0 ? 'ot-balance-pending' : 'ot-balance-done'
                    }
                  >
                    Bal: <strong>{formatQty(item.balance_qty)}</strong>
                  </span>
                  <span>@ {formatRM(item.unit_price)}</span>
                </div>
              </div>
            ))
          ) : (
            <div className="ot-sku-empty">
              No SKU line items found for this Sales Order.
            </div>
          )}
        </div>
      ) : (
        <div className="ot-sku-table-wrap">
          {order.items && order.items.length > 0 ? (
            <table className="ot-sku-table">
              <thead>
                <tr>
                  <th>SKU Code</th>
                  <th>Description</th>
                  <th className="num">Ordered Qty</th>
                  <th className="num">Delivered Qty</th>
                  <th className="num">Balance Qty</th>
                  <th className="num">Unit Price</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id || item.dtl_key}>
                    <td className="ot-sku-code">{item.item_code}</td>
                    <td className="ot-sku-desc">{item.item_desc || '—'}</td>
                    <td className="num">
                      {formatQty(item.ordered_qty)}
                      {item.uom ? <span className="ot-uom"> {item.uom}</span> : null}
                    </td>
                    <td className="num ot-delivered-qty">
                      {formatQty(item.delivered_qty)}
                    </td>
                    <td
                      className={`num ${
                        item.balance_qty > 0 ? 'ot-balance-pending' : 'ot-balance-done'
                      }`}
                    >
                      {formatQty(item.balance_qty)}
                    </td>
                    <td className="num">{formatRM(item.unit_price)}</td>
                    <td className="num ot-sku-amount">{formatRM(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="ot-sku-empty">
              No SKU line items found for this Sales Order.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function OrderTrackingDashboard({
  orders = [],
  loading = false,
  error = null,
  onOrderUpdated,
  currentUserEmail = '',
  selectedMonth,
  sourceFilter: controlledSourceFilter,
  onSourceFilterChange,
  drillPreset = null,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [localSourceFilter, setLocalSourceFilter] = useState('ALL'); // 'ALL' | 'ACC-0002' | 'ACC-0006'
  const [localMonthFilter, setLocalMonthFilter] = useState('ALL'); // 'ALL' | 'YYYY-MM'
  const [stageFilter, setStageFilter] = useState('ALL'); // 'ALL' | 'order_received' | 'out_for_delivery' | 'delivered'
  const [dispatchFilter, setDispatchFilter] = useState('ALL'); // 'ALL' | 'on_track' | 'on_time' | 'late' | 'missing_invoice'
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [openMenuOrderId, setOpenMenuOrderId] = useState(null);
  const [savingOrderIds, setSavingOrderIds] = useState(() => new Set());
  const [savingRemarkIds, setSavingRemarkIds] = useState(() => new Set());
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [toastError, setToastError] = useState(null);
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  const isMonthControlled = selectedMonth !== undefined;
  const monthFilter = isMonthControlled ? selectedMonth : localMonthFilter;
  const sourceFilter =
    controlledSourceFilter !== undefined ? controlledSourceFilter : localSourceFilter;
  const setSourceFilter = (next) => {
    if (onSourceFilterChange) onSourceFilterChange(next);
    else setLocalSourceFilter(next);
  };

  // Apply drill-down filters when clicking a KPI card or Customer card on the Dashboard tab
  useEffect(() => {
    if (!drillPreset) return;
    if (drillPreset.stageFilter !== undefined) setStageFilter(drillPreset.stageFilter);
    if (drillPreset.dispatchFilter !== undefined) setDispatchFilter(drillPreset.dispatchFilter);
    if (drillPreset.searchQuery !== undefined) setSearchQuery(drillPreset.searchQuery);
  }, [drillPreset]);

  const todayIso = getLocalTodayIso();

  // Attach computed status metadata to every order
  const enrichedOrders = useMemo(() => {
    return orders.map((order) => ({
      order,
      meta: computeOrderStatusMeta(order, todayIso),
    }));
  }, [orders, todayIso]);

  // Orders eligible for the Order Received Excel export (respects active Month & WMG/WMD filter,
  // strictly no Invoice & no DO, and excludes manually marked Delivered / Out for Delivery)
  const pendingOrderReceivedRows = useMemo(
    () =>
      getPendingOrderReceivedRows(enrichedOrders, {
        sourceFilter,
        monthFilter,
        todayIso,
      }),
    [enrichedOrders, sourceFilter, monthFilter, todayIso]
  );

  const exportPreviewFilename = useMemo(
    () =>
      buildOrderReceivedFilename({
        sourceFilter,
        monthFilter,
        todayIso,
      }),
    [sourceFilter, monthFilter, todayIso]
  );

  // Dynamic YYYY-MM month list built automatically from synced SQL orders (Nov 2026 -> Dec 2026 -> Jan 2027 -> ...)
  const availableYearMonths = useMemo(() => {
    const set = new Set();
    for (const { meta } of enrichedOrders) {
      if (meta.yearMonth && meta.yearMonth >= '2026-11') {
        set.add(meta.yearMonth);
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a)); // Newest month first
  }, [enrichedOrders]);

  // Keep local monthFilter valid if uncontrolled
  useEffect(() => {
    if (
      !isMonthControlled &&
      localMonthFilter !== 'ALL' &&
      availableYearMonths.length > 0 &&
      !availableYearMonths.includes(localMonthFilter)
    ) {
      setLocalMonthFilter('ALL');
    }
  }, [isMonthControlled, availableYearMonths, localMonthFilter]);

  // Summary counts (respecting source DB & month filters)
  const summaryStats = useMemo(() => {
    const scoped = enrichedOrders.filter(({ order, meta }) => {
      if (sourceFilter !== 'ALL' && order.source_db !== sourceFilter) return false;
      if (monthFilter !== 'ALL' && meta.yearMonth !== monthFilter) return false;
      return true;
    });

    const byStage = {
      order_received: 0,
      out_for_delivery: 0,
      delivered: 0,
    };
    const byDispatch = {
      on_track: 0,
      on_time: 0,
      late: 0,
      missing_invoice: 0,
    };
    let dispatchedTotal = 0;
    let dispatchedOnTime = 0;

    for (const { meta } of scoped) {
      if (byStage[meta.effectiveStage] !== undefined) {
        byStage[meta.effectiveStage] += 1;
      }
      if (byDispatch[meta.dispatchStatus] !== undefined) {
        byDispatch[meta.dispatchStatus] += 1;
      }
      if (meta.isMissingInvoice) {
        byDispatch.missing_invoice += 1;
      }
      if (meta.dispatchDays !== null) {
        dispatchedTotal += 1;
        if (meta.isOnTime) dispatchedOnTime += 1;
      }
    }

    const onTimeRate =
      dispatchedTotal > 0 ? Math.round((dispatchedOnTime / dispatchedTotal) * 100) : null;

    return {
      total: scoped.length,
      byStage,
      byDispatch,
      dispatchedTotal,
      onTimeRate,
    };
  }, [enrichedOrders, sourceFilter, monthFilter]);

  // Filter and sort:
  // 1. Active & Late orders on TOP (descending by SO date)
  // 2. Active & On Track / On Time orders in MIDDLE (descending by SO date)
  // 3. Completed (Delivered) orders at BOTTOM (descending by SO date)
  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = enrichedOrders.filter(({ order, meta }) => {
      if (sourceFilter !== 'ALL' && order.source_db !== sourceFilter) return false;
      if (monthFilter !== 'ALL' && meta.yearMonth !== monthFilter) return false;
      if (stageFilter !== 'ALL' && meta.effectiveStage !== stageFilter) return false;

      if (dispatchFilter === 'missing_invoice') {
        if (!meta.isMissingInvoice) return false;
      } else if (dispatchFilter !== 'ALL' && meta.dispatchStatus !== dispatchFilter) {
        return false;
      }

      if (q) {
        const matchesHeader =
          String(order.doc_no || '').toLowerCase().includes(q) ||
          String(order.company_name || '').toLowerCase().includes(q) ||
          String(order.company_code || '').toLowerCase().includes(q) ||
          String(order.po_code || '').toLowerCase().includes(q) ||
          String(order.delivery_remark || '').toLowerCase().includes(q) ||
          (order.invoice_nos || []).some((inv) => String(inv).toLowerCase().includes(q)) ||
          (order.do_nos || []).some((dno) => String(dno).toLowerCase().includes(q));
        if (matchesHeader) return true;

        const matchesItem = (order.items || []).some(
          (it) =>
            String(it.item_code || '').toLowerCase().includes(q) ||
            String(it.item_desc || '').toLowerCase().includes(q)
        );
        return matchesItem;
      }

      return true;
    });

    const getSortTier = (meta) => {
      if (meta.isOverdueActive) return 0; // Active & Late on top for director attention
      if (!meta.isCompleted) return 1; // Active On Track / On Time
      return 2; // Delivered at bottom
    };

    filtered.sort((a, b) => {
      const tierDiff = getSortTier(a.meta) - getSortTier(b.meta);
      if (tierDiff !== 0) return tierDiff;

      const dateA = String(a.order.doc_date || '').slice(0, 10);
      const dateB = String(b.order.doc_date || '').slice(0, 10);
      if (dateA !== dateB) {
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateB.localeCompare(dateA);
      }

      const docNoCmp = String(b.order.doc_no || '').localeCompare(
        String(a.order.doc_no || ''),
        undefined,
        { numeric: true, sensitivity: 'base' }
      );
      if (docNoCmp !== 0) return docNoCmp;

      return (Number(b.order.doc_key) || 0) - (Number(a.order.doc_key) || 0);
    });

    return filtered;
  }, [enrichedOrders, sourceFilter, monthFilter, stageFilter, dispatchFilter, searchQuery]);

  // Reset to page 1 whenever filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sourceFilter, monthFilter, stageFilter, dispatchFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const toggleExpand = (orderId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const handleStageChange = async (order, meta, selectedOption) => {
    setOpenMenuOrderId(null);
    setToastError(null);

    const nextManualStatus =
      selectedOption === null
        ? null
        : selectedOption.mode === 'auto' && selectedOption.value === meta.autoStage
          ? null
          : selectedOption.value;

    if ((order.manual_status || null) === nextManualStatus) {
      return;
    }

    setSavingOrderIds((prev) => {
      const next = new Set(prev);
      next.add(order.id);
      return next;
    });

    try {
      const updated = await updateOrderManualStatus(
        order.id,
        nextManualStatus,
        currentUserEmail
      );
      if (onOrderUpdated) {
        onOrderUpdated(order.id, {
          manual_status: updated?.manual_status ?? nextManualStatus,
          manual_status_updated_by:
            updated?.manual_status_updated_by ?? (nextManualStatus ? currentUserEmail : null),
          manual_status_updated_at:
            updated?.manual_status_updated_at ?? (nextManualStatus ? new Date().toISOString() : null),
        });
      }
    } catch (err) {
      console.error('Stage update failed:', err);
      setToastError(err?.message || 'Failed to save order stage.');
    } finally {
      setSavingOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  const handleSaveRemark = async (order, remarkText) => {
    setToastError(null);
    setSavingRemarkIds((prev) => {
      const next = new Set(prev);
      next.add(order.id);
      return next;
    });

    try {
      const updated = await updateOrderRemark(order.id, remarkText, currentUserEmail);
      const cleaned = String(remarkText || '').trim() || null;
      if (onOrderUpdated) {
        onOrderUpdated(order.id, {
          delivery_remark: updated?.delivery_remark ?? cleaned,
          delivery_remark_updated_by:
            updated?.delivery_remark_updated_by ?? (cleaned ? currentUserEmail : null),
          delivery_remark_updated_at:
            updated?.delivery_remark_updated_at ?? (cleaned ? new Date().toISOString() : null),
        });
      }
    } catch (err) {
      console.error('Remark update failed:', err);
      setToastError(err?.message || 'Failed to save remark.');
    } finally {
      setSavingRemarkIds((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  const handleExportOrderReceivedExcel = async () => {
    if (isExportingExcel || pendingOrderReceivedRows.length === 0) return;
    setToastError(null);
    setIsExportingExcel(true);
    try {
      await exportOrderReceivedExcel(enrichedOrders, {
        sourceFilter,
        monthFilter,
        todayIso,
      });
    } catch (err) {
      console.error('Excel export failed:', err);
      setToastError(err?.message || 'Failed to export Order Received Excel file.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const startIdx = filteredAndSorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filteredAndSorted.length);

  return (
    <div className="ot-dashboard">
      {/* Top Control & Filter Bar */}
      <div className="ot-top-bar">
        <div className="ot-controls-actions">
          {/* Search Input */}
          <div className="ot-search-box">
            <span className="ot-search-icon" aria-hidden="true">🔍</span>
            <input
              type="text"
              className="ot-search-input"
              placeholder="Search SO, company, PO, SKU, remark..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="ot-clear-search"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          <div className="ot-controls-filters-row">
            {/* Dynamic Month Dropdown (only shown when not controlled by top header bar) */}
            {!isMonthControlled && (
              <select
                className="ot-status-filter-select ot-month-select"
                value={monthFilter}
                onChange={(e) => setLocalMonthFilter(e.target.value)}
                aria-label="Filter by month"
              >
                <option value="ALL">All Months (Nov 2026+)</option>
                {availableYearMonths.map((ym) => (
                  <option key={ym} value={ym}>
                    {formatYearMonthLabel(ym)}
                  </option>
                ))}
              </select>
            )}

            {/* Source DB Toggle */}
            <div className="ot-source-pills" role="group" aria-label="Filter by SQL database">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'ACC-0002', label: 'WMG' },
                { id: 'ACC-0006', label: 'WMD' },
              ].map((src) => (
                <button
                  key={src.id}
                  type="button"
                  className={`ot-source-pill ${sourceFilter === src.id ? 'active' : ''}`}
                  onClick={() => setSourceFilter(src.id)}
                >
                  {src.label}
                </button>
              ))}
            </div>

            {/* Order Stage Dropdown */}
            <select
              className="ot-status-filter-select"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              aria-label="Filter by order stage"
            >
              <option value="ALL">All Stages ({summaryStats.total})</option>
              <option value="order_received">
                Order Received ({summaryStats.byStage.order_received})
              </option>
              <option value="out_for_delivery">
                Out for Delivery ({summaryStats.byStage.out_for_delivery})
              </option>
              <option value="delivered">Delivered ({summaryStats.byStage.delivered})</option>
            </select>

            {/* Dispatch SLA Dropdown */}
            <select
              className="ot-status-filter-select"
              value={dispatchFilter}
              onChange={(e) => setDispatchFilter(e.target.value)}
              aria-label="Filter by dispatch status"
            >
              <option value="ALL">All Dispatch ({summaryStats.total})</option>
              <option value="on_track">Pending ≤7d ({summaryStats.byDispatch.on_track})</option>
              <option value="on_time">On Time ≤7d ({summaryStats.byDispatch.on_time})</option>
              <option value="late">Late &gt;7d ({summaryStats.byDispatch.late})</option>
              <option value="missing_invoice">
                Invoice Not Issued ({summaryStats.byDispatch.missing_invoice})
              </option>
            </select>

            {/* Export Order Received (no Invoice & no DO) to Excel */}
            <button
              type="button"
              className="ot-export-excel-btn"
              onClick={handleExportOrderReceivedExcel}
              disabled={isExportingExcel || pendingOrderReceivedRows.length === 0}
              title={
                pendingOrderReceivedRows.length > 0
                  ? `Export ${pendingOrderReceivedRows.length} Order Received order${
                      pendingOrderReceivedRows.length === 1 ? '' : 's'
                    } (no Invoice & no DO, excluding Delivered / Out for Delivery) as ${exportPreviewFilename}`
                  : 'No Order Received orders (without Invoice/DO) in the current Month & Entity filter'
              }
            >
              <svg
                className="ot-export-excel-icon"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <path d="M12 18v-6" />
                <path d="m9 15 3 3 3-3" />
              </svg>
              <span>{isExportingExcel ? 'Exporting...' : 'Order Received (.xlsx)'}</span>
              <span className="ot-export-excel-count">{pendingOrderReceivedRows.length}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {(error || toastError) && (
        <div className="ot-error-banner" role="alert">
          <span>⚠️ {toastError || error}</span>
          {toastError && (
            <button
              type="button"
              className="ot-error-dismiss"
              onClick={() => setToastError(null)}
            >
              ✕
            </button>
          )}
        </div>
      )}

      {/* Main Card: Responsive Scrollable Table across all screen sizes */}
      <div className="ot-table-card">
        <div className="ot-table-mobile-hint" aria-hidden="true">
          <span>
            Orders ({startIdx}–{endIdx} of {filteredAndSorted.length})
          </span>
        </div>

        <div className={`ot-table-scroll ${openMenuOrderId ? 'ot-table-scroll--menu-open' : ''}`}>
          <table className="ot-table">
            <thead>
              <tr>
                <th className="ot-col-expand ot-sticky-expand" aria-label="Expand" />
                <th className="ot-col-so ot-sticky-so">Sales Order No</th>
                <th className="ot-col-date">SO Date</th>
                <th className="ot-col-date">Est. Delivery</th>
                <th className="ot-col-company">Company</th>
                <th className="ot-col-amount">Amount</th>
                <th className="ot-col-sla">Dispatch (7d)</th>
                <th className="ot-col-status">Order Stage</th>
              </tr>
            </thead>
            <tbody>
              {loading && orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="ot-empty-cell">
                    <div className="ot-empty-state">
                      <div className="ot-empty-title">Loading Sales Orders...</div>
                      <div className="ot-empty-sub">Fetching synced orders from Nov 2026 onward</div>
                    </div>
                  </td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="ot-empty-cell">
                    <div className="ot-empty-state">
                      <div className="ot-empty-title">
                        {orders.length === 0
                          ? 'No Sales Orders synced yet (Nov 2026+)'
                          : 'No matching orders found'}
                      </div>
                      <div className="ot-empty-sub">
                        {orders.length === 0
                          ? 'Add SALES_SUPABASE_URL and SALES_SUPABASE_SERVICE_ROLE_KEY to your server sync .env and run sync_to_supabase.exe to populate orders from Nov 2026 onward.'
                          : 'Try clearing your search or status filter.'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                pageRows.map(({ order, meta }, idx) => {
                  const isExpanded = expandedIds.has(order.id);
                  const isSaving = savingOrderIds.has(order.id);
                  const isSavingRemark = savingRemarkIds.has(order.id);
                  const openUpward = pageRows.length > 3 && idx >= pageRows.length - 3;
                  const prevRow = idx > 0 ? pageRows[idx - 1] : null;
                  const showCompletedDivider =
                    meta.isCompleted &&
                    (prevRow
                      ? !prevRow.meta.isCompleted
                      : safePage > 1 &&
                        !filteredAndSorted[(safePage - 1) * pageSize - 1]?.meta.isCompleted);

                  const rowClasses = [
                    'ot-order-row',
                    isExpanded ? 'ot-order-row--expanded' : '',
                    meta.isHighlightedRed ? 'ot-order-row--overdue' : '',
                    meta.isCompleted ? 'ot-order-row--completed' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  const hasRemark = Boolean(order.delivery_remark && order.delivery_remark.trim());

                  return (
                    <React.Fragment key={order.id}>
                      {showCompletedDivider && (
                        <tr className="ot-section-divider-row">
                          <td colSpan={8}>
                            <div className="ot-section-divider-inner">
                              <span>Completed Orders (Delivered)</span>
                            </div>
                          </td>
                        </tr>
                      )}

                      <tr
                        className={rowClasses}
                        onClick={() => toggleExpand(order.id)}
                        aria-expanded={isExpanded}
                      >
                        <td className="ot-col-expand ot-sticky-expand">
                          <span className={`ot-chevron ${isExpanded ? 'expanded' : ''}`}>
                            ▸
                          </span>
                        </td>
                        <td className="ot-col-so ot-sticky-so">
                          <div className="ot-so-primary">
                            <span className="ot-so-no">{order.doc_no}</span>
                            <span className={`ot-db-tag ot-db-tag--${order.source_label.toLowerCase()}`}>
                              {order.source_label}
                            </span>
                            {hasRemark && (
                              <span
                                className="ot-remark-indicator"
                                title={`Remark: ${order.delivery_remark}`}
                              >
                                💬
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="ot-col-date">{formatDateDisplay(order.doc_date)}</td>
                        <td className="ot-col-date ot-col-est-date">
                          {meta.estDeliveryDate ? formatDateDisplay(meta.estDeliveryDate) : '—'}
                        </td>
                        <td className="ot-col-company">
                          <div className="ot-company-cell">
                            <span className="ot-company-name" title={order.company_name}>
                              {order.company_name || order.company_code || '—'}
                            </span>
                            {hasRemark && (
                              <span className="ot-company-remark" title={order.delivery_remark}>
                                {order.delivery_remark}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="ot-col-amount">{formatRM(order.amount)}</td>
                        <td className="ot-col-sla">
                          <DispatchSlaBadge meta={meta} />
                        </td>
                        <td className="ot-col-status">
                          <StageBadgeMenu
                            order={order}
                            meta={meta}
                            isSaving={isSaving}
                            isOpen={openMenuOrderId === order.id}
                            openUpward={openUpward}
                            onToggleOpen={setOpenMenuOrderId}
                            onSelectStage={handleStageChange}
                          />
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="ot-detail-row">
                          <td colSpan={8} className="ot-detail-cell">
                            <OrderDetailContent
                              order={order}
                              meta={meta}
                              isSavingRemark={isSavingRemark}
                              onSaveRemark={handleSaveRemark}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer with Prev / Next Arrows */}
        <div className="ot-pagination-bar">
          <div className="ot-pagination-info">
            Showing <strong>{startIdx}</strong>–<strong>{endIdx}</strong> of{' '}
            <strong>{filteredAndSorted.length}</strong> orders
          </div>

          <div className="ot-pagination-controls">
            <label className="ot-pagesize-label">
              <span>Rows:</span>
              <select
                className="ot-pagesize-select"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
              >
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <div className="ot-page-arrows">
              <button
                type="button"
                className="ot-arrow-btn"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                aria-label="Previous page"
                title="Previous page"
              >
                ←
              </button>
              <span className="ot-page-indicator">
                Page <strong>{safePage}</strong> / {totalPages}
              </span>
              <button
                type="button"
                className="ot-arrow-btn"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                aria-label="Next page"
                title="Next page"
              >
                →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderTrackingDashboard;
