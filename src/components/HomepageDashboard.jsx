// src/components/HomepageDashboard.jsx
import React, { useMemo } from 'react';
import { formatCurrency, formatPercent } from '../utils/fetchSheet';
import {
  ACCOUNT_MANAGER_NAMES,
  AR_TEAM_NAMES,
  AWI_NAME,
  normalizePersonName,
} from '../utils/userAccess';
import TeddyMascot from './TeddyMascot';
import './HomepageDashboard.css';

const MEMBER_PROFILES = {
  AWI: {
    id: 'awi',
    name: AWI_NAME,
    role: 'Team Lead • Top 5 Sales',
    targetType: 'sales',
    danceVariant: 'linda',
    accent: '#6366f1',
    soft: '#e0e7ff',
    gradient: 'linear-gradient(135deg, #6366f1, #818cf8)',
  },
  SHAKTI: {
    id: 'shakti',
    name: 'SHAKTI',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    danceVariant: 'shakti',
    accent: '#34d399',
    soft: '#d1fae5',
    gradient: 'linear-gradient(135deg, #34d399, #6ee7b7)',
  },
  KAVITA: {
    id: 'kavita',
    name: 'KAVITA',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    danceVariant: 'kavita',
    accent: '#38bdf8',
    soft: '#e0f2fe',
    gradient: 'linear-gradient(135deg, #38bdf8, #7dd3fc)',
  },
  LINDA: {
    id: 'linda',
    name: 'LINDA',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    danceVariant: 'linda',
    accent: '#fbbf24',
    soft: '#fef3c7',
    gradient: 'linear-gradient(135deg, #fbbf24, #fcd34d)',
  },
  MUUGAA: {
    id: 'muugaa',
    name: 'MUUGAA',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    danceVariant: 'kavita',
    accent: '#fb7185',
    soft: '#ffe4e6',
    gradient: 'linear-gradient(135deg, #fb7185, #fda4af)',
  },
  JAY: {
    id: 'jay',
    name: 'JAY',
    role: 'Account Manager • Sales',
    targetType: 'sales',
    danceVariant: 'jay',
    accent: '#a78bfa',
    soft: '#ede9fe',
    gradient: 'linear-gradient(135deg, #a78bfa, #c4b5fd)',
  },
  USHA: {
    id: 'usha',
    name: 'USHA',
    role: 'AR Team • Collection',
    targetType: 'collection',
    danceVariant: 'linda',
    accent: '#f472b6',
    soft: '#fce7f3',
    gradient: 'linear-gradient(135deg, #f472b6, #f9a8d4)',
  },
  KEERTHI: {
    id: 'keerthi',
    name: 'KEERTHI',
    role: 'AR Team • Collection',
    targetType: 'collection',
    danceVariant: 'shakti',
    accent: '#2dd4bf',
    soft: '#ccfbf1',
    gradient: 'linear-gradient(135deg, #2dd4bf, #5eead4)',
  },
  NANTHINI: {
    id: 'nanthini',
    name: 'NANTHINI',
    role: 'AR Team • Collection',
    targetType: 'collection',
    danceVariant: 'kavita',
    accent: '#fb923c',
    soft: '#ffedd5',
    gradient: 'linear-gradient(135deg, #fb923c, #fdba74)',
  },
};

function getStatusTone(percent) {
  if (percent === null || percent === undefined || Number.isNaN(percent)) {
    return 'neutral';
  }
  if (percent >= 100) return 'excellent';
  if (percent >= 75) return 'good';
  if (percent >= 40) return 'progress';
  return 'danger';
}

/**
 * Top 5 outlets by Sales Target for a single Account Manager or a set of managers (e.g. Awi).
 * Outlets with target <= 0 (or blank) are excluded so months with 0 target show nothing.
 */
function buildTopSalesOutlets(salesRows, allowedManagers) {
  const allowedSet = new Set(allowedManagers);
  const storeMap = new Map();

  for (const row of salesRows) {
    const person = normalizePersonName(row.person);
    if (!allowedSet.has(person)) continue;

    const rawStore = (row.store || '').trim();
    if (!rawStore) continue;

    const storeKey = rawStore.toUpperCase();
    const existing = storeMap.get(storeKey) || {
      store: rawStore,
      target: 0,
      actual: 0,
      hasTarget: false,
      hasActual: false,
      fallbackPercent: null,
    };

    if (row.target !== null && row.target !== undefined && !Number.isNaN(row.target)) {
      existing.target += row.target;
      existing.hasTarget = true;
    }

    if (row.sales !== null && row.sales !== undefined && !Number.isNaN(row.sales)) {
      existing.actual += row.sales;
      existing.hasActual = true;
    }

    if (row.salesPercent !== null && row.salesPercent !== undefined && !Number.isNaN(row.salesPercent)) {
      existing.fallbackPercent = row.salesPercent;
    }

    storeMap.set(storeKey, existing);
  }

  const aggregated = Array.from(storeMap.values())
    .filter((item) => item.hasTarget && item.target > 0)
    .map((item) => {
      const actual = item.hasActual ? item.actual : 0;
      const percent = item.target > 0 ? (actual / item.target) * 100 : item.fallbackPercent;
      return {
        store: item.store,
        target: item.target,
        actual,
        percent,
      };
    });

  aggregated.sort((a, b) => {
    const targetDiff = (b.target ?? -1) - (a.target ?? -1);
    if (targetDiff !== 0) return targetDiff;
    return (b.actual ?? -1) - (a.actual ?? -1);
  });

  return aggregated.slice(0, 5);
}

/**
 * Top 5 outlets by Collection Target for AR Team (Column C = row.ar).
 * Outlets with target <= 0 (or blank) are excluded so months with 0 target show nothing.
 */
function buildTopCollectionOutletsByAr(paymentRows, arName) {
  const customerMap = new Map();

  for (const row of paymentRows) {
    const ar = normalizePersonName(row.ar);
    if (ar !== arName) continue;

    const rawCustomer = (row.customer || '').trim();
    if (!rawCustomer) continue;

    const key = rawCustomer.toUpperCase();
    const existing = customerMap.get(key) || {
      store: rawCustomer,
      target: 0,
      actual: 0,
      hasTarget: false,
      hasActual: false,
    };

    if (row.target !== null && row.target !== undefined && !Number.isNaN(row.target)) {
      existing.target += row.target;
      existing.hasTarget = true;
    }

    if (row.collected !== null && row.collected !== undefined && !Number.isNaN(row.collected)) {
      existing.actual += row.collected;
      existing.hasActual = true;
    }

    customerMap.set(key, existing);
  }

  const aggregated = Array.from(customerMap.values())
    .filter((item) => item.hasTarget && item.target > 0)
    .map((item) => {
      const actual = item.hasActual ? item.actual : 0;
      const percent = item.target > 0 ? (actual / item.target) * 100 : 0;
      return {
        store: item.store,
        target: item.target,
        actual,
        percent,
      };
    });

  aggregated.sort((a, b) => {
    const targetDiff = (b.target ?? -1) - (a.target ?? -1);
    if (targetDiff !== 0) return targetDiff;
    return (b.actual ?? -1) - (a.actual ?? -1);
  });

  return aggregated.slice(0, 5);
}

function HomepageDashboard({
  salesRows = [],
  paymentData = {},
  selectedMonth = '',
  roleGroup = 'admin',
  isLoading = false,
}) {
  const paymentRows = paymentData?.rows || [];

  const { awiCard, amCards, arCards } = useMemo(() => {
    const showSalesTeam = roleGroup === 'admin' || roleGroup === 'am';
    const showArTeam = roleGroup === 'admin' || roleGroup === 'ar';

    const awi = showSalesTeam
      ? {
          ...MEMBER_PROFILES.AWI,
          topOutlets: buildTopSalesOutlets(salesRows, ACCOUNT_MANAGER_NAMES),
        }
      : null;

    const ams = showSalesTeam
      ? ACCOUNT_MANAGER_NAMES.map((name) => ({
          ...MEMBER_PROFILES[name],
          topOutlets: buildTopSalesOutlets(salesRows, [name]),
        }))
      : [];

    const ars = showArTeam
      ? AR_TEAM_NAMES.map((name) => ({
          ...MEMBER_PROFILES[name],
          topOutlets: buildTopCollectionOutletsByAr(paymentRows, name),
        }))
      : [];

    return { awiCard: awi, amCards: ams, arCards: ars };
  }, [salesRows, paymentRows, roleGroup]);

  const monthLabel = selectedMonth === 'ALL' ? 'ALL MONTHS' : selectedMonth || 'CURRENT';

  if (isLoading && salesRows.length === 0 && paymentRows.length === 0) {
    return (
      <div className="homepage-dashboard">
        <div className="loading-state">
          <div className="loading-spinner" />
          <p>Loading Top 5 outlets by target...</p>
        </div>
      </div>
    );
  }

  const renderMemberCard = (member, isFeatured = false) => (
    <article
      key={member.id}
      className={`am-bubble-card${isFeatured ? ' am-bubble-card--featured' : ''}`}
      style={{
        '--accent': member.accent,
        '--soft': member.soft,
        '--grad': member.gradient,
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
            danceVariant={member.danceVariant}
            label={`${member.name} dancing WMD teddy mascot`}
          />
          <div className="am-bubble-name-wrap">
            <h3 className="am-bubble-name" title={member.name}>{member.name}</h3>
            <span className="am-bubble-role">{member.role}</span>
          </div>
        </div>

        <span className="am-period-pill">✨ Top 5 • {monthLabel}</span>
      </header>

      {/* Top 5 Outlets Body (shows nothing when month target is 0) */}
      <div className="am-bubble-body">
        {member.topOutlets.length === 0 ? (
          <div className="am-empty-state" />
        ) : (
          <div className="am-outlet-list">
            {member.topOutlets.map((outlet, index) => {
              const rank = index + 1;
              const isTopOne = rank === 1;
              const tone = getStatusTone(outlet.percent);
              const progressWidth =
                outlet.percent !== null && !Number.isNaN(outlet.percent)
                  ? Math.min(Math.max(outlet.percent, 0), 100)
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
                      {formatPercent(outlet.percent)}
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
                      {member.targetType === 'collection' ? '💵' : '✅'} {formatCurrency(outlet.actual)}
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
  );

  return (
    <div className="homepage-dashboard homepage-dashboard--scrollable">
      {/* Row 1: Awi centered at the top */}
      {awiCard && (
        <section className="am-section am-section--featured" aria-label="Team Lead">
          <div className="am-featured-row">
            {renderMemberCard(awiCard, true)}
          </div>
        </section>
      )}

      {/* Row 2: Account Managers (3 on first row, 2 on second row) */}
      {amCards.length > 0 && (
        <section className="am-section" aria-label="Account Managers">
          <div className="am-section-header">
            <span className="am-section-title">Account Managers</span>
            <span className="am-section-badge">{amCards.length} Members • Sales Target</span>
          </div>
          <div className="am-bubble-grid am-bubble-grid--three">
            {amCards.slice(0, 3).map((member) => renderMemberCard(member, false))}
          </div>
          {amCards.length > 3 && (
            <div className="am-bubble-grid am-bubble-grid--two-centered">
              {amCards.slice(3).map((member) => renderMemberCard(member, false))}
            </div>
          )}
        </section>
      )}

      {/* Row 3: AR Team */}
      {arCards.length > 0 && (
        <section className="am-section" aria-label="AR Team">
          <div className="am-section-header">
            <span className="am-section-title">AR Team</span>
            <span className="am-section-badge">{arCards.length} Members • Collection Target</span>
          </div>
          <div className="am-bubble-grid am-bubble-grid--three">
            {arCards.map((member) => renderMemberCard(member, false))}
          </div>
        </section>
      )}
    </div>
  );
}

export default HomepageDashboard;
