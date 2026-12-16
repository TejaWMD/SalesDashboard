// src/components/CreditNoteDashboard.jsx
import React, { useMemo, useState, useEffect } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import KpiCard from './KpiCard';
import {
  formatCurrency,
  formatCompactCurrency,
  getChartResponsiveFonts,
  MONTH_ORDER,
} from '../utils/fetchSheet';
import './OverviewDashboard.css';
import './CreditNoteDashboard.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const BAR_PALETTE = [
  '#072b61',
  '#009bd6',
  '#2f7a44',
  '#c89200',
  '#bf5144',
  '#6366f1',
  '#0f766e',
  '#d97706',
  '#9333ea',
  '#475569',
];

function CreditNoteDashboard({
  rows = [],
  allRows = [],
  selectedMonth = 'ALL',
  selectedCompany = 'ALL',
  onCompanyChange,
  selectedReason = 'ALL',
  onReasonChange,
  onDrillDownOutlet,
}) {
  const [chartFonts, setChartFonts] = useState(getChartResponsiveFonts);
  const [outletQuery, setOutletQuery] = useState('');
  const [expandedOutlet, setExpandedOutlet] = useState(null);

  useEffect(() => {
    const handleResize = () => setChartFonts(getChartResponsiveFonts());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Distinct reasons available in the selected month (and company) for the Reason filter dropdown
  const availableReasons = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => {
      if (selectedCompany !== 'ALL' && r.company !== selectedCompany) return;
      if (r.reason) set.add(r.reason);
    });
    return Array.from(set).sort();
  }, [rows, selectedCompany]);

  // Reset selectedReason if it does not exist in the newly selected month/company
  useEffect(() => {
    if (
      selectedReason !== 'ALL' &&
      availableReasons.length > 0 &&
      !availableReasons.includes(selectedReason) &&
      onReasonChange
    ) {
      onReasonChange('ALL');
    }
  }, [availableReasons, selectedReason, onReasonChange]);

  // Apply company + reason filters for active KPIs, outlets, and Reason chart
  const activeRows = useMemo(() => {
    return rows.filter((r) => {
      if (selectedCompany !== 'ALL' && r.company !== selectedCompany) return false;
      if (selectedReason !== 'ALL' && r.reason !== selectedReason) return false;
      return true;
    });
  }, [rows, selectedCompany, selectedReason]);

  // All-months rows with company + reason filter applied (for Monthly CN Trend chart)
  const activeAllRows = useMemo(() => {
    return allRows.filter((r) => {
      if (selectedCompany !== 'ALL' && r.company !== selectedCompany) return false;
      if (selectedReason !== 'ALL' && r.reason !== selectedReason) return false;
      return true;
    });
  }, [allRows, selectedCompany, selectedReason]);

  // Core analytics aggregations
  const analytics = useMemo(() => {
    let totalAmount = 0;

    const outletMap = new Map();
    const reasonMap = new Map();

    activeRows.forEach((r) => {
      const amt = Number(r.total) || 0;
      totalAmount += amt;

      // 1. Main Outlet aggregation (plus sub-outlet breakdown)
      const outletKey = r.mainOutlet || r.customer || 'Unknown';
      if (!outletMap.has(outletKey)) {
        outletMap.set(outletKey, {
          name: outletKey,
          total: 0,
          count: 0,
          subOutlets: new Map(),
          reasons: new Map(),
        });
      }
      const outletEntry = outletMap.get(outletKey);
      outletEntry.total += amt;
      outletEntry.count += 1;

      const subKey = r.customer || outletKey;
      if (!outletEntry.subOutlets.has(subKey)) {
        outletEntry.subOutlets.set(subKey, { name: subKey, total: 0, count: 0 });
      }
      const subEntry = outletEntry.subOutlets.get(subKey);
      subEntry.total += amt;
      subEntry.count += 1;

      const reasonKey = r.reason || 'UNSPECIFIED';
      outletEntry.reasons.set(reasonKey, (outletEntry.reasons.get(reasonKey) || 0) + amt);

      // 2. Reason aggregation
      if (!reasonMap.has(reasonKey)) {
        reasonMap.set(reasonKey, { name: reasonKey, total: 0, count: 0 });
      }
      reasonMap.get(reasonKey).total += amt;
      reasonMap.get(reasonKey).count += 1;
    });

    const outlets = Array.from(outletMap.values())
      .map((o) => {
        const subList = Array.from(o.subOutlets.values()).sort((a, b) => b.total - a.total);
        const topReasonEntry = Array.from(o.reasons.entries()).sort((a, b) => b[1] - a[1])[0];
        return {
          name: o.name,
          total: o.total,
          count: o.count,
          share: totalAmount > 0 ? (o.total / totalAmount) * 100 : 0,
          subOutlets: subList,
          subOutletCount: subList.length,
          topReason: topReasonEntry ? topReasonEntry[0] : '-',
        };
      })
      .sort((a, b) => b.total - a.total);

    const reasons = Array.from(reasonMap.values())
      .map((item) => ({
        ...item,
        share: totalAmount > 0 ? (item.total / totalAmount) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    // Monthly trend across all available CN months
    const monthMap = new Map();
    activeAllRows.forEach((r) => {
      const m = r.month || 'UNK';
      if (!monthMap.has(m)) {
        monthMap.set(m, { month: m, total: 0, count: 0 });
      }
      monthMap.get(m).total += Number(r.total) || 0;
      monthMap.get(m).count += 1;
    });
    const monthlyTrend = Array.from(monthMap.values()).sort((a, b) => {
      const ia = MONTH_ORDER.indexOf(a.month);
      const ib = MONTH_ORDER.indexOf(b.month);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return a.month.localeCompare(b.month);
    });

    return {
      totalAmount,
      totalCount: activeRows.length,
      outlets,
      reasons,
      monthlyTrend,
      topOutlet: outlets[0] || null,
      topReason: reasons[0] || null,
    };
  }, [activeRows, activeAllRows]);

  // Filtered Main Outlets list in left panel
  const visibleOutlets = useMemo(() => {
    const q = outletQuery.trim().toLowerCase();
    if (!q) return analytics.outlets;
    return analytics.outlets.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.subOutlets.some((s) => s.name.toLowerCase().includes(q))
    );
  }, [analytics.outlets, outletQuery]);

  // Chart 1 (Top Right): CN by Reason (all reasons in selection)
  const reasonChartData = useMemo(() => {
    const allReasons = analytics.reasons;
    return {
      labels: allReasons.map((r) =>
        r.name.length > 22 ? `${r.name.slice(0, 21)}…` : r.name
      ),
      datasets: [
        {
          label: 'CN Amount (RM)',
          data: allReasons.map((r) => Number(r.total.toFixed(2))),
          backgroundColor: allReasons.map((_, i) => BAR_PALETTE[i % BAR_PALETTE.length]),
          borderRadius: 5,
          metaCounts: allReasons.map((r) => r.count),
          metaFullLabels: allReasons.map((r) => r.name),
        },
      ],
    };
  }, [analytics.reasons]);

  // Chart 2 (Bottom Right): Monthly CN Trend
  const monthlyChartData = useMemo(() => {
    return {
      labels: analytics.monthlyTrend.map((m) => m.month),
      datasets: [
        {
          label: 'Total CN (RM)',
          data: analytics.monthlyTrend.map((m) => Number(m.total.toFixed(2))),
          backgroundColor: analytics.monthlyTrend.map((m) =>
            selectedMonth === 'ALL' || m.month === selectedMonth
              ? 'rgba(7, 43, 97, 0.9)'
              : 'rgba(0, 155, 214, 0.35)'
          ),
          borderColor: '#072b61',
          borderWidth: 1.5,
          borderRadius: 6,
          metaCounts: analytics.monthlyTrend.map((m) => m.count),
        },
      ],
    };
  }, [analytics.monthlyTrend, selectedMonth]);

  const buildBarOptions = (horizontal = false) => {
    const xTicks = {
      color: '#334155',
      font: { size: chartFonts.tick, weight: '700' },
      autoSkip: !horizontal,
      maxRotation: horizontal ? 0 : 28,
    };
    const yTicks = {
      color: '#334155',
      font: { size: chartFonts.tick, weight: '700' },
      autoSkip: !horizontal,
    };

    if (horizontal) {
      xTicks.callback = (val) => formatCompactCurrency(val);
    } else {
      yTicks.callback = (val) => formatCompactCurrency(val);
    }

    return {
      indexAxis: horizontal ? 'y' : 'x',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0c0b0c',
          titleColor: '#f8f54b',
          bodyColor: '#ffffff',
          borderColor: 'rgba(248, 245, 75, 0.35)',
          borderWidth: 1,
          padding: 10,
          callbacks: {
            title: (items) => {
              const first = items[0];
              if (!first) return '';
              const fullLabels = first.dataset.metaFullLabels;
              return fullLabels ? fullLabels[first.dataIndex] : first.label;
            },
            label: (ctx) => {
              const count = ctx.dataset.metaCounts?.[ctx.dataIndex];
              const amt = formatCurrency(ctx.raw);
              return count !== undefined ? `${amt} (${count} CNs)` : amt;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: xTicks,
          grid: {
            display: horizontal,
            color: 'rgba(7, 43, 97, 0.1)',
          },
        },
        y: {
          ticks: yTicks,
          grid: {
            display: !horizontal,
            color: 'rgba(7, 43, 97, 0.1)',
          },
        },
      },
    };
  };

  const maxOutletTotal = analytics.outlets[0]?.total || 1;
  const hasToolbarFilters = selectedCompany !== 'ALL' || selectedReason !== 'ALL';

  return (
    <div className="cn-overview">
      {/* Compact Filter Strip: Company + Reason */}
      <div className="cn-toolbar">
        <div className="cn-toolbar__group">
          <span className="cn-toolbar__label">Company</span>
          <div className="cn-company-pills" role="tablist" aria-label="Company Filter">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCompany === 'ALL'}
              className={`cn-company-pill ${selectedCompany === 'ALL' ? 'active' : ''}`}
              onClick={() => onCompanyChange && onCompanyChange('ALL')}
            >
              All
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedCompany === 'WMG'}
              className={`cn-company-pill ${selectedCompany === 'WMG' ? 'active' : ''}`}
              onClick={() => onCompanyChange && onCompanyChange('WMG')}
            >
              WMG
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedCompany === 'WMD'}
              className={`cn-company-pill ${selectedCompany === 'WMD' ? 'active' : ''}`}
              onClick={() => onCompanyChange && onCompanyChange('WMD')}
            >
              WMD
            </button>
          </div>
        </div>

        <div className="cn-toolbar__group">
          <label htmlFor="cn-dashboard-reason-filter" className="cn-toolbar__label">
            Reason
          </label>
          <select
            id="cn-dashboard-reason-filter"
            className="cn-filter-select cn-toolbar__reason-select"
            value={selectedReason}
            onChange={(e) => onReasonChange && onReasonChange(e.target.value)}
          >
            <option value="ALL">All Reasons ({availableReasons.length})</option>
            {availableReasons.map((reason) => (
              <option key={reason} value={reason}>
                {reason}
              </option>
            ))}
          </select>

          {hasToolbarFilters && (
            <button
              type="button"
              className="cn-reset-btn"
              onClick={() => {
                if (onCompanyChange) onCompanyChange('ALL');
                if (onReasonChange) onReasonChange('ALL');
              }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Top 3 KPI Cards */}
      <div className="tv-overview__kpis">
        <KpiCard
          title="Total CN"
          value={formatCurrency(analytics.totalAmount)}
          badge={`${analytics.totalCount} CNs`}
          status="primary"
          icon="🧾"
        />
        <KpiCard
          title="Top Main Outlet"
          value={analytics.topOutlet ? analytics.topOutlet.name : '-'}
          badge={
            analytics.topOutlet
              ? formatCompactCurrency(analytics.topOutlet.total)
              : undefined
          }
          subtitle={
            analytics.topOutlet
              ? `${analytics.topOutlet.count} CNs (${analytics.topOutlet.share.toFixed(1)}%)`
              : undefined
          }
          status="danger"
          icon="🏬"
        />
        <KpiCard
          title="Top Reason"
          value={analytics.topReason ? analytics.topReason.name : '-'}
          badge={
            analytics.topReason
              ? formatCompactCurrency(analytics.topReason.total)
              : undefined
          }
          subtitle={
            analytics.topReason
              ? `${analytics.topReason.count} CNs (${analytics.topReason.share.toFixed(1)}%)`
              : undefined
          }
          status="warning"
          icon="📌"
        />
      </div>

      {/* Main Split Grid: Main Outlets (Left) + Reason & Monthly Trend Charts (Right) */}
      <div className="tv-overview__main">
        {/* Left Panel: Main Outlets Breakdown (click to expand sub-outlets) */}
        <div className="tv-overview__left">
          <div className="tv-panel-header">
            <div>
              <h2 className="tv-panel-title">Main Outlets (CN Breakdown)</h2>
              <span className="tv-panel-subtitle">
                Click an outlet to view sub-outlets
              </span>
            </div>

            <div className="cn-outlet-search">
              <span aria-hidden="true">🔍</span>
              <input
                type="text"
                placeholder="Filter outlet..."
                value={outletQuery}
                onChange={(e) => setOutletQuery(e.target.value)}
                aria-label="Filter main outlets"
              />
            </div>
          </div>

          <div className="cn-outlet-list">
            {visibleOutlets.length === 0 ? (
              <div className="cn-empty-state">No Credit Note records for this filter.</div>
            ) : (
              visibleOutlets.map((outlet, index) => {
                const isExpanded = expandedOutlet === outlet.name;
                const barWidth = Math.max(
                  3,
                  Math.min(100, (outlet.total / maxOutletTotal) * 100)
                );

                return (
                  <div
                    key={outlet.name}
                    className={`cn-outlet-card ${index === 0 ? 'cn-outlet-card--top' : ''} ${
                      isExpanded ? 'cn-outlet-card--expanded' : ''
                    }`}
                  >
                    <div
                      className="cn-outlet-card__header"
                      onClick={() =>
                        setExpandedOutlet(isExpanded ? null : outlet.name)
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setExpandedOutlet(isExpanded ? null : outlet.name);
                        }
                      }}
                    >
                      <div className="cn-outlet-card__left">
                        <span className="cn-outlet-rank">#{index + 1}</span>
                        <div className="cn-outlet-info">
                          <h3 className="cn-outlet-name" title={outlet.name}>
                            {outlet.name}
                          </h3>
                          <div className="cn-outlet-sub">
                            <span>{outlet.count} CNs</span>
                            <span>•</span>
                            <span>
                              {outlet.subOutletCount}{' '}
                              {outlet.subOutletCount === 1 ? 'outlet' : 'sub-outlets'}
                            </span>
                            <span>•</span>
                            <span>Top: {outlet.topReason}</span>
                          </div>
                        </div>
                      </div>

                      <div className="cn-outlet-right">
                        <div className="cn-outlet-amount">
                          <span className="cn-outlet-amount__val">
                            {formatCurrency(outlet.total)}
                          </span>
                          <span className="cn-outlet-amount__pct">
                            {outlet.share.toFixed(1)}% share
                          </span>
                        </div>
                        <span className={`cn-outlet-chevron ${isExpanded ? 'open' : ''}`}>
                          ▼
                        </span>
                      </div>
                    </div>

                    <div className="cn-outlet-bar-track">
                      <div
                        className="cn-outlet-bar-fill"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    {isExpanded && (
                      <div className="cn-suboutlets">
                        <div className="cn-suboutlets__top">
                          <span>Sub-Outlets ({outlet.subOutletCount})</span>
                          {onDrillDownOutlet && (
                            <button
                              type="button"
                              className="cn-drill-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDrillDownOutlet(outlet.name);
                              }}
                            >
                              View Records →
                            </button>
                          )}
                        </div>
                        {outlet.subOutlets.map((sub) => (
                          <div key={sub.name} className="cn-suboutlet-row">
                            <span className="cn-suboutlet-row__name" title={sub.name}>
                              {sub.name}
                            </span>
                            <span className="cn-suboutlet-row__vals">
                              <span className="cn-suboutlet-row__cnt">
                                {sub.count} CN{sub.count === 1 ? '' : 's'}
                              </span>
                              <span className="cn-suboutlet-row__amt">
                                {formatCurrency(sub.total)}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: CN by Reason (Top) + Monthly CN Trend (Bottom) */}
        <div className="tv-overview__right">
          <div className="tv-chart-box">
            <div className="tv-panel-header">
              <h2 className="tv-panel-title">CN by Reason</h2>
            </div>
            <div className="tv-chart-container cn-reason-chart-scroll">
              <div
                className="cn-reason-chart-inner"
                style={{
                  height:
                    analytics.reasons.length > 9
                      ? `${analytics.reasons.length * 26}px`
                      : '100%',
                }}
              >
                <Bar data={reasonChartData} options={buildBarOptions(true)} />
              </div>
            </div>
          </div>

          <div className="tv-chart-box">
            <div className="tv-panel-header">
              <h2 className="tv-panel-title">Monthly CN Trend</h2>
            </div>
            <div className="tv-chart-container">
              <Bar data={monthlyChartData} options={buildBarOptions(false)} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CreditNoteDashboard;
