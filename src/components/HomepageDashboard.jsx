// src/components/HomepageDashboard.jsx
import React, { useMemo } from 'react';
import { formatCurrency, formatPercent } from '../utils/fetchSheet';
import TeddyMascot from './TeddyMascot';
import './HomepageDashboard.css';

const ACCOUNT_MANAGERS = [
  {
    id: 'kavita',
    name: 'KAVITA',
    role: 'Account Manager',
    accent: '#38bdf8',
    soft: '#e0f2fe',
    gradient: 'linear-gradient(135deg, #38bdf8, #7dd3fc)',
  },
  {
    id: 'shakti',
    name: 'SHAKTI',
    role: 'Account Manager',
    accent: '#34d399',
    soft: '#d1fae5',
    gradient: 'linear-gradient(135deg, #34d399, #6ee7b7)',
  },
  {
    id: 'linda',
    name: 'LINDA',
    role: 'Account Manager',
    accent: '#fbbf24',
    soft: '#fef3c7',
    gradient: 'linear-gradient(135deg, #fbbf24, #fcd34d)',
  },
];

function getStatusTone(percent) {
  if (percent === null || percent === undefined || Number.isNaN(percent)) {
    return 'neutral';
  }
  if (percent >= 100) return 'excellent';
  if (percent >= 75) return 'good';
  if (percent >= 40) return 'progress';
  return 'danger';
}

function buildTopOutletsByManager(salesRows, managerName) {
  const storeMap = new Map();

  for (const row of salesRows) {
    const person = (row.person || '').trim().toUpperCase();
    if (person !== managerName) continue;

    const rawStore = (row.store || '').trim();
    if (!rawStore) continue;

    const storeKey = rawStore.toUpperCase();
    const existing = storeMap.get(storeKey) || {
      store: rawStore,
      target: 0,
      sales: 0,
      hasTarget: false,
      hasSales: false,
      fallbackPercent: null,
    };

    if (row.target !== null && row.target !== undefined && !Number.isNaN(row.target)) {
      existing.target += row.target;
      existing.hasTarget = true;
    }

    if (row.sales !== null && row.sales !== undefined && !Number.isNaN(row.sales)) {
      existing.sales += row.sales;
      existing.hasSales = true;
    }

    if (row.salesPercent !== null && row.salesPercent !== undefined && !Number.isNaN(row.salesPercent)) {
      existing.fallbackPercent = row.salesPercent;
    }

    storeMap.set(storeKey, existing);
  }

  const aggregated = Array.from(storeMap.values()).map((item) => {
    const target = item.hasTarget ? item.target : null;
    const sales = item.hasSales ? item.sales : null;

    let salesPercent = null;
    if (target !== null && target > 0 && sales !== null) {
      salesPercent = (sales / target) * 100;
    } else if (item.fallbackPercent !== null) {
      salesPercent = item.fallbackPercent;
    }

    return {
      store: item.store,
      target,
      sales,
      salesPercent,
    };
  });

  aggregated.sort((a, b) => {
    const targetDiff = (b.target ?? -1) - (a.target ?? -1);
    if (targetDiff !== 0) return targetDiff;
    return (b.sales ?? -1) - (a.sales ?? -1);
  });

  return aggregated.slice(0, 5);
}

function HomepageDashboard({ salesRows = [], selectedMonth = '', isLoading = false }) {
  const managerCards = useMemo(() => {
    return ACCOUNT_MANAGERS.map((am) => ({
      ...am,
      topOutlets: buildTopOutletsByManager(salesRows, am.name),
    }));
  }, [salesRows]);

  const monthLabel = selectedMonth === 'ALL' ? 'ALL MONTHS' : selectedMonth || 'CURRENT';

  if (isLoading && salesRows.length === 0) {
    return (
      <div className="homepage-dashboard">
        <div className="loading-state">
          <div className="loading-spinner" />
          <p>Loading Top 5 outlets by target...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="homepage-dashboard">
      <div className="am-bubble-grid">
        {managerCards.map((am) => (
          <article
            key={am.id}
            className="am-bubble-card"
            style={{
              '--accent': am.accent,
              '--soft': am.soft,
              '--grad': am.gradient,
            }}
          >
            {/* Floating decorative bubbles matching KPI page */}
            <span className="am-deco-bubble am-deco-bubble--a" />
            <span className="am-deco-bubble am-deco-bubble--b" />
            <span className="am-deco-bubble am-deco-bubble--c" />

            {/* Header with cute WMD Teddy Mascot */}
            <header className="am-bubble-head">
              <div className="am-bubble-id">
                <TeddyMascot
                  danceVariant={am.id}
                  label={`${am.name} dancing WMD teddy mascot`}
                />
                <div className="am-bubble-name-wrap">
                  <h3 className="am-bubble-name">{am.name}</h3>
                  <span className="am-bubble-role">{am.role}</span>
                </div>
              </div>

              <span className="am-period-pill">✨ Top 5 • {monthLabel}</span>
            </header>

            {/* Top 5 Outlets Body */}
            <div className="am-bubble-body">
              {am.topOutlets.length === 0 ? (
                <div className="am-empty-state">
                  💤 No outlet target data for {monthLabel}.
                </div>
              ) : (
                <div className="am-outlet-list">
                  {am.topOutlets.map((outlet, index) => {
                    const rank = index + 1;
                    const isTopOne = rank === 1;
                    const tone = getStatusTone(outlet.salesPercent);
                    const progressWidth =
                      outlet.salesPercent !== null && !Number.isNaN(outlet.salesPercent)
                        ? Math.min(Math.max(outlet.salesPercent, 0), 100)
                        : 0;

                    return (
                      <div
                        key={outlet.store}
                        className={`am-outlet-pill${isTopOne ? ' am-outlet-pill--top' : ''}`}
                      >
                        <div className="am-outlet-top">
                          <div className="am-outlet-title-group">
                            <span className={`am-rank-pill${isTopOne ? ' am-rank-pill--top' : ''}`}>
                              {isTopOne ? '👑 #1' : `#${rank}`}
                            </span>
                            <span className="am-outlet-name" title={outlet.store}>
                              {outlet.store}
                            </span>
                          </div>

                          <span className={`am-svst-badge am-svst-badge--${tone}`}>
                            {formatPercent(outlet.salesPercent)}
                          </span>
                        </div>

                        <div className="am-outlet-bar">
                          <div
                            className={`am-outlet-bar-fill am-outlet-bar-fill--${tone}`}
                            style={{ width: `${progressWidth}%` }}
                          />
                        </div>

                        <div className="am-outlet-nums">
                          <span className="am-num-sales">
                            ✅ {formatCurrency(outlet.sales)}
                          </span>
                          <span className="am-num-target">
                            🎯 {formatCurrency(outlet.target)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export default HomepageDashboard;
