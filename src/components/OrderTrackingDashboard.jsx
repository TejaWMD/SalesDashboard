// src/components/OrderTrackingDashboard.jsx
import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  ORDER_STATUS_OPTIONS,
  computeOrderStatusMeta,
  getLocalTodayIso,
  updateOrderManualStatus,
} from '../utils/fetchOrderTracking';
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

function formatSyncedTime(isoStr) {
  if (!isoStr) return 'Not synced yet';
  try {
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return isoStr;
    return dt.toLocaleString('en-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

function StatusBadgeMenu({
  order,
  meta,
  isSaving,
  isOpen,
  onToggleOpen,
  onSelectStatus,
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

  const badgeToneClass = `ot-badge--${meta.effectiveStatus}`;

  let tooltipText = meta.effectiveLabel;
  if (meta.isDeliveredLate) {
    tooltipText = `Delivered Late (DO issued ${meta.deliveryDays} days after SO)`;
  } else if (meta.isOverduePending) {
    tooltipText = `Overdue: ${meta.daysElapsed} days since SO (limit: 7 days)`;
  } else if (meta.isCompleted && meta.deliveryDays !== null) {
    tooltipText = `Delivered in ${meta.deliveryDays} day${meta.deliveryDays === 1 ? '' : 's'}`;
  }
  if (meta.isManual) {
    tooltipText += ` • Manually set (Auto: ${meta.autoLabel})`;
  }

  return (
    <div
      className="ot-badge-cell"
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className={`ot-badge ${badgeToneClass} ${meta.isManual ? 'ot-badge--manual' : ''}`}
        onClick={() => onToggleOpen(isOpen ? null : order.id)}
        disabled={isSaving}
        title={tooltipText}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="ot-badge-dot" />
        <span className="ot-badge-text">
          {isSaving ? 'Saving...' : meta.effectiveLabel}
        </span>
        {meta.isDeliveredLate && !isSaving && (
          <span className="ot-badge-subtag">DO</span>
        )}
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
        <div className="ot-status-menu" role="listbox" aria-label="Change order status">
          {ORDER_STATUS_OPTIONS.map((opt) => {
            const isSelected = meta.effectiveStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`ot-status-option ot-status-option--${opt.value} ${
                  isSelected ? 'selected' : ''
                }`}
                onClick={() => onSelectStatus(order, opt.value)}
              >
                <span className={`ot-option-dot ot-option-dot--${opt.value}`} />
                <span className="ot-option-label">{opt.label}</span>
                {isSelected && <span className="ot-option-check">✓</span>}
              </button>
            );
          })}

          {meta.isManual && (
            <>
              <div className="ot-status-menu-divider" />
              <button
                type="button"
                className="ot-status-option ot-status-option--reset"
                onClick={() => onSelectStatus(order, null)}
              >
                <span className="ot-option-label">
                  Reset to Auto ({meta.autoLabel})
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function OrderTrackingDashboard({
  orders = [],
  syncedAt = null,
  loading = false,
  error = null,
  onRefresh,
  onOrderUpdated,
  currentUserEmail = '',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL'); // 'ALL' | 'ACC-0002' | 'ACC-0006'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'COMPLETED' | status value
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [openMenuOrderId, setOpenMenuOrderId] = useState(null);
  const [savingOrderIds, setSavingOrderIds] = useState(() => new Set());
  const [toastError, setToastError] = useState(null);
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  const todayIso = getLocalTodayIso();

  // Attach computed status metadata to every order
  const enrichedOrders = useMemo(() => {
    return orders.map((order) => ({
      order,
      meta: computeOrderStatusMeta(order, todayIso),
    }));
  }, [orders, todayIso]);

  // Summary counts (respecting source DB filter)
  const summaryStats = useMemo(() => {
    const scoped =
      sourceFilter === 'ALL'
        ? enrichedOrders
        : enrichedOrders.filter((e) => e.order.source_db === sourceFilter);

    let pendingCount = 0;
    let overduePendingCount = 0;
    let deliveredLateCount = 0;
    let completedCount = 0;

    for (const { meta } of scoped) {
      if (meta.isCompleted) {
        completedCount += 1;
        if (meta.isDeliveredLate) deliveredLateCount += 1;
      } else {
        pendingCount += 1;
        if (meta.isOverduePending) overduePendingCount += 1;
      }
    }

    return {
      total: scoped.length,
      pending: pendingCount,
      overduePending: overduePendingCount,
      lateTotal: overduePendingCount + deliveredLateCount,
      completed: completedCount,
    };
  }, [enrichedOrders, sourceFilter]);

  // Filter and sort:
  // 1. Incomplete orders on TOP (Late/overdue first, oldest overdue first; then other pending newest first)
  // 2. Completed orders at BOTTOM (newest first)
  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = enrichedOrders.filter(({ order, meta }) => {
      if (sourceFilter !== 'ALL' && order.source_db !== sourceFilter) return false;

      if (statusFilter === 'PENDING' && meta.isCompleted) return false;
      if (statusFilter === 'COMPLETED' && !meta.isCompleted) return false;
      if (
        statusFilter !== 'ALL' &&
        statusFilter !== 'PENDING' &&
        statusFilter !== 'COMPLETED' &&
        meta.effectiveStatus !== statusFilter
      ) {
        return false;
      }

      if (q) {
        const matchesHeader =
          String(order.doc_no || '').toLowerCase().includes(q) ||
          String(order.company_name || '').toLowerCase().includes(q) ||
          String(order.company_code || '').toLowerCase().includes(q) ||
          String(order.po_code || '').toLowerCase().includes(q);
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

    filtered.sort((a, b) => {
      // Incomplete first, completed at bottom
      if (a.meta.isCompleted !== b.meta.isCompleted) {
        return a.meta.isCompleted ? 1 : -1;
      }

      // Within incomplete: overdue/late orders pinned at the very top (oldest first)
      if (!a.meta.isCompleted) {
        if (a.meta.isLate !== b.meta.isLate) {
          return a.meta.isLate ? -1 : 1;
        }
        if (a.meta.isLate && b.meta.isLate) {
          const dateCmpAsc = String(a.order.doc_date || '').localeCompare(
            String(b.order.doc_date || '')
          );
          if (dateCmpAsc !== 0) return dateCmpAsc;
          return String(a.order.doc_no || '').localeCompare(String(b.order.doc_no || ''));
        }
      }

      // Default ordering within group: newest date first, then doc_no descending
      const dateCmpDesc = String(b.order.doc_date || '').localeCompare(
        String(a.order.doc_date || '')
      );
      if (dateCmpDesc !== 0) return dateCmpDesc;
      return String(b.order.doc_no || '').localeCompare(String(a.order.doc_no || ''));
    });

    return filtered;
  }, [enrichedOrders, sourceFilter, statusFilter, searchQuery]);

  // Reset to page 1 whenever filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sourceFilter, statusFilter, pageSize]);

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

  const handleStatusChange = async (order, nextManualStatus) => {
    setOpenMenuOrderId(null);
    setToastError(null);

    // If selecting the same status that is already active in auto mode (and not currently manual),
    // still allow explicitly setting it or skip no-op when manual already matches
    if (order.manual_status === nextManualStatus) {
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
      console.error('Status update failed:', err);
      setToastError(err?.message || 'Failed to save status change.');
    } finally {
      setSavingOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  const startIdx = filteredAndSorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filteredAndSorted.length);

  return (
    <div className="ot-dashboard">
      {/* Top Control & Filter Bar */}
      <div className="ot-top-bar">
        <div className="ot-title-group">
          <div className="ot-title-row">
            <h2 className="ot-title">Order Tracking</h2>
            <span className="ot-sync-pill" title={syncedAt || ''}>
              SQL Sync: {formatSyncedTime(syncedAt)}
            </span>
          </div>
          <div className="ot-summary-pills">
            <button
              type="button"
              className={`ot-stat-pill ${statusFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ALL')}
            >
              All <strong>{summaryStats.total}</strong>
            </button>
            <button
              type="button"
              className={`ot-stat-pill ot-stat-pill--pending ${
                statusFilter === 'PENDING' ? 'active' : ''
              }`}
              onClick={() => setStatusFilter('PENDING')}
            >
              In Progress <strong>{summaryStats.pending}</strong>
            </button>
            <button
              type="button"
              className={`ot-stat-pill ot-stat-pill--late ${
                statusFilter === 'late' ? 'active' : ''
              }`}
              onClick={() => setStatusFilter('late')}
            >
              Late (&gt;7d) <strong>{summaryStats.lateTotal}</strong>
            </button>
            <button
              type="button"
              className={`ot-stat-pill ot-stat-pill--completed ${
                statusFilter === 'COMPLETED' ? 'active' : ''
              }`}
              onClick={() => setStatusFilter('COMPLETED')}
            >
              Completed <strong>{summaryStats.completed}</strong>
            </button>
          </div>
        </div>

        <div className="ot-controls-actions">
          {/* Search Input */}
          <div className="ot-search-box">
            <span className="ot-search-icon" aria-hidden="true">🔍</span>
            <input
              type="text"
              className="ot-search-input"
              placeholder="Search SO, company, PO, SKU..."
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

          {/* Status Dropdown */}
          <select
            className="ot-status-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Not Completed Only</option>
            <option value="COMPLETED">Completed Only</option>
            {ORDER_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Manual Refresh Button */}
          {onRefresh && (
            <button
              type="button"
              className="ot-refresh-btn"
              onClick={onRefresh}
              disabled={loading}
              title="Refresh orders from Supabase"
            >
              <span className={loading ? 'ot-spin' : ''}>↻</span>
              <span>{loading ? 'Loading...' : 'Refresh'}</span>
            </button>
          )}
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

      {/* Main Table Card */}
      <div className="ot-table-card">
        <div className="ot-table-scroll">
          <table className="ot-table">
            <thead>
              <tr>
                <th className="ot-col-expand" aria-label="Expand" />
                <th className="ot-col-so">Sales Order No</th>
                <th className="ot-col-date">Date</th>
                <th className="ot-col-company">Company</th>
                <th className="ot-col-amount">Amount</th>
                <th className="ot-col-status">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="ot-empty-cell">
                    <div className="ot-empty-state">
                      <div className="ot-empty-title">Loading Sales Orders...</div>
                      <div className="ot-empty-sub">Fetching synced orders from Sales Supabase</div>
                    </div>
                  </td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="ot-empty-cell">
                    <div className="ot-empty-state">
                      <div className="ot-empty-title">
                        {orders.length === 0
                          ? 'No Sales Orders synced yet'
                          : 'No matching orders found'}
                      </div>
                      <div className="ot-empty-sub">
                        {orders.length === 0
                          ? 'Add SALES_SUPABASE_URL and SALES_SUPABASE_SERVICE_ROLE_KEY to your server sync .env and run sync_to_supabase.exe to populate orders from Jan 2026 onward.'
                          : 'Try clearing your search or status filter.'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                pageRows.map(({ order, meta }, idx) => {
                  const isExpanded = expandedIds.has(order.id);
                  const isSaving = savingOrderIds.has(order.id);
                  const prevRow = idx > 0 ? pageRows[idx - 1] : null;
                  const showCompletedDivider =
                    meta.isCompleted &&
                    (prevRow ? !prevRow.meta.isCompleted : safePage > 1 && !filteredAndSorted[(safePage - 1) * pageSize - 1]?.meta.isCompleted);

                  const rowClasses = [
                    'ot-order-row',
                    isExpanded ? 'ot-order-row--expanded' : '',
                    meta.isOverduePending ? 'ot-order-row--overdue' : '',
                    meta.isDeliveredLate ? 'ot-order-row--delivered-late' : '',
                    meta.isCompleted && !meta.isDeliveredLate ? 'ot-order-row--completed' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <React.Fragment key={order.id}>
                      {showCompletedDivider && (
                        <tr className="ot-section-divider-row">
                          <td colSpan={6}>
                            <div className="ot-section-divider-inner">
                              <span>Completed Orders</span>
                            </div>
                          </td>
                        </tr>
                      )}

                      <tr
                        className={rowClasses}
                        onClick={() => toggleExpand(order.id)}
                        aria-expanded={isExpanded}
                      >
                        <td className="ot-col-expand">
                          <span className={`ot-chevron ${isExpanded ? 'expanded' : ''}`}>
                            ▸
                          </span>
                        </td>
                        <td className="ot-col-so">
                          <div className="ot-so-primary">
                            <span className="ot-so-no">{order.doc_no}</span>
                            <span className={`ot-db-tag ot-db-tag--${order.source_label.toLowerCase()}`}>
                              {order.source_label}
                            </span>
                          </div>
                        </td>
                        <td className="ot-col-date">{formatDateDisplay(order.doc_date)}</td>
                        <td className="ot-col-company">
                          <span className="ot-company-name" title={order.company_name}>
                            {order.company_name || order.company_code || '—'}
                          </span>
                        </td>
                        <td className="ot-col-amount">{formatRM(order.amount)}</td>
                        <td className="ot-col-status">
                          <StatusBadgeMenu
                            order={order}
                            meta={meta}
                            isSaving={isSaving}
                            isOpen={openMenuOrderId === order.id}
                            onToggleOpen={setOpenMenuOrderId}
                            onSelectStatus={handleStatusChange}
                          />
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="ot-detail-row">
                          <td colSpan={6} className="ot-detail-cell">
                            <div className="ot-detail-panel">
                              <div className="ot-detail-meta">
                                <div className="ot-meta-chip">
                                  <span className="ot-meta-label">PO Code (Ref 1):</span>
                                  <span className="ot-meta-val">{order.po_code || '—'}</span>
                                </div>
                                <div className="ot-meta-chip">
                                  <span className="ot-meta-label">Invoice:</span>
                                  <span className="ot-meta-val">
                                    {order.has_invoice
                                      ? `${(order.invoice_nos || []).join(', ') || 'Issued'}${
                                          order.first_invoice_date
                                            ? ` (${formatDateDisplay(order.first_invoice_date)})`
                                            : ''
                                        }`
                                      : 'Not yet issued'}
                                  </span>
                                </div>
                                <div className="ot-meta-chip">
                                  <span className="ot-meta-label">Delivery Order:</span>
                                  <span className="ot-meta-val">
                                    {order.has_do
                                      ? `${(order.do_nos || []).join(', ') || 'Issued'}${
                                          order.first_do_date
                                            ? ` (${formatDateDisplay(order.first_do_date)})`
                                            : ''
                                        }`
                                      : 'Pending DO'}
                                  </span>
                                </div>
                                <div className="ot-meta-chip">
                                  <span className="ot-meta-label">Lead Time:</span>
                                  <span
                                    className={`ot-meta-val ${
                                      meta.isLate ? 'ot-meta-val--late' : ''
                                    }`}
                                  >
                                    {meta.deliveryDays !== null
                                      ? `${meta.deliveryDays} day${meta.deliveryDays === 1 ? '' : 's'} to DO`
                                      : `${meta.daysElapsed} day${meta.daysElapsed === 1 ? '' : 's'} since SO`}
                                  </span>
                                </div>
                              </div>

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
                                            {item.uom ? (
                                              <span className="ot-uom"> {item.uom}</span>
                                            ) : null}
                                          </td>
                                          <td className="num ot-delivered-qty">
                                            {formatQty(item.delivered_qty)}
                                          </td>
                                          <td
                                            className={`num ${
                                              item.balance_qty > 0
                                                ? 'ot-balance-pending'
                                                : 'ot-balance-done'
                                            }`}
                                          >
                                            {formatQty(item.balance_qty)}
                                          </td>
                                          <td className="num">{formatRM(item.unit_price)}</td>
                                          <td className="num ot-sku-amount">
                                            {formatRM(item.amount)}
                                          </td>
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
                            </div>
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
