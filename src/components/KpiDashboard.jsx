// src/components/KpiDashboard.jsx
import React, { useMemo } from 'react';
import { formatCurrency, formatPercent } from '../utils/fetchSheet';
import {
  ACCOUNT_MANAGER_NAMES,
  AR_TEAM_NAMES,
  AWI_NAME,
  normalizePersonName,
} from '../utils/userAccess';
import TeddyMascot from './TeddyMascot';
import './KpiDashboard.css';

const MEMBER_PROFILES = {
  SHAKTI:   { avatar: 'S', emoji: '🐭', animal: 'Rat',          avatarVariant: 'shakti', accent: '#34d399', soft: '#d1fae5', gradient: 'linear-gradient(135deg, #34d399, #6ee7b7)' },
  KAVITA:   { avatar: 'K', emoji: '🐨', animal: 'Koala',        avatarVariant: 'kavita', accent: '#38bdf8', soft: '#e0f2fe', gradient: 'linear-gradient(135deg, #38bdf8, #7dd3fc)' },
  LINDA:    { avatar: 'L', emoji: '🦉', animal: 'Owl',          avatarVariant: 'linda',  accent: '#fbbf24', soft: '#fef3c7', gradient: 'linear-gradient(135deg, #fbbf24, #fcd34d)' },
  MUUGAA:   { avatar: 'M', emoji: '🐨', animal: 'Koala',        avatarVariant: 'kavita', accent: '#fb7185', soft: '#ffe4e6', gradient: 'linear-gradient(135deg, #fb7185, #fda4af)' },
  JAY:      { avatar: 'J', emoji: '🦛', animal: 'Hippopotamus', avatarVariant: 'jay',    accent: '#a78bfa', soft: '#ede9fe', gradient: 'linear-gradient(135deg, #a78bfa, #c4b5fd)' },
  AWI:      { avatar: 'A', emoji: '👑', animal: 'Owl',          avatarVariant: 'linda',  accent: '#6366f1', soft: '#e0e7ff', gradient: 'linear-gradient(135deg, #6366f1, #818cf8)' },
  USHA:     { avatar: 'U', emoji: '🦉', animal: 'Owl',          avatarVariant: 'linda',  accent: '#f472b6', soft: '#fce7f3', gradient: 'linear-gradient(135deg, #f472b6, #f9a8d4)' },
  KEERTHI:  { avatar: 'K', emoji: '🐭', animal: 'Rat',          avatarVariant: 'shakti', accent: '#2dd4bf', soft: '#ccfbf1', gradient: 'linear-gradient(135deg, #2dd4bf, #5eead4)' },
  NANTHINI: { avatar: 'N', emoji: '🦛', animal: 'Hippopotamus', avatarVariant: 'jay',    accent: '#fb923c', soft: '#ffedd5', gradient: 'linear-gradient(135deg, #fb923c, #fdba74)' },
};

const AR_KPI_TARGET_PERCENT = 95; // 95% collection counts as 100% KPI for AR Team (capped at 100%)
const clamp = (v) => Math.max(0, Math.min(100, v || 0));

const getMood = (rate, hasAnyData = true) => {
  if (rate == null || (!hasAnyData && rate === 0)) return { label: 'No data', emoji: '💤', cls: 'neutral' };
  if (rate >= 90) return { label: 'Superstar', emoji: '🌟', cls: 'excellent' };
  if (rate >= 70) return { label: 'Great job', emoji: '✨', cls: 'good' };
  if (rate >= 40) return { label: 'Keep going', emoji: '🌱', cls: 'progress' };
  return { label: 'Push harder', emoji: '🔥', cls: 'danger' };
};

function KpiDashboard({ salesRows = [], paymentData = {}, roleGroup = 'admin' }) {
  const { rows: paymentRows = [] } = paymentData || {};

  const kpiCards = useMemo(() => {
    // 1. Aggregate Sales by Account Manager
    const salesMap = {};
    salesRows.forEach((row) => {
      const name = normalizePersonName(row.person);
      if (!name) return;
      const m = (salesMap[name] ||= { target: 0, sales: 0, storeCount: 0 });
      if (row.target != null && !isNaN(row.target)) m.target += row.target;
      if (row.sales != null && !isNaN(row.sales)) m.sales += row.sales;
      m.storeCount += 1;
    });

    // 2. Aggregate Collection by Account Manager (Column B) and by AR Team (Column C)
    const amCollectionMap = {};
    const arCollectionMap = {};
    paymentRows.forEach((row) => {
      const amName = normalizePersonName(row.accountManager ?? row.person);
      if (amName) {
        const m = (amCollectionMap[amName] ||= { target: 0, collected: 0, pending: 0, customerCount: 0 });
        if (row.target != null && !isNaN(row.target)) m.target += row.target;
        if (row.collected != null && !isNaN(row.collected)) m.collected += row.collected;
        if (row.pending != null && !isNaN(row.pending)) m.pending += row.pending;
        m.customerCount += 1;
      }

      const arName = normalizePersonName(row.ar);
      if (arName) {
        const m = (arCollectionMap[arName] ||= { target: 0, collected: 0, pending: 0, customerCount: 0 });
        if (row.target != null && !isNaN(row.target)) m.target += row.target;
        if (row.collected != null && !isNaN(row.collected)) m.collected += row.collected;
        if (row.pending != null && !isNaN(row.pending)) m.pending += row.pending;
        m.customerCount += 1;
      }
    });

    // 3. Build Account Manager KPI cards (Sales + Collection)
    const amList = ACCOUNT_MANAGER_NAMES.map((name) => {
      const profile = MEMBER_PROFILES[name];
      const s = salesMap[name] || { target: 0, sales: 0, storeCount: 0 };
      const c = amCollectionMap[name] || { target: 0, collected: 0, pending: 0, customerCount: 0 };

      const salesRate = s.target > 0 ? (s.sales / s.target) * 100 : 0;
      const collectionRate = c.target > 0
        ? (c.collected / c.target) * 100
        : c.collected + c.pending > 0
          ? (c.collected / (c.collected + c.pending)) * 100
          : 0;
      const averageKpi = (salesRate + collectionRate) / 2;
      const hasData = s.target > 0 || s.sales > 0 || c.target > 0 || c.collected > 0;

      return {
        id: name.toLowerCase(),
        name,
        roleLabel: 'Account Manager',
        kind: 'am',
        profile,
        salesTarget: s.target,
        salesActual: s.sales,
        salesRate,
        storeCount: s.storeCount,
        collectionTarget: c.target,
        collectionCollected: c.collected,
        collectionPending: c.pending > 0 ? c.pending : Math.max(0, c.target - c.collected),
        collectionRate,
        customerCount: c.customerCount,
        averageKpi,
        mood: getMood(averageKpi, hasData),
      };
    });

    // 4. Build Awi's KPI card (average of the 5 Account Managers' KPI based on Sales & Collection)
    const amCount = amList.length || 1;
    const awiSalesRate = amList.reduce((acc, item) => acc + item.salesRate, 0) / amCount;
    const awiCollectionRate = amList.reduce((acc, item) => acc + item.collectionRate, 0) / amCount;
    const awiAverageKpi = amList.reduce((acc, item) => acc + item.averageKpi, 0) / amCount;
    const awiSalesTarget = amList.reduce((acc, item) => acc + item.salesTarget, 0);
    const awiSalesActual = amList.reduce((acc, item) => acc + item.salesActual, 0);
    const awiCollectionTarget = amList.reduce((acc, item) => acc + item.collectionTarget, 0);
    const awiCollectionCollected = amList.reduce((acc, item) => acc + item.collectionCollected, 0);
    const awiStoreCount = amList.reduce((acc, item) => acc + item.storeCount, 0);
    const awiCustomerCount = amList.reduce((acc, item) => acc + item.customerCount, 0);
    const awiHasData = awiSalesTarget > 0 || awiSalesActual > 0 || awiCollectionTarget > 0 || awiCollectionCollected > 0;

    const awiCard = {
      id: 'awi',
      name: AWI_NAME,
      roleLabel: 'Team Avg (5 AMs)',
      kind: 'am',
      profile: MEMBER_PROFILES.AWI,
      salesTarget: awiSalesTarget,
      salesActual: awiSalesActual,
      salesRate: awiSalesRate,
      storeCount: awiStoreCount,
      collectionTarget: awiCollectionTarget,
      collectionCollected: awiCollectionCollected,
      collectionPending: Math.max(0, awiCollectionTarget - awiCollectionCollected),
      collectionRate: awiCollectionRate,
      customerCount: awiCustomerCount,
      averageKpi: awiAverageKpi,
      mood: getMood(awiAverageKpi, awiHasData),
    };

    // 5. Build AR Team KPI cards (Collection only; 95% counts as 100%, capped at 100%)
    const arList = AR_TEAM_NAMES.map((name) => {
      const profile = MEMBER_PROFILES[name];
      const c = arCollectionMap[name] || { target: 0, collected: 0, pending: 0, customerCount: 0 };

      const rawCollectionRate = c.target > 0
        ? (c.collected / c.target) * 100
        : c.collected + c.pending > 0
          ? (c.collected / (c.collected + c.pending)) * 100
          : 0;

      // 95% collection = 100% KPI, capped at 100%
      const scaledKpi = rawCollectionRate > 0
        ? Math.min(100, (rawCollectionRate / AR_KPI_TARGET_PERCENT) * 100)
        : 0;
      const hasData = c.target > 0 || c.collected > 0;

      return {
        id: name.toLowerCase(),
        name,
        roleLabel: 'AR Team (95% = 100%)',
        kind: 'ar',
        profile,
        salesTarget: 0,
        salesActual: 0,
        salesRate: 0,
        storeCount: 0,
        collectionTarget: c.target,
        collectionCollected: c.collected,
        collectionPending: c.pending > 0 ? c.pending : Math.max(0, c.target - c.collected),
        collectionRate: rawCollectionRate,
        customerCount: c.customerCount,
        averageKpi: scaledKpi,
        mood: getMood(scaledKpi, hasData),
      };
    });

    // Separate Awi (top-center), Account Managers (row 2), and AR Team (new row 3)
    const showSalesTeam = roleGroup === 'admin' || roleGroup === 'am';
    const showArTeam = roleGroup === 'admin' || roleGroup === 'ar';

    const rankedAms = showSalesTeam
      ? [...amList]
          .sort((a, b) => b.averageKpi - a.averageKpi)
          .map((item, i) => ({ ...item, rank: i + 1 }))
      : [];

    const rankedArs = showArTeam
      ? [...arList]
          .sort((a, b) => b.averageKpi - a.averageKpi)
          .map((item, i) => ({ ...item, rank: i + 1 }))
      : [];

    return {
      awiCard: showSalesTeam ? { ...awiCard, rank: 0 } : null,
      amCards: rankedAms,
      arCards: rankedArs,
    };
  }, [salesRows, paymentRows, roleGroup]);

  const { awiCard, amCards, arCards } = kpiCards;

  const renderKpiCard = (member, isAwiHero = false) => {
    const rankBadge = isAwiHero
      ? '👑'
      : member.rank === 1
        ? '🥇'
        : member.rank === 2
          ? '🥈'
          : member.rank === 3
            ? '🥉'
            : '💫';

    return (
      <article
        key={member.id}
        className={`bubble-card${isAwiHero ? ' bubble-card--awi' : ''}`}
        style={{
          '--accent': member.profile.accent,
          '--soft': member.profile.soft,
          '--grad': member.profile.gradient,
        }}
      >
        {/* Floating decorative bubbles */}
        <span className="deco-bubble deco-bubble--a" />
        <span className="deco-bubble deco-bubble--b" />
        <span className="deco-bubble deco-bubble--c" />

        {/* Header */}
        <header className="bubble-head">
          <div className="bubble-id">
            <span className="bubble-avatar" aria-hidden="true">{member.profile.emoji}</span>
            <div className="bubble-name-wrap">
              <h3 className="bubble-name" title={member.name}>{member.name}</h3>
              <span className="bubble-role">{member.roleLabel}</span>
            </div>
          </div>
          <span className="bubble-rank">{rankBadge}</span>
        </header>

        {/* Hero donut + Big Whole-Body Animal Mascot */}
        <div className="bubble-hero">
          <div className="bubble-hero-metrics">
            <div className="donut-wrap">
              <svg className="donut" viewBox="0 0 120 120">
                <circle className="donut-track" cx="60" cy="60" r="50" />
                <circle
                  className="donut-fill"
                  cx="60" cy="60" r="50"
                  style={{
                    strokeDasharray: `${(clamp(member.averageKpi) / 100) * 314}`,
                    stroke: member.profile.accent,
                  }}
                />
              </svg>
              <div className="donut-center">
                <span className="donut-value">{member.averageKpi.toFixed(0)}</span>
                <span className="donut-unit">%</span>
              </div>
            </div>
            <div className="bubble-hero-side">
              <span className="bubble-hero-label">
                {member.kind === 'ar' ? 'AR KPI' : 'Avg KPI'}
              </span>
              <span className={`bubble-mood mood--${member.mood.cls}`}>
                {member.mood.emoji} {member.mood.label}
              </span>
            </div>
          </div>

          <div className="bubble-hero-teddy">
            <TeddyMascot
              danceVariant={member.profile.avatarVariant}
              mood={member.mood.cls}
              label={`${member.name} ${member.profile.animal} ${member.mood.label} avatar`}
            />
          </div>
        </div>

        {/* KPI pills */}
        <div className={`bubble-pills ${member.kind === 'ar' ? 'bubble-pills--single' : ''}`}>
          {member.kind !== 'ar' && (
            <div className="pill pill--sales">
              <div className="pill-top">
                <span className="pill-icon">💰</span>
                <span className="pill-title">Sales</span>
                <span className="pill-rate">{formatPercent(member.salesRate)}</span>
              </div>
              <div className="pill-bar">
                <div
                  className="pill-bar-fill pill-bar-fill--blue"
                  style={{ width: `${clamp(member.salesRate)}%` }}
                />
              </div>
              <div className="pill-nums">
                <span>🎯 {formatCurrency(member.salesTarget)}</span>
                <span>✅ {formatCurrency(member.salesActual)}</span>
              </div>
            </div>
          )}

          <div className="pill pill--collection">
            <div className="pill-top">
              <span className="pill-icon">💵</span>
              <span className="pill-title">
                {member.kind === 'ar' ? 'Collect (95% = 100%)' : 'Collect'}
              </span>
              <span className="pill-rate">{formatPercent(member.collectionRate)}</span>
            </div>
            <div className="pill-bar">
              <div
                className="pill-bar-fill pill-bar-fill--green"
                style={{ width: `${clamp(member.kind === 'ar' ? member.averageKpi : member.collectionRate)}%` }}
              />
            </div>
            <div className="pill-nums">
              <span>🎯 {formatCurrency(member.collectionTarget)}</span>
              <span>✅ {formatCurrency(member.collectionCollected)}</span>
            </div>
          </div>
        </div>

        {/* Footer chips */}
        <footer className="bubble-foot">
          {member.kind !== 'ar' && (
            <span className="chip">🏪 {member.storeCount} outlets</span>
          )}
          <span className="chip">🫶 {member.customerCount} customers</span>
        </footer>
      </article>
    );
  };

  return (
    <div className="kpi-page kpi-page--scrollable">
      {/* Row 1: Awi centered at the top */}
      {awiCard && (
        <section className="kpi-section kpi-section--awi" aria-label="Team Lead KPI">
          <div className="kpi-awi-row">
            {renderKpiCard(awiCard, true)}
          </div>
        </section>
      )}

      {/* Row 2: 5 Account Managers (3 on first row, 2 centered on next row) */}
      {amCards.length > 0 && (
        <section className="kpi-section" aria-label="Account Managers KPI">
          <div className="kpi-section-header">
            <span className="kpi-section-title">Account Managers</span>
            <span className="kpi-section-badge">{amCards.length} Members • Sales &amp; Collection</span>
          </div>
          <div className="bubble-grid bubble-grid--three">
            {amCards.slice(0, 3).map((member) => renderKpiCard(member, false))}
          </div>
          {amCards.length > 3 && (
            <div className="bubble-grid bubble-grid--two-centered">
              {amCards.slice(3).map((member) => renderKpiCard(member, false))}
            </div>
          )}
        </section>
      )}

      {/* Row 3: AR Team (separate row below Account Managers) */}
      {arCards.length > 0 && (
        <section className="kpi-section" aria-label="AR Team KPI">
          <div className="kpi-section-header">
            <span className="kpi-section-title">AR Team</span>
            <span className="kpi-section-badge">{arCards.length} Members • Collection (95% = 100%)</span>
          </div>
          <div className="bubble-grid bubble-grid--three">
            {arCards.map((member) => renderKpiCard(member, false))}
          </div>
        </section>
      )}
    </div>
  );
}

export default KpiDashboard;
