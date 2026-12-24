// src/components/OrderTrackingOverview.jsx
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
  computeOrderStatusMeta,
  formatYearMonthLabel,
  getLocalTodayIso,
} from '../utils/fetchOrderTracking';
import {
  formatPercent,
  formatCompactCurrency,
  getChartResponsiveFonts,
} from '../utils/fetchSheet';
import './OverviewDashboard.css';
import './OrderTrackingOverview.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

function OrderTrackingOverview({
  orders = [],
  loading = false,
  error = null,
  selectedMonth = 'ALL',
  sourceFilter = 'ALL',
  onSourceFilterChange,
  onDrillDown,
}) {
  const [chartFonts, setChartFonts] = useState(getChartResponsiveFonts);

  useEffect(() => {
    const handleResize = () => setChartFonts(getChartResponsiveFonts());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const todayIso = getLocalTodayIso();

  // Attach status metadata to every order
  const enrichedOrders = useMemo(
    () =>
      orders.map((order) => ({
        order,
        meta: computeOrderStatusMeta(order, todayIso),
      })),
    [orders, todayIso]
  );

  // Orders scoped by WMG / WMD (all months — used for monthly trend charts)
  const sourceScopedOrders = useMemo(
    () =>
      enrichedOrders.filter(({ order }) =>
        sourceFilter === 'ALL' ? true : order.source_db === sourceFilter
      ),
    [enrichedOrders, sourceFilter]
  );

  // Orders scoped by both WMG / WMD and selected Month (used for the 3 KPI cards)
  const activeOrders = useMemo(
    () =>
      sourceScopedOrders.filter(({ meta }) =>
        selectedMonth === 'ALL' ? true : meta.yearMonth === selectedMonth
      ),
    [sourceScopedOrders, selectedMonth]
  );

  const analytics = useMemo(() => {
    const total = activeOrders.length;
    let totalAmount = 0;

    let onTime = 0;
    let onTrack = 0;
    let late = 0;

    for (const { order, meta } of activeOrders) {
      totalAmount += Number(order.amount) || 0;

      if (meta.dispatchStatus === 'on_time') onTime += 1;
      else if (meta.dispatchStatus === 'on_track') onTrack += 1;
      else if (meta.dispatchStatus === 'late') late += 1;
    }

    const pct = (count) => (total > 0 ? (count / total) * 100 : null);

    // Monthly trend across all synced months (chronological)
    const monthMap = new Map();
    for (const { meta } of sourceScopedOrders) {
      const ym = meta.yearMonth;
      if (!ym || ym < '2026-11') continue;
      if (!monthMap.has(ym)) {
        monthMap.set(ym, {
          ym,
          label: formatYearMonthLabel(ym),
          total: 0,
          onTime: 0,
          onTrack: 0,
          late: 0,
        });
      }
      const bucket = monthMap.get(ym);
      bucket.total += 1;
      if (meta.dispatchStatus === 'on_time') bucket.onTime += 1;
      else if (meta.dispatchStatus === 'on_track') bucket.onTrack += 1;
      else if (meta.dispatchStatus === 'late') bucket.late += 1;
    }

    const monthlyTrend = Array.from(monthMap.values())
      .sort((a, b) => a.ym.localeCompare(b.ym))
      .map((m) => ({
        ...m,
        onTimePct: m.total > 0 ? (m.onTime / m.total) * 100 : 0,
      }));

    return {
      total,
      totalAmount,
      onTime,
      onTrack,
      late,
      onTimePct: pct(onTime),
      onTrackPct: pct(onTrack),
      latePct: pct(late),
      monthlyTrend,
    };
  }, [activeOrders, sourceScopedOrders]);

  // Chart 1: Monthly Dispatch Breakdown (On Time / Pending / Late)
  const dispatchChartData = useMemo(
    () => ({
      labels: analytics.monthlyTrend.map((m) => m.label),
      datasets: [
        {
          label: 'On Time',
          data: analytics.monthlyTrend.map((m) => m.onTime),
          backgroundColor: 'rgba(86, 142, 70, 0.9)',
          borderColor: '#568e46',
          borderWidth: 1.5,
          borderRadius: 6,
        },
        {
          label: 'Pending',
          data: analytics.monthlyTrend.map((m) => m.onTrack),
          backgroundColor: 'rgba(0, 155, 214, 0.78)',
          borderColor: '#009bd6',
          borderWidth: 1.5,
          borderRadius: 6,
        },
        {
          label: 'Late',
          data: analytics.monthlyTrend.map((m) => m.late),
          backgroundColor: 'rgba(229, 67, 48, 0.88)',
          borderColor: '#e54330',
          borderWidth: 1.5,
          borderRadius: 6,
        },
      ],
    }),
    [analytics.monthlyTrend]
  );

  // Chart 2: Monthly On-Time Rate (%)
  const onTimeRateChartData = useMemo(
    () => ({
      labels: analytics.monthlyTrend.map((m) => m.label),
      datasets: [
        {
          label: 'On Time (%)',
          data: analytics.monthlyTrend.map((m) => Number(m.onTimePct.toFixed(1))),
          backgroundColor: analytics.monthlyTrend.map((m) =>
            m.onTimePct >= 90
              ? 'rgba(86, 142, 70, 0.9)'
              : m.onTimePct >= 70
                ? 'rgba(0, 155, 214, 0.9)'
                : m.onTimePct >= 40
                  ? 'rgba(248, 245, 75, 0.95)'
                  : 'rgba(229, 67, 48, 0.9)'
          ),
          borderRadius: 6,
        },
      ],
    }),
    [analytics.monthlyTrend]
  );

  const countChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        align: 'start',
        labels: {
          color: '#334155',
          font: { size: chartFonts.legend, weight: '700' },
          boxWidth: chartFonts.boxWidth,
          padding: chartFonts.padding,
        },
      },
      tooltip: {
        backgroundColor: '#0c0b0c',
        titleColor: '#f8f54b',
        bodyColor: '#ffffff',
        borderColor: 'rgba(248, 245, 75, 0.35)',
        borderWidth: 1,
        padding: 10,
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.raw}`,
        },
      },
    },
    scales: {
      x: {
        ticks: {
          color: '#334155',
          font: { size: chartFonts.tick, weight: '700' },
          autoSkip: true,
          maxRotation: 35,
        },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        ticks: {
          color: '#334155',
          font: { size: chartFonts.tick, weight: '600' },
          precision: 0,
        },
        grid: { color: 'rgba(7, 43, 97, 0.1)' },
      },
    },
  };

  const rateChartOptions = {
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
          label: (ctx) => `On Time: ${ctx.raw}%`,
        },
      },
    },
    scales: {
      x: {
        ticks: {
          color: '#334155',
          font: { size: chartFonts.tick, weight: '700' },
          autoSkip: true,
          maxRotation: 35,
        },
        grid: { display: false },
      },
      y: {
        min: 0,
        max: 100,
        ticks: {
          color: '#334155',
          font: { size: chartFonts.tick, weight: '600' },
          callback: (val) => `${val}%`,
        },
        grid: { color: 'rgba(7, 43, 97, 0.1)' },
      },
    },
  };

  const handleCardClick = (preset) => {
    if (onDrillDown) onDrillDown(preset);
  };

  const formatRatioBadge = (count) => `${count} / ${analytics.total}`;

  if (loading && orders.length === 0) {
    return (
      <div className="loading-state">
        <div className="loading-spinner" />
        <p>Loading orders...</p>
      </div>
    );
  }

  return (
    <div className="tv-overview ot-overview">
      {/* Slim Entity Switcher Bar */}
      <div className="ot-overview__toolbar">
        <div className="ot-overview__source-group" role="group" aria-label="Filter by SQL database">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'ACC-0002', label: 'WMG' },
            { id: 'ACC-0006', label: 'WMD' },
          ].map((src) => (
            <button
              key={src.id}
              type="button"
              className={`ot-overview__source-btn ${sourceFilter === src.id ? 'active' : ''}`}
              onClick={() => onSourceFilterChange && onSourceFilterChange(src.id)}
            >
              {src.label}
            </button>
          ))}
        </div>

        <div className="ot-overview__meta-pills">
          <span className="ot-overview__meta-pill">
            <span>Orders</span>
            <strong>{analytics.total}</strong>
          </span>
          <span className="ot-overview__meta-pill">
            <span>Value</span>
            <strong>{formatCompactCurrency(analytics.totalAmount)}</strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="ot-error-banner" role="alert">
          <span>⚠️ {error}</span>
        </div>
      )}

      {/* 3 Uniform Dispatch KPI Cards */}
      <div className="tv-overview__kpis ot-overview__kpis">
        <button
          type="button"
          className="ot-kpi-trigger"
          onClick={() => handleCardClick({ dispatchFilter: 'on_time', stageFilter: 'ALL', searchQuery: '' })}
        >
          <KpiCard
            title="On Time"
            value={formatPercent(analytics.onTimePct)}
            badge={formatRatioBadge(analytics.onTime)}
            status="success"
            icon="✅"
          />
        </button>

        <button
          type="button"
          className="ot-kpi-trigger"
          onClick={() => handleCardClick({ dispatchFilter: 'on_track', stageFilter: 'ALL', searchQuery: '' })}
        >
          <KpiCard
            title="Pending"
            value={formatPercent(analytics.onTrackPct)}
            badge={formatRatioBadge(analytics.onTrack)}
            status="primary"
            icon="⏱️"
          />
        </button>

        <button
          type="button"
          className="ot-kpi-trigger"
          onClick={() => handleCardClick({ dispatchFilter: 'late', stageFilter: 'ALL', searchQuery: '' })}
        >
          <KpiCard
            title="Late"
            value={formatPercent(analytics.latePct)}
            badge={formatRatioBadge(analytics.late)}
            status={analytics.late > 0 ? 'danger' : 'neutral'}
            icon="🚨"
          />
        </button>
      </div>

      {/* 2 Side-by-Side Balanced Charts */}
      <div className="ot-overview__charts">
        <div className="tv-chart-box ot-overview__chart-card">
          <div className="tv-panel-header">
            <h2 className="tv-panel-title">Monthly Dispatch</h2>
          </div>
          <div className="tv-chart-container">
            <Bar data={dispatchChartData} options={countChartOptions} />
          </div>
        </div>

        <div className="tv-chart-box ot-overview__chart-card">
          <div className="tv-panel-header">
            <h2 className="tv-panel-title">On-Time Rate (%)</h2>
          </div>
          <div className="tv-chart-container">
            <Bar data={onTimeRateChartData} options={rateChartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderTrackingOverview;
