// src/components/TvControls.jsx
import React from 'react';
import wmdLogo from '../assets/wmd-logo.jpg';
import { formatYearMonthLabel } from '../utils/fetchOrderTracking';
import './TvControls.css';

function TvControls({
  selectedMonth,
  onMonthChange,
  availableMonths,
  onlineTabs = [],
  selectedOnlineTab = '',
  onOnlineTabChange,
  cnMonths = [],
  selectedCnMonth = 'ALL',
  onCnMonthChange,
  cnCompareMonths = [],
  selectedCnCompareMonth = 'ALL',
  onCnCompareMonthChange,
  collectionMonths = [],
  selectedCollectionGid = '',
  onCollectionMonthChange,
  ordersMonths = [],
  selectedOrdersMonth = 'ALL',
  onOrdersMonthChange,
  activeView,
  activeSubTab,
  onSubTabChange,
  isAdmin = false,
  homepageTeamTab = 'am',
  onHomepageTeamTabChange,
  kpiTeamTab = 'am',
  onKpiTeamTabChange,
  salesTeamTab = 'am',
  onSalesTeamTabChange,
  listingTeamTab = 'am',
  onListingTeamTabChange,
  collectionTeamTab = 'am',
  onCollectionTeamTabChange,
  lastUpdated,
  onManualRefresh,
  isLoading,
  isFullscreen,
  onToggleFullscreen,
  onReturnToMainApp,
}) {
  const showHeaderTabs =
    activeView === 'sales' ||
    activeView === 'listing' ||
    activeView === 'collection' ||
    activeView === 'credit-note' ||
    activeView === 'order-tracking';

  const isCnCompareSubTab =
    activeView === 'collection' && activeSubTab === 'cn-vs-collection';

  const hasMonthSelect =
    isCnCompareSubTab ||
    activeView === 'homepage' ||
    activeView === 'sales' ||
    activeView === 'kpi' ||
    activeView === 'collection' ||
    activeView === 'credit-note' ||
    activeView === 'order-tracking' ||
    (activeView === 'online' && onlineTabs.length > 0);

  const hasTeamSwitcher =
    isAdmin &&
    ((activeView === 'homepage' && Boolean(onHomepageTeamTabChange)) ||
      (activeView === 'kpi' && Boolean(onKpiTeamTabChange)) ||
      (activeView === 'sales' && Boolean(onSalesTeamTabChange)) ||
      (activeView === 'listing' && Boolean(onListingTeamTabChange)) ||
      (activeView === 'collection' && !isCnCompareSubTab && Boolean(onCollectionTeamTabChange)));

  const hasLeftControls = hasMonthSelect || hasTeamSwitcher || showHeaderTabs;

  return (
    <div className={`tv-controls ${!hasLeftControls ? 'tv-controls--no-left' : ''}`}>
      {/* Left controls: Month selector & Dashboard/Table Tabs */}
      <div className="tv-controls__group tv-controls__left">
        {isCnCompareSubTab ? (
          <div className="tv-controls__item tv-controls__item--month">
            <label htmlFor="cn-compare-month-select" className="tv-controls__label">
              Month
            </label>
            <div className="tv-controls__select-wrap">
              <svg className="tv-controls__select-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <select
                id="cn-compare-month-select"
                aria-label="Select CN vs Collection month"
                className="tv-controls__select"
                value={selectedCnCompareMonth}
                onChange={(e) =>
                  onCnCompareMonthChange && onCnCompareMonthChange(e.target.value)
                }
              >
                <option value="ALL">
                  {cnCompareMonths.length > 0
                    ? `All (${cnCompareMonths.join('/')})`
                    : 'All'}
                </option>
                {cnCompareMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <svg className="tv-controls__select-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
          </div>
        ) : activeView === 'homepage' ||
        activeView === 'sales' ||
        activeView === 'kpi' ||
        activeView === 'collection' ? (
          <div className="tv-controls__item tv-controls__item--month">
            <label htmlFor="month-select" className="tv-controls__label">
              Month
            </label>
            <div className="tv-controls__select-wrap">
              <svg className="tv-controls__select-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <select
                id="month-select"
                aria-label="Select month"
                className="tv-controls__select"
                value={selectedMonth}
                onChange={(e) => onMonthChange(e.target.value)}
              >
                <option value="ALL">All</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <svg className="tv-controls__select-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
          </div>
        ) : activeView === 'credit-note' ? (
          <div className="tv-controls__item tv-controls__item--month">
            <label htmlFor="cn-month-select" className="tv-controls__label">
              Month
            </label>
            <div className="tv-controls__select-wrap">
              <svg className="tv-controls__select-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <select
                id="cn-month-select"
                aria-label="Select credit note month"
                className="tv-controls__select"
                value={selectedCnMonth}
                onChange={(e) => onCnMonthChange && onCnMonthChange(e.target.value)}
              >
                <option value="ALL">All</option>
                {cnMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <svg className="tv-controls__select-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
          </div>
        ) : activeView === 'order-tracking' ? (
          <div className="tv-controls__item tv-controls__item--month">
            <label htmlFor="orders-month-select" className="tv-controls__label">
              Month
            </label>
            <div className="tv-controls__select-wrap">
              <svg className="tv-controls__select-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <select
                id="orders-month-select"
                aria-label="Select orders month"
                className="tv-controls__select"
                value={selectedOrdersMonth}
                onChange={(e) => onOrdersMonthChange && onOrdersMonthChange(e.target.value)}
              >
                <option value="ALL">All</option>
                {ordersMonths.map((ym) => (
                  <option key={ym} value={ym}>
                    {formatYearMonthLabel(ym)}
                  </option>
                ))}
              </select>
              <svg className="tv-controls__select-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
          </div>
        ) : activeView === 'online' && onlineTabs.length > 0 ? (
          <div className="tv-controls__item tv-controls__item--month">
            <label htmlFor="online-month-select" className="tv-controls__label">
              Month
            </label>
            <div className="tv-controls__select-wrap">
              <svg className="tv-controls__select-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <select
                id="online-month-select"
                aria-label="Select online month"
                className="tv-controls__select"
                value={selectedOnlineTab}
                onChange={(e) => onOnlineTabChange(e.target.value)}
              >
                {onlineTabs.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <svg className="tv-controls__select-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
          </div>
        ) : null}

        {/* Admin-only Homepage Team Switcher: AR / AM / SE */}
        {activeView === 'homepage' && isAdmin && onHomepageTeamTabChange && (
          <div className="tv-view-switcher tv-view-switcher--team" role="tablist" aria-label="Homepage Team Tabs">
            <button
              type="button"
              role="tab"
              aria-selected={homepageTeamTab === 'ar'}
              className={`tv-view-btn ${homepageTeamTab === 'ar' ? 'active' : ''}`}
              onClick={() => onHomepageTeamTabChange('ar')}
              title="AR Team Homepage"
            >
              AR
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={homepageTeamTab === 'am'}
              className={`tv-view-btn ${homepageTeamTab === 'am' ? 'active' : ''}`}
              onClick={() => onHomepageTeamTabChange('am')}
              title="Account Manager Homepage"
            >
              AM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={homepageTeamTab === 'se'}
              className={`tv-view-btn ${homepageTeamTab === 'se' ? 'active' : ''}`}
              onClick={() => onHomepageTeamTabChange('se')}
              title="Sales Executive Homepage"
            >
              SE
            </button>
          </div>
        )}

        {/* Admin-only KPI Team Switcher: AR / AM / SE */}
        {activeView === 'kpi' && isAdmin && onKpiTeamTabChange && (
          <div className="tv-view-switcher tv-view-switcher--team" role="tablist" aria-label="KPI Team Tabs">
            <button
              type="button"
              role="tab"
              aria-selected={kpiTeamTab === 'ar'}
              className={`tv-view-btn ${kpiTeamTab === 'ar' ? 'active' : ''}`}
              onClick={() => onKpiTeamTabChange('ar')}
              title="AR Team KPI"
            >
              AR
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={kpiTeamTab === 'am'}
              className={`tv-view-btn ${kpiTeamTab === 'am' ? 'active' : ''}`}
              onClick={() => onKpiTeamTabChange('am')}
              title="Account Manager KPI"
            >
              AM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={kpiTeamTab === 'se'}
              className={`tv-view-btn ${kpiTeamTab === 'se' ? 'active' : ''}`}
              onClick={() => onKpiTeamTabChange('se')}
              title="Sales Executive KPI"
            >
              SE
            </button>
          </div>
        )}

        {/* Admin-only Sales Team Switcher: AM vs SE */}
        {activeView === 'sales' && isAdmin && onSalesTeamTabChange && (
          <div className="tv-view-switcher tv-view-switcher--team" role="tablist" aria-label="Sales Team Tabs">
            <button
              type="button"
              role="tab"
              aria-selected={salesTeamTab === 'am'}
              className={`tv-view-btn ${salesTeamTab === 'am' ? 'active' : ''}`}
              onClick={() => onSalesTeamTabChange('am')}
              title="Account Manager Sales"
            >
              AM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={salesTeamTab === 'se'}
              className={`tv-view-btn ${salesTeamTab === 'se' ? 'active' : ''}`}
              onClick={() => onSalesTeamTabChange('se')}
              title="Sales Executive Sales"
            >
              SE
            </button>
          </div>
        )}

        {/* Admin-only Listing Team Switcher: AM vs SE */}
        {activeView === 'listing' && isAdmin && onListingTeamTabChange && (
          <div className="tv-view-switcher tv-view-switcher--team" role="tablist" aria-label="Listing Team Tabs">
            <button
              type="button"
              role="tab"
              aria-selected={listingTeamTab === 'am'}
              className={`tv-view-btn ${listingTeamTab === 'am' ? 'active' : ''}`}
              onClick={() => onListingTeamTabChange('am')}
              title="Account Manager Listing"
            >
              AM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={listingTeamTab === 'se'}
              className={`tv-view-btn ${listingTeamTab === 'se' ? 'active' : ''}`}
              onClick={() => onListingTeamTabChange('se')}
              title="Sales Executive Listing"
            >
              SE
            </button>
          </div>
        )}

        {/* Admin-only Collection Team Switcher: Account Manager vs AR Team (hidden on CN vs Collection) */}
        {activeView === 'collection' &&
          !isCnCompareSubTab &&
          isAdmin &&
          onCollectionTeamTabChange && (
          <div className="tv-view-switcher tv-view-switcher--team" role="tablist" aria-label="Collection Team Tabs">
            <button
              type="button"
              role="tab"
              aria-selected={collectionTeamTab === 'am'}
              className={`tv-view-btn ${collectionTeamTab === 'am' ? 'active' : ''}`}
              onClick={() => onCollectionTeamTabChange('am')}
              title="Account Manager Collection"
            >
              AM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={collectionTeamTab === 'ar'}
              className={`tv-view-btn ${collectionTeamTab === 'ar' ? 'active' : ''}`}
              onClick={() => onCollectionTeamTabChange('ar')}
              title="AR Team Collection"
            >
              AR
            </button>
          </div>
        )}

        {/* Header Tabs for Sales, Listing, Collection & Credit Note */}
        {showHeaderTabs && (
          <div
            className={`tv-view-switcher tv-view-switcher--tabs ${
              activeView === 'collection'
                ? 'tv-view-switcher--tabs-four'
                : !hasTeamSwitcher
                  ? 'tv-view-switcher--tabs-compact'
                  : ''
            }`}
            role="tablist"
            aria-label="View Mode Tabs"
          >
            {activeView === 'listing' ? (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSubTab === 'dashboard'}
                  className={`tv-view-btn ${activeSubTab === 'dashboard' ? 'active' : ''}`}
                  onClick={() => onSubTabChange('dashboard')}
                  title="Dashboard View"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSubTab === 'table'}
                  className={`tv-view-btn ${activeSubTab === 'table' ? 'active' : ''}`}
                  onClick={() => onSubTabChange('table')}
                  title="Table View"
                >
                  Table
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSubTab === 'sku'}
                  className={`tv-view-btn ${activeSubTab === 'sku' ? 'active' : ''}`}
                  onClick={() => onSubTabChange('sku')}
                  title="SKU View"
                >
                  SKU
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSubTab === 'dashboard'}
                  className={`tv-view-btn ${activeSubTab === 'dashboard' ? 'active' : ''}`}
                  onClick={() => onSubTabChange('dashboard')}
                  title="Dashboard View"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSubTab === 'table'}
                  className={`tv-view-btn ${activeSubTab === 'table' ? 'active' : ''}`}
                  onClick={() => onSubTabChange('table')}
                  title="Table View"
                >
                  Table
                </button>
                {activeView === 'collection' && (
                  <>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeSubTab === 'cn-vs-collection'}
                      className={`tv-view-btn ${activeSubTab === 'cn-vs-collection' ? 'active' : ''}`}
                      onClick={() => onSubTabChange('cn-vs-collection')}
                      title="CN vs Collection Comparison"
                    >
                      CN vs Collection
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeSubTab === 'payment-update'}
                      className={`tv-view-btn ${activeSubTab === 'payment-update' ? 'active' : ''}`}
                      onClick={() => onSubTabChange('payment-update')}
                      title="Payment Updates"
                    >
                      Updates
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Right controls: Live sync, Refresh, Fullscreen (desktop/TV), WMD Logo (desktop/TV) */}
      <div className="tv-controls__group tv-controls__right">
        <div
          className="tv-controls__sync-status"
          title={
            isLoading
              ? activeView === 'order-tracking'
                ? 'Syncing orders...'
                : activeView === 'listing'
                  ? 'Syncing listing...'
                  : 'Syncing Google Sheets...'
              : `Last synced: ${lastUpdated || 'Just now'}`
          }
        >
          <span className={`tv-controls__live-dot ${isLoading ? 'pulsing' : ''}`} />
          <span className="tv-controls__last-sync">
            {isLoading ? 'Syncing...' : lastUpdated || 'Live'}
          </span>
        </div>

        {/* Manual Refresh Button (icon-only) */}
        <button
          type="button"
          className="tv-btn tv-btn--icon tv-btn--refresh"
          onClick={onManualRefresh}
          disabled={isLoading}
          title="Refresh data"
          aria-label="Refresh data"
        >
          <svg
            className={`tv-btn__icon ${isLoading ? 'spin' : ''}`}
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        </button>

        {/* Fullscreen Button (desktop/TV only) */}
        <button
          type="button"
          className="tv-btn tv-btn--icon tv-btn--fullscreen"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? (
            <svg className="tv-btn__icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
            </svg>
          ) : (
            <svg className="tv-btn__icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
            </svg>
          )}
        </button>

        {/* WMD Company Logo Button -> Return to MainApp Homepage (desktop/TV) */}
        <button
          type="button"
          className="tv-company-logo tv-company-logo--btn"
          onClick={onReturnToMainApp}
          title="Main Portal"
          aria-label="Return to Main Portal"
        >
          <img
            src={wmdLogo}
            alt="WMD Logo"
            className="tv-company-logo__img"
          />
        </button>
      </div>
    </div>
  );
}

export default TvControls;
