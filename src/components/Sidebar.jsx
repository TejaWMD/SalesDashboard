// src/components/Sidebar.jsx
import React from 'react';
import { canAccessView } from '../utils/userAccess';
import './Sidebar.css';

const NAV_ITEMS = [
  {
    id: 'homepage',
    label: 'Homepage',
    shortLabel: 'Home',
    icon: '🏠',
    description: 'Homepage',
  },
  {
    id: 'kpi',
    label: 'KPI',
    shortLabel: 'KPI',
    icon: '🎯',
    description: 'Account Managers KPI',
  },
  {
    id: 'sales',
    label: 'Sales',
    shortLabel: 'Sales',
    icon: '💰',
    description: 'Sales Performance',
  },
  {
    id: 'collection',
    label: 'Collection',
    shortLabel: 'Collect',
    icon: '💵',
    description: 'Collection Tracking',
  },
  {
    id: 'online',
    label: 'Online',
    shortLabel: 'Online',
    icon: '🛒',
    description: 'Online Sales Performance',
  },
];

function Sidebar({
  activeView,
  onViewChange,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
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

  const roleBadgeText =
    isAdmin ? 'ADMIN' : roleGroup === 'ar' ? 'AR TEAM' : 'ACCOUNT MANAGER';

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
            const visibleNavItems = NAV_ITEMS.filter((item) => canAccessView(roleGroup, item.id));

  const roleBadgeText =
    isAdmin ? 'ADMIN' : roleGroup === 'ar' ? 'AR TEAM' : 'ACCOUNT MANAGER';

  return (
              <button
                key={item.id}
                type="button"
                className={`app-sidebar__link ${isActive ? 'active' : ''}`}
                onClick={() => handleSelect(item.id)}
                title={item.description}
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
                title="Track User Logins, Live Status & Dashboard Activity"
              >
                <span className="app-sidebar__link-icon">🛡️</span>
                <span className="app-sidebar__link-label">User Tracker</span>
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
                title="Download Monthly KPI PDF Report"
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

        {/* Bottom Logged-In User Account Pill, Portal & Logout */}
        {currentUserEmail && (
          <div className="app-sidebar__footer">
            <div className="app-sidebar__footer-actions">
              

              {/* {onLockDashboard && (
                <button
                  type="button"
                  className="app-sidebar__logout-btn"
                  onClick={onLockDashboard}
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Logout</span>
                </button>
              )} */}
            </div>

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
    </>
  );
}

export default Sidebar;