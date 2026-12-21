// src/components/CnVsCollectionDashboard.jsx
import React, { useMemo, useState } from 'react';
import KpiCard from './KpiCard';
import { formatCurrency, formatPercent } from '../utils/fetchSheet';
import { normalizeCustomerMatchKey } from '../utils/fetchCreditNote';
import './OverviewDashboard.css';
import './TableDashboard.css';
import './CnVsCollectionDashboard.css';

function cnRatioStatus(pct) {
  if (pct === null || pct === undefined || isNaN(pct)) return 'neutral';
  if (pct >= 30) return 'danger';
  if (pct >= 15) return 'warning';
  if (pct >= 5) return 'primary';
  return 'success';
}

function CnVsCollectionDashboard({
  paymentDataByMonth = {},
  cnByMonth = {},
  overlappingMonths = [],
  selectedMonth = 'ALL',
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('cnTotal');
  const [sortOrder, setSortOrder] = useState('desc');
  const [expandedKey, setExpandedKey] = useState(null);

  // Active months limited strictly to overlapping Collection + CN months
  const activeMonths = useMemo(() => {
    if (!Array.isArray(overlappingMonths) || overlappingMonths.length === 0) {
      return [];
    }
    if (selectedMonth === 'ALL') {
      return overlappingMonths;
    }
    if (overlappingMonths.includes(selectedMonth)) {
      return [selectedMonth];
    }
    return [overlappingMonths[overlappingMonths.length - 1]];
  }, [overlappingMonths, selectedMonth]);

  // Build customer-level CN vs Collection records (ONLY customers with CN > 0)
  const { customerRows, summary } = useMemo(() => {
    const collectionMap = new Map();
    activeMonths.forEach((mCode) => {
      const monthRows = paymentDataByMonth?.[mCode]?.rows || [];
      monthRows.forEach((row) => {
        const rawCustomer = String(row.customer || '').trim();
        const matchKey = normalizeCustomerMatchKey(rawCustomer);
        if (!matchKey) return;

        if (!collectionMap.has(matchKey)) {
          collectionMap.set(matchKey, {
            displayName: rawCustomer,
            target: 0,
            ivCollected: 0,
            actualCash: 0,
          });
        }
        const entry = collectionMap.get(matchKey);
        if (row.target !== null && row.target !== undefined && !isNaN(row.target)) {
          entry.target += Number(row.target);
        }
        if (row.collected !== null && row.collected !== undefined && !isNaN(row.collected)) {
          entry.ivCollected += Number(row.collected);
        }
        if (row.actual !== null && row.actual !== undefined && !isNaN(row.actual)) {
          entry.actualCash += Number(row.actual);
        }
      });
    });

    const cnMap = new Map();
    activeMonths.forEach((mCode) => {
      const monthCnRows = cnByMonth?.[mCode] || [];
      monthCnRows.forEach((row) => {
        const amt = Number(row.total) || 0;
        const rawCust = String(row.mainOutlet || row.customer || '').trim();
        const matchKey = normalizeCustomerMatchKey(rawCust);
        if (!matchKey) return;

        if (!cnMap.has(matchKey)) {
          cnMap.set(matchKey, {
            rawName: rawCust,
            cnTotal: 0,
            cnCount: 0,
            subOutlets: new Map(),
            reasons: new Map(),
          });
        }
        const entry = cnMap.get(matchKey);
        entry.cnTotal += amt;
        entry.cnCount += 1;

        const subName = String(row.customer || rawCust).trim();
        if (!entry.subOutlets.has(subName)) {
          entry.subOutlets.set(subName, { name: subName, total: 0, count: 0 });
        }
        const sub = entry.subOutlets.get(subName);
        sub.total += amt;
        sub.count += 1;

        const reasonName = String(row.reason || 'UNSPECIFIED').trim();
        if (!entry.reasons.has(reasonName)) {
          entry.reasons.set(reasonName, { name: reasonName, total: 0, count: 0 });
        }
        const reas = entry.reasons.get(reasonName);
        reas.total += amt;
        reas.count += 1;
      });
    });

    const rows = [];
    let totalTarget = 0;
    let totalIvCollected = 0;
    let totalActualCash = 0;
    let totalCn = 0;
    let totalCnCount = 0;

    cnMap.forEach((cnEntry, matchKey) => {
      if (cnEntry.cnTotal <= 0) return;

      const colEntry = collectionMap.get(matchKey);
      const hasCollectionMatch = Boolean(colEntry);
      const target = colEntry ? colEntry.target : 0;
      const ivCollected = colEntry ? colEntry.ivCollected : 0;
      const actualCash = colEntry ? colEntry.actualCash : 0;
      const cnPct = ivCollected > 0 ? (cnEntry.cnTotal / ivCollected) * 100 : null;

      const subOutlets = Array.from(cnEntry.subOutlets.values()).sort(
        (a, b) => b.total - a.total
      );
      const reasons = Array.from(cnEntry.reasons.values()).sort(
        (a, b) => b.total - a.total
      );

      totalTarget += target;
      totalIvCollected += ivCollected;
      totalActualCash += actualCash;
      totalCn += cnEntry.cnTotal;
      totalCnCount += cnEntry.cnCount;

      rows.push({
        key: matchKey,
        customer: colEntry?.displayName || cnEntry.rawName,
        hasCollectionMatch,
        target,
        ivCollected,
        actualCash,
        cnTotal: cnEntry.cnTotal,
        cnCount: cnEntry.cnCount,
        cnPct,
        subOutlets,
        subOutletCount: subOutlets.length,
        reasons,
      });
    });

    const overallCnPct =
      totalIvCollected > 0 ? (totalCn / totalIvCollected) * 100 : null;

    const highestCnPctCustomer =
      rows
        .filter((r) => r.cnPct !== null && r.ivCollected > 0)
        .sort((a, b) => b.cnPct - a.cnPct || b.cnTotal - a.cnTotal)[0] || null;

    return {
      customerRows: rows,
      summary: {
        totalTarget,
        totalIvCollected,
        totalActualCash,
        totalCn,
        totalCnCount,
        overallCnPct,
        customerCount: rows.length,
        highestCnPctCustomer,
      },
    };
  }, [activeMonths, paymentDataByMonth, cnByMonth]);

  // Filtered and sorted table rows
  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return customerRows
      .filter((r) => {
        if (!q) return true;
        if (r.customer.toLowerCase().includes(q)) return true;
        if (r.subOutlets.some((s) => s.name.toLowerCase().includes(q))) return true;
        if (r.reasons.some((rs) => rs.name.toLowerCase().includes(q))) return true;
        return false;
      })
      .sort((a, b) => {
        const valA = a[sortBy];
        const valB = b[sortBy];

        if (valA === valB) return a.customer.localeCompare(b.customer);
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;

        if (typeof valA === 'string') {
          return sortOrder === 'asc'
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      });
  }, [customerRows, searchTerm, sortBy, sortOrder]);

  // Footer totals for visible rows
  const filteredSummary = useMemo(() => {
    let target = 0;
    let ivCollected = 0;
    let actualCash = 0;
    let cnTotal = 0;

    filteredRows.forEach((r) => {
      target += r.target || 0;
      ivCollected += r.ivCollected || 0;
      actualCash += r.actualCash || 0;
      cnTotal += r.cnTotal || 0;
    });

    const cnPct = ivCollected > 0 ? (cnTotal / ivCollected) * 100 : null;
    return { target, ivCollected, actualCash, cnTotal, cnPct };
  }, [filteredRows]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder(column === 'customer' ? 'asc' : 'desc');
    }
  };

  const sortIndicator = (col) =>
    sortBy === col ? (sortOrder === 'asc' ? '▲' : '▼') : '↕';

  const periodLabel =
    selectedMonth === 'ALL'
      ? overlappingMonths.join(' · ') || 'ALL'
      : activeMonths[0] || selectedMonth;

  return (
    <div className="cn-col-view">
      {/* Top 4 KPI Cards */}
      <div className="cn-col-kpis">
        <KpiCard
          title="IV Collected"
          value={formatCurrency(summary.totalIvCollected)}
          subtitle={`Actual: ${formatCurrency(summary.totalActualCash)}`}
          status="primary"
          icon="💵"
        />
        <KpiCard
          title="Total CN"
          value={formatCurrency(summary.totalCn)}
          badge={`${summary.totalCnCount} CNs`}
          status="danger"
          icon="🧾"
        />
        <KpiCard
          title="Overall CN %"
          value={summary.overallCnPct !== null ? formatPercent(summary.overallCnPct) : '-'}
          badge={periodLabel}
          status={cnRatioStatus(summary.overallCnPct)}
          icon="⚖️"
        />
        <KpiCard
          title="Highest CN %"
          value={
            summary.highestCnPctCustomer
              ? summary.highestCnPctCustomer.customer
              : '-'
          }
          badge={
            summary.highestCnPctCustomer
              ? formatPercent(summary.highestCnPctCustomer.cnPct)
              : undefined
          }
          status="warning"
          icon="📌"
        />
      </div>

      {/* Customer Comparison Table */}
      <div className="cn-col-table-panel">
        <div className="cn-col-table-bar">
          <div className="cn-col-table-heading">
            <h2 className="tv-panel-title cn-col-title">CN vs Collection</h2>
            <span className="cn-col-count-chip">
              {filteredRows.length} / {customerRows.length}
            </span>
          </div>

          <div className="cn-col-bar-controls">
            <div className="cn-col-search">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Search customer, outlet, reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search customers"
              />
              {searchTerm && (
                <button
                  type="button"
                  className="cn-col-search-clear"
                  onClick={() => setSearchTerm('')}
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Mobile-only sort picker (desktop/tablet sorts via column headers) */}
            <div className="cn-col-mobile-sort">
              <select
                className="cn-col-sort-select"
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [col, ord] = e.target.value.split(':');
                  setSortBy(col);
                  setSortOrder(ord);
                }}
                aria-label="Sort customers"
              >
                <option value="cnTotal:desc">Sort: Highest CN (RM)</option>
                <option value="cnPct:desc">Sort: Highest CN %</option>
                <option value="ivCollected:desc">Sort: Highest IV Collected</option>
                <option value="actualCash:desc">Sort: Highest Actual</option>
                <option value="target:desc">Sort: Highest Target</option>
                <option value="customer:asc">Sort: Customer A → Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Desktop & Tablet Table (> 768px) */}
        <div className="cn-col-table-scroll cn-col-desktop-only">
          <table className="master-data-table cn-col-table">
            <thead>
              <tr>
                <th onClick={() => handleSort('customer')} className="sortable text-left">
                  CUSTOMER {sortIndicator('customer')}
                </th>
                <th onClick={() => handleSort('target')} className="sortable text-right">
                  TARGET {sortIndicator('target')}
                </th>
                <th onClick={() => handleSort('ivCollected')} className="sortable text-right">
                  IV COLLECTED {sortIndicator('ivCollected')}
                </th>
                <th onClick={() => handleSort('actualCash')} className="sortable text-right">
                  ACTUAL {sortIndicator('actualCash')}
                </th>
                <th onClick={() => handleSort('cnTotal')} className="sortable text-right">
                  CN {sortIndicator('cnTotal')}
                </th>
                <th onClick={() => handleSort('cnPct')} className="sortable text-right">
                  CN % {sortIndicator('cnPct')}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan="6" className="table-empty-row">
                    No matching records.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isExpanded = expandedKey === row.key;
                  const ratioTier = cnRatioStatus(row.cnPct);

                  return (
                    <React.Fragment key={row.key}>
                      <tr
                        className={`cn-col-row ${isExpanded ? 'cn-col-row--expanded' : ''}`}
                        onClick={() => setExpandedKey(isExpanded ? null : row.key)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedKey(isExpanded ? null : row.key);
                          }
                        }}
                      >
                        <td className="cn-col-customer-cell">
                          <div className="cn-col-customer-wrap">
                            <span className={`cn-col-chevron ${isExpanded ? 'open' : ''}`}>
                              ▶
                            </span>
                            <span className="cn-col-customer-name" title={row.customer}>
                              {row.customer}
                            </span>
                            <span className="cn-col-count-pill">{row.cnCount}</span>
                          </div>
                        </td>
                        <td className="text-right font-mono cn-col-val-muted">
                          {row.hasCollectionMatch ? formatCurrency(row.target) : '-'}
                        </td>
                        <td className="text-right font-mono font-bold cn-col-val-primary">
                          {row.hasCollectionMatch ? formatCurrency(row.ivCollected) : '-'}
                        </td>
                        <td className="text-right font-mono font-bold cn-col-val-success">
                          {row.hasCollectionMatch ? formatCurrency(row.actualCash) : '-'}
                        </td>
                        <td className="text-right font-mono font-bold cn-col-val-danger">
                          {formatCurrency(row.cnTotal)}
                        </td>
                        <td className="text-right font-mono">
                          <span className={`cn-col-pct-badge cn-col-pct-badge--${ratioTier}`}>
                            {row.cnPct !== null ? formatPercent(row.cnPct) : '—'}
                          </span>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="cn-col-detail-row">
                          <td colSpan="6">
                            <div className="cn-col-detail-grid">
                              <div className="cn-col-detail-card">
                                <div className="cn-col-detail-header">
                                  <span>Outlets ({row.subOutletCount})</span>
                                  <span>Amount</span>
                                </div>
                                <div className="cn-col-detail-list">
                                  {row.subOutlets.map((sub) => (
                                    <div key={sub.name} className="cn-col-detail-item">
                                      <span
                                        className="cn-col-detail-item__name"
                                        title={sub.name}
                                      >
                                        {sub.name}
                                      </span>
                                      <span className="cn-col-detail-item__vals">
                                        <span className="cn-col-detail-item__meta">
                                          {sub.count}
                                        </span>
                                        <span className="cn-col-detail-item__amt">
                                          {formatCurrency(sub.total)}
                                        </span>
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="cn-col-detail-card">
                                <div className="cn-col-detail-header">
                                  <span>Reasons ({row.reasons.length})</span>
                                  <span>Amount</span>
                                </div>
                                <div className="cn-col-detail-list">
                                  {row.reasons.map((reas) => (
                                    <div key={reas.name} className="cn-col-detail-item">
                                      <span
                                        className="cn-col-detail-item__name"
                                        title={reas.name}
                                      >
                                        {reas.name}
                                      </span>
                                      <span className="cn-col-detail-item__vals">
                                        <span className="cn-col-detail-item__meta">
                                          {reas.count}
                                        </span>
                                        <span className="cn-col-detail-item__amt">
                                          {formatCurrency(reas.total)}
                                        </span>
                                      </span>
                                    </div>
                                  ))}
                                </div>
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

            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="table-summary-row cn-col-summary-row">
                  <td className="font-bold text-left">
                    TOTAL ({filteredRows.length})
                  </td>
                  <td className="text-right font-mono font-bold">
                    {formatCurrency(filteredSummary.target)}
                  </td>
                  <td className="text-right font-mono font-bold">
                    {formatCurrency(filteredSummary.ivCollected)}
                  </td>
                  <td className="text-right font-mono font-bold">
                    {formatCurrency(filteredSummary.actualCash)}
                  </td>
                  <td className="text-right font-mono font-bold">
                    {formatCurrency(filteredSummary.cnTotal)}
                  </td>
                  <td className="text-right font-mono font-bold">
                    {filteredSummary.cnPct !== null
                      ? formatPercent(filteredSummary.cnPct)
                      : '—'}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Mobile Native Card View (<= 768px) */}
        <div className="cn-col-mobile-list cn-col-mobile-only">
          {filteredRows.length === 0 ? (
            <div className="cn-col-mobile-empty">No matching records.</div>
          ) : (
            <>
              {filteredRows.map((row) => {
                const isExpanded = expandedKey === row.key;
                const ratioTier = cnRatioStatus(row.cnPct);

                return (
                  <div
                    key={row.key}
                    className={`cn-col-mobile-card ${isExpanded ? 'cn-col-mobile-card--expanded' : ''}`}
                  >
                    <div
                      className="cn-col-mobile-card-main"
                      onClick={() => setExpandedKey(isExpanded ? null : row.key)}
                      role="button"
                      tabIndex={0}
                      aria-expanded={isExpanded}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setExpandedKey(isExpanded ? null : row.key);
                        }
                      }}
                    >
                      <div className="cn-col-mobile-card-top">
                        <div className="cn-col-mobile-customer">
                          <span className={`cn-col-chevron ${isExpanded ? 'open' : ''}`}>▶</span>
                          <span className="cn-col-mobile-name">{row.customer}</span>
                          <span className="cn-col-count-pill">{row.cnCount}</span>
                        </div>
                        <span className={`cn-col-pct-badge cn-col-pct-badge--${ratioTier}`}>
                          {row.cnPct !== null ? formatPercent(row.cnPct) : '—'}
                        </span>
                      </div>

                      <div className="cn-col-mobile-metrics">
                        <div className="cn-col-mobile-metric">
                          <span className="cn-col-mobile-metric__label">CN Total</span>
                          <span className="cn-col-mobile-metric__val cn-col-val-danger">
                            {formatCurrency(row.cnTotal)}
                          </span>
                        </div>
                        <div className="cn-col-mobile-metric">
                          <span className="cn-col-mobile-metric__label">IV Collected</span>
                          <span className="cn-col-mobile-metric__val cn-col-val-primary">
                            {row.hasCollectionMatch ? formatCurrency(row.ivCollected) : '—'}
                          </span>
                        </div>
                        <div className="cn-col-mobile-metric">
                          <span className="cn-col-mobile-metric__label">Actual Cash</span>
                          <span className="cn-col-mobile-metric__val cn-col-val-success">
                            {row.hasCollectionMatch ? formatCurrency(row.actualCash) : '—'}
                          </span>
                        </div>
                        <div className="cn-col-mobile-metric">
                          <span className="cn-col-mobile-metric__label">Target</span>
                          <span className="cn-col-mobile-metric__val cn-col-val-muted">
                            {row.hasCollectionMatch ? formatCurrency(row.target) : '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="cn-col-mobile-detail">
                        <div className="cn-col-detail-grid">
                          <div className="cn-col-detail-card">
                            <div className="cn-col-detail-header">
                              <span>Outlets ({row.subOutletCount})</span>
                              <span>Amount</span>
                            </div>
                            <div className="cn-col-detail-list">
                              {row.subOutlets.map((sub) => (
                                <div key={sub.name} className="cn-col-detail-item">
                                  <span className="cn-col-detail-item__name" title={sub.name}>
                                    {sub.name}
                                  </span>
                                  <span className="cn-col-detail-item__vals">
                                    <span className="cn-col-detail-item__meta">{sub.count}</span>
                                    <span className="cn-col-detail-item__amt">
                                      {formatCurrency(sub.total)}
                                    </span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="cn-col-detail-card">
                            <div className="cn-col-detail-header">
                              <span>Reasons ({row.reasons.length})</span>
                              <span>Amount</span>
                            </div>
                            <div className="cn-col-detail-list">
                              {row.reasons.map((reas) => (
                                <div key={reas.name} className="cn-col-detail-item">
                                  <span className="cn-col-detail-item__name" title={reas.name}>
                                    {reas.name}
                                  </span>
                                  <span className="cn-col-detail-item__vals">
                                    <span className="cn-col-detail-item__meta">{reas.count}</span>
                                    <span className="cn-col-detail-item__amt">
                                      {formatCurrency(reas.total)}
                                    </span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Mobile Total Summary Card */}
              <div className="cn-col-mobile-total-card">
                <div className="cn-col-mobile-total-head">
                  <span>TOTAL ({filteredRows.length})</span>
                  <span className="cn-col-mobile-total-pct">
                    CN %:{' '}
                    {filteredSummary.cnPct !== null
                      ? formatPercent(filteredSummary.cnPct)
                      : '—'}
                  </span>
                </div>
                <div className="cn-col-mobile-total-grid">
                  <div>
                    <span className="cn-col-mobile-total-lbl">CN Total</span>
                    <strong>{formatCurrency(filteredSummary.cnTotal)}</strong>
                  </div>
                  <div>
                    <span className="cn-col-mobile-total-lbl">IV Collected</span>
                    <strong>{formatCurrency(filteredSummary.ivCollected)}</strong>
                  </div>
                  <div>
                    <span className="cn-col-mobile-total-lbl">Actual</span>
                    <strong>{formatCurrency(filteredSummary.actualCash)}</strong>
                  </div>
                  <div>
                    <span className="cn-col-mobile-total-lbl">Target</span>
                    <strong>{formatCurrency(filteredSummary.target)}</strong>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default CnVsCollectionDashboard;
