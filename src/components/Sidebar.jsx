// src/components/Sidebar.jsx
import React from 'react';
import { canAccessView } from '../utils/userAccess';
import './Sidebar.css';

const NAV_ITEMS = [
  {
    id: 'homepage',
    label: 'Home',
    icon: '🏠',
  },
  {
    id: 'kpi',
    label: 'KPI',
    icon: '🎯',
  },
  {
    id: 'sales',
    label: 'Sales',
    icon: '💰',
  },
  {
    id: 'listing',
    label: 'Listing',
    icon: '📋',
  },
  {
    id: 'collection',
    label: 'Collection',
    icon: '💵',
  },
  {
    id: 'credit-note',
    label: 'Credit Note',
    icon: '🧾',
  },
  {
    id: 'online',
    label: 'Online',
    icon: '🛒',
  },
  {
    id: 'order-tracking',
    label: 'Orders',
    icon: '📦',
  },
];

function Sidebar({
  activeView,
  onViewChange,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onOpenMobile,
  onCloseMobile,
  currentUserEmail,
  isAdmin,
  roleGroup = 'am',
  onOpenReportModal,
  isGeneratingReport = false,
  onReturnToMainApp,
  onLockDashboard,
}) {
  const handleSelect = (viewId) => {
    onViewChange(viewId);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => canAccessView(roleGroup, item.id));

  // Primary quick-access tabs for the phone bottom bar (up to 4 direct views + Menu drawer)
  const mobileBottomItems = visibleNavItems.slice(0, 4);
  const mobilePrimaryIds = new Set(mobileBottomItems.map((i) => i.id));
  const isOverflowViewActive = !mobilePrimaryIds.has(activeView);

  const roleBadgeText =
    isAdmin
      ? 'ADMIN'
      : roleGroup === 'ar'
        ? 'AR TEAM'
        : roleGroup === 'se'
          ? 'SE'
          : 'AM';

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className={`sidebar-backdrop ${isMobileOpen ? 'sidebar-backdrop--visible' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        className={`app-sidebar ${isCollapsed ? 'app-sidebar--collapsed' : 'app-sidebar--expanded'} ${
          isMobileOpen ? 'app-sidebar--mobile-open' : ''
        }`}
        aria-label="Main Navigation"
      >
        {/* Top Header / Collapse Toggle */}
        <div className="app-sidebar__header">
          <div className="app-sidebar__brand">
            <span className="app-sidebar__brand-text">MENU</span>
          </div>

          <button
            type="button"
            className="app-sidebar__toggle-btn"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            <svg
              className={`app-sidebar__toggle-svg ${isCollapsed ? 'rotated' : ''}`}
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            className="app-sidebar__mobile-close"
            onClick={onCloseMobile}
            aria-label="Close Navigation Menu"
          >
            ✕
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="app-sidebar__nav">
          {visibleNavItems.map((item) => {
            const isActive = activeView === item.id;

            return (
              <button
                key={item.id}
                type="button"
                className={`app-sidebar__link ${isActive ? 'active' : ''}`}
                onClick={() => handleSelect(item.id)}
                title={item.label}
              >
                <span className="app-sidebar__link-icon">{item.icon}</span>
                <span className="app-sidebar__link-label">{item.label}</span>
                {isActive && <span className="app-sidebar__active-indicator" />}
              </button>
            );
          })}

          {/* Admin-Only Tracking & PDF Report Section */}
          {isAdmin && (
            <div className="app-sidebar__admin-section">
              <div className="app-sidebar__section-divider">
                <span>ADMIN</span>
              </div>

              {/* User Activity Tracker */}
              <button
                type="button"
                className={`app-sidebar__link app-sidebar__link--admin ${
                  activeView === 'admin' ? 'active' : ''
                }`}
                onClick={() => handleSelect('admin')}
                title="Activity"
              >
                <span className="app-sidebar__link-icon">🛡️</span>
                <span className="app-sidebar__link-label">Activity</span>
                {activeView === 'admin' && (
                  <span className="app-sidebar__active-indicator" />
                )}
              </button>

              {/* Monthly PDF Report Button (Admin Only) */}
              <button
                type="button"
                className={`app-sidebar__link app-sidebar__link--report ${
                  isGeneratingReport ? 'loading' : ''
                }`}
                onClick={() => {
                  if (!isGeneratingReport && onOpenReportModal) {
                    onOpenReportModal();
                    if (onCloseMobile) onCloseMobile();
                  }
                }}
                disabled={isGeneratingReport}
                title="Monthly PDF Report"
              >
                <span className="app-sidebar__link-icon">
                  {isGeneratingReport ? (
                    <span className="app-sidebar__spinner" />
                  ) : (
                    '📄'
                  )}
                </span>
                <span className="app-sidebar__link-label">
                  {isGeneratingReport ? 'Exporting...' : 'Monthly Report'}
                </span>
                <span className="app-sidebar__report-badge">
                  {isGeneratingReport ? '...' : 'PDF'}
                </span>
              </button>
            </div>
          )}
        </nav>

        {/* Bottom Logged-In User Account Pill */}
        {currentUserEmail && (
          <div className="app-sidebar__footer">
            <div
              className={`app-sidebar__user-card ${
                isAdmin ? 'app-sidebar__user-card--admin' : ''
              }`}
              title={`Logged in as: ${currentUserEmail}${isAdmin ? ' (Admin)' : ''}`}
            >
              <div className="app-sidebar__user-avatar">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span className="app-sidebar__user-online-dot" />
              </div>
              <div className="app-sidebar__user-info">
                <span className="app-sidebar__user-role">
                  {roleBadgeText}
                </span>
                <span className="app-sidebar__user-email">{currentUserEmail}</span>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Thumb-friendly Mobile Bottom Navigation Bar (phones <= 768px) */}
      <nav className="mobile-bottom-nav" aria-label="Quick Navigation">
        {mobileBottomItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-bottom-nav__btn ${isActive ? 'active' : ''}`}
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="mobile-bottom-nav__icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="mobile-bottom-nav__label">
                {item.id === 'credit-note' ? 'CN' : item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          className={`mobile-bottom-nav__btn ${
            isMobileOpen || isOverflowViewActive ? 'active' : ''
          }`}
          onClick={() => {
            if (isMobileOpen && onCloseMobile) onCloseMobile();
            else if (onOpenMobile) onOpenMobile();
          }}
          aria-label="Open full navigation menu"
          aria-expanded={isMobileOpen}
        >
          <span className="mobile-bottom-nav__icon" aria-hidden="true">
            ☰
          </span>
          <span className="mobile-bottom-nav__label">More</span>
          {isOverflowViewActive && <span className="mobile-bottom-nav__dot" />}
        </button>
      </nav>
    </>
  );
}

export default Sidebar;