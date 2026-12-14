// src/components/HomepageDashboard.jsx
import React, { useMemo } from 'react';
import { formatCurrency, formatPercent } from '../utils/fetchSheet';
import {
  ACCOUNT_MANAGER_NAMES,
  AR_TEAM_NAMES,
  SE_TEAM_NAMES,
  normalizePersonName,
} from '../utils/userAccess';
import { MEMBER_PROFILES } from '../config/memberProfiles';
import MemberAvatar from './MemberAvatar';
import './HomepageDashboard.css';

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
  seSalesRows = [],
  paymentData = {},
  selectedMonth = '',
  activeTeamTab = null,
  roleGroup = 'admin',
  isLoading = false,
}) {
  const paymentRows = paymentData?.rows || [];
  const effectiveTeamTab = activeTeamTab || (roleGroup === 'admin' ? 'am' : roleGroup);

  const { awiCard, amCards, arCards, seCards } = useMemo(() => {
    const showAmTeam = effectiveTeamTab === 'am';
    const showArTeam = effectiveTeamTab === 'ar';
    const showSeTeam = effectiveTeamTab === 'se';

    const awi = showAmTeam
      ? {
          ...MEMBER_PROFILES.AWI,
          topOutlets: buildTopSalesOutlets(salesRows, ACCOUNT_MANAGER_NAMES),
        }
      : null;

    const ams = showAmTeam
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

    const ses = showSeTeam
      ? SE_TEAM_NAMES.map((name) => ({
          ...MEMBER_PROFILES[name],
          topOutlets: buildTopSalesOutlets(seSalesRows, [name]),
        }))
      : [];

    return { awiCard: awi, amCards: ams, arCards: ars, seCards: ses };
  }, [salesRows, seSalesRows, paymentRows, effectiveTeamTab]);

  const monthLabel = selectedMonth === 'ALL' ? 'ALL MONTHS' : selectedMonth || 'CURRENT';

  if (isLoading && salesRows.length === 0 && seSalesRows.length === 0 && paymentRows.length === 0) {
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
      className={`am-bubble-card${isFeatured ? ' am-bubble-card--featured' : ''}${member.cardPattern === 'panda' ? ' am-bubble-card--panda' : ''}`}
      style={{
        '--accent': member.accent,
        '--soft': member.soft,
        '--border': member.border,
        '--card-bg': member.cardBg,
        '--shadow': member.shadow,
        '--grad': member.gradient,
      }}
    >
      {/* Floating decorative bubbles matching KPI page */}
      <span className="am-deco-bubble am-deco-bubble--a" />
      <span className="am-deco-bubble am-deco-bubble--b" />
      <span className="am-deco-bubble am-deco-bubble--c" />

      {/* Header with animated animal avatar (always stage 1 on Homepage) */}
      <header className="am-bubble-head">
        <div className="am-bubble-id">
          <MemberAvatar
            profile={member}
            stage={1}
            size="homepage"
            label={`${member.name} ${member.animal} avatar`}
          />
          <div className="am-bubble-name-wrap">
            <h3 className="am-bubble-name" title={member.name}>{member.name}</h3>
            <span className="am-bubble-role" title={member.role}>{member.role}</span>
            <span className="am-period-pill">✨ Top 5 • {monthLabel}</span>
          </div>
        </div>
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

      {/* Row 4: SE Team (3 + 3 on full rows, centered last row for 1 or 2 remaining cards) */}
      {seCards.length > 0 && (
        <section className="am-section" aria-label="Sales Executives">
          <div className="am-section-header">
            <span className="am-section-title">Sales Executives (SE)</span>
            <span className="am-section-badge">{seCards.length} Members • Sales Target</span>
          </div>
          <div className="am-bubble-grid am-bubble-grid--three">
            {seCards.slice(0, 6).map((member) => renderMemberCard(member, false))}
          </div>
          {seCards.length > 6 && (
            <div
              className={`am-bubble-grid ${
                seCards.length === 7
                  ? 'am-bubble-grid--one-centered'
                  : seCards.length === 8
                    ? 'am-bubble-grid--two-centered'
                    : 'am-bubble-grid--three'
              }`}
            >
              {seCards.slice(6).map((member) => renderMemberCard(member, false))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default HomepageDashboard;
