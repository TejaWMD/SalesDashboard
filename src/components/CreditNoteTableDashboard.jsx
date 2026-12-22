// src/components/CreditNoteTableDashboard.jsx
import React, { useState, useMemo, useEffect } from 'react';
import { formatCurrency } from '../utils/fetchSheet';
import './TableDashboard.css';
import './CreditNoteDashboard.css';

function CreditNoteTableDashboard({
  rows = [],
  selectedCompany = 'ALL',
  onCompanyChange,
  selectedReason = 'ALL',
  onReasonChange,
  initialOutletFilter = 'ALL',
  onClearInitialOutlet,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOutlet, setSelectedOutlet] = useState(initialOutletFilter || 'ALL');
  const [selectedSm, setSelectedSm] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedIssueBy, setSelectedIssueBy] = useState('ALL');
  const [sortBy, setSortBy] = useState('dateSortValue');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Sync drill-down outlet filter from Dashboard view
  useEffect(() => {
    if (initialOutletFilter && initialOutletFilter !== 'ALL') {
      setSelectedOutlet(initialOutletFilter);
    }
  }, [initialOutletFilter]);

  // Distinct dropdown filter options
  const filterOptions = useMemo(() => {
    const outlets = new Set();
    const reasons = new Set();
    const sms = new Set();
    const statuses = new Set();
    const issuers = new Set();

    rows.forEach((r) => {
      if (r.mainOutlet) outlets.add(r.mainOutlet);
      if (r.reason) reasons.add(r.reason);
      if (r.smDetails) sms.add(r.smDetails);
      if (r.status) statuses.add(r.status);
      if (r.issueBy) issuers.add(r.issueBy);
    });

    return {
      outlets: Array.from(outlets).sort(),
      reasons: Array.from(reasons).sort(),
      sms: Array.from(sms).sort(),
      statuses: Array.from(statuses).sort(),
      issuers: Array.from(issuers).sort(),
    };
  }, [rows]);

  // Reset outlet/other dropdown if selected value no longer exists in newly selected month
  useEffect(() => {
    if (selectedOutlet !== 'ALL' && !filterOptions.outlets.includes(selectedOutlet)) {
      setSelectedOutlet('ALL');
    }
    if (
      selectedReason !== 'ALL' &&
      filterOptions.reasons.length > 0 &&
      !filterOptions.reasons.includes(selectedReason) &&
      onReasonChange
    ) {
      onReasonChange('ALL');
    }
    if (selectedSm !== 'ALL' && !filterOptions.sms.includes(selectedSm)) {
      setSelectedSm('ALL');
    }
    if (selectedStatus !== 'ALL' && !filterOptions.statuses.includes(selectedStatus)) {
      setSelectedStatus('ALL');
    }
    if (selectedIssueBy !== 'ALL' && !filterOptions.issuers.includes(selectedIssueBy)) {
      setSelectedIssueBy('ALL');
    }
  }, [
    filterOptions,
    selectedOutlet,
    selectedReason,
    onReasonChange,
    selectedSm,
    selectedStatus,
    selectedIssueBy,
  ]);

  const activeDropdownFilterCount = [
    selectedCompany !== 'ALL',
    selectedOutlet !== 'ALL',
    selectedReason !== 'ALL',
    selectedSm !== 'ALL',
    selectedStatus !== 'ALL',
    selectedIssueBy !== 'ALL',
  ].filter(Boolean).length;

  const hasActiveFilters = searchTerm.trim() !== '' || activeDropdownFilterCount > 0;

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedOutlet('ALL');
    setSelectedSm('ALL');
    setSelectedStatus('ALL');
    setSelectedIssueBy('ALL');
    if (onCompanyChange) onCompanyChange('ALL');
    if (onReasonChange) onReasonChange('ALL');
    if (onClearInitialOutlet) onClearInitialOutlet();
  };

  // Filtered and sorted CN rows
  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (selectedCompany !== 'ALL' && r.company !== selectedCompany) return false;
        if (selectedOutlet !== 'ALL' && r.mainOutlet !== selectedOutlet) return false;
        if (selectedReason !== 'ALL' && r.reason !== selectedReason) return false;
        if (selectedSm !== 'ALL' && r.smDetails !== selectedSm) return false;
        if (selectedStatus !== 'ALL' && r.status !== selectedStatus) return false;
        if (selectedIssueBy !== 'ALL' && r.issueBy !== selectedIssueBy) return false;

        if (q) {
          const hay = [
            r.date,
            r.cnNo,
            r.company,
            r.grnNote,
            r.mainOutlet,
            r.customer,
            r.reason,
            r.otherIssue,
            r.smDetails,
            r.status,
            r.approvedDate,
            r.issueBy,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const valA = a[sortBy];
        const valB = b[sortBy];

        if (valA === valB) return 0;
        if (valA === null || valA === undefined || valA === '') return 1;
        if (valB === null || valB === undefined || valB === '') return -1;

        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortOrder === 'asc' ? valA - valB : valB - valA;
        }
        return sortOrder === 'asc'
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });
  }, [
    rows,
    searchTerm,
    selectedCompany,
    selectedOutlet,
    selectedReason,
    selectedSm,
    selectedStatus,
    selectedIssueBy,
    sortBy,
    sortOrder,
  ]);

  const filteredTotal = useMemo(
    () => filteredRows.reduce((sum, r) => sum + (Number(r.total) || 0), 0),
    [filteredRows]
  );

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder(
        column === 'total' || column === 'dateSortValue' || column === 'approvedDateSortValue'
          ? 'desc'
          : 'asc'
      );
    }
  };

  const sortIndicator = (col) =>
    sortBy === col ? (sortOrder === 'asc' ? '▲' : '▼') : '↕';

  return (
    <div className="table-dashboard">
      {/* Top Filter Toolbar */}
      <div className="table-top-bar">
        <div className="table-info">
          <h2 className="table-title cn-table-title">Credit Notes</h2>
        </div>

        <div className="cn-table-filters">
          <div className="cn-table-search-row">
            {/* Instant Search */}
            <div className="table-search-box cn-table-search">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Search CN, GRN, customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="table-search-input"
              />
              {searchTerm && (
                <button
                  type="button"
                  className="table-clear-search"
                  onClick={() => setSearchTerm('')}
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Mobile-only collapsible filter toggle so 6 dropdowns never block the table */}
            <button
              type="button"
              className={`cn-mobile-filter-toggle ${
                showMobileFilters || activeDropdownFilterCount > 0 ? 'active' : ''
              }`}
              onClick={() => setShowMobileFilters((prev) => !prev)}
              aria-expanded={showMobileFilters}
            >
              <span>Filters</span>
              {activeDropdownFilterCount > 0 && (
                <span className="cn-mobile-filter-count">{activeDropdownFilterCount}</span>
              )}
              <span className={`cn-mobile-filter-caret ${showMobileFilters ? 'open' : ''}`}>
                ▾
              </span>
            </button>
          </div>

          <div
            className={`cn-table-dropdowns ${
              showMobileFilters ? 'cn-table-dropdowns--open' : ''
            }`}
          >
            {/* Company Filter (All / WMG / WMD) */}
            <select
              className="cn-filter-select"
              aria-label="Filter by Company"
              value={selectedCompany}
              onChange={(e) => onCompanyChange && onCompanyChange(e.target.value)}
            >
              <option value="ALL">All Companies</option>
              <option value="WMG">WMG</option>
              <option value="WMD">WMD</option>
            </select>

            {/* Main Outlet Filter */}
            <select
              className="cn-filter-select"
              aria-label="Filter by Main Outlet"
              value={selectedOutlet}
              onChange={(e) => {
                setSelectedOutlet(e.target.value);
                if (e.target.value === 'ALL' && onClearInitialOutlet) {
                  onClearInitialOutlet();
                }
              }}
            >
              <option value="ALL">All Outlets ({filterOptions.outlets.length})</option>
              {filterOptions.outlets.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>

            {/* Reason Filter */}
            <select
              className="cn-filter-select"
              aria-label="Filter by Reason"
              value={selectedReason}
              onChange={(e) => onReasonChange && onReasonChange(e.target.value)}
            >
              <option value="ALL">All Reasons</option>
              {filterOptions.reasons.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            {/* SM Details Filter */}
            <select
              className="cn-filter-select"
              aria-label="Filter by SM Details"
              value={selectedSm}
              onChange={(e) => setSelectedSm(e.target.value)}
            >
              <option value="ALL">All SM Details</option>
              {filterOptions.sms.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              className="cn-filter-select"
              aria-label="Filter by Status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="ALL">All Status</option>
              {filterOptions.statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* Issue By Filter */}
            <select
              className="cn-filter-select"
              aria-label="Filter by Issue By"
              value={selectedIssueBy}
              onChange={(e) => setSelectedIssueBy(e.target.value)}
            >
              <option value="ALL">All Issue By</option>
              {filterOptions.issuers.map((iss) => (
                <option key={iss} value={iss}>
                  {iss}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="cn-reset-btn"
                onClick={handleResetFilters}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Scrollable CN Table */}
      <div className="table-scroll-wrapper">
        <table className="master-data-table cn-data-table">
          <thead>
            <tr>
              <th onClick={() => handleSort('dateSortValue')} className="sortable text-left table-sticky-col">
                DATE {sortIndicator('dateSortValue')}
              </th>
              <th onClick={() => handleSort('cnNo')} className="sortable text-left">
                CN NO {sortIndicator('cnNo')}
              </th>
              <th onClick={() => handleSort('company')} className="sortable text-center">
                CO. {sortIndicator('company')}
              </th>
              <th onClick={() => handleSort('grnNote')} className="sortable text-left">
                GRN NOTE {sortIndicator('grnNote')}
              </th>
              <th onClick={() => handleSort('mainOutlet')} className="sortable text-left">
                MAIN OUTLET {sortIndicator('mainOutlet')}
              </th>
              <th onClick={() => handleSort('customer')} className="sortable text-left">
                CUSTOMER (SUB-OUTLET) {sortIndicator('customer')}
              </th>
              <th onClick={() => handleSort('reason')} className="sortable text-left">
                REASON {sortIndicator('reason')}
              </th>
              <th onClick={() => handleSort('total')} className="sortable text-right">
                TOTAL {sortIndicator('total')}
              </th>
              <th onClick={() => handleSort('smDetails')} className="sortable text-left">
                SM DETAILS {sortIndicator('smDetails')}
              </th>
              <th onClick={() => handleSort('status')} className="sortable text-center">
                STATUS {sortIndicator('status')}
              </th>
              <th
                onClick={() => handleSort('approvedDateSortValue')}
                className="sortable text-left"
              >
                APPROVED DATE {sortIndicator('approvedDateSortValue')}
              </th>
              <th onClick={() => handleSort('issueBy')} className="sortable text-left">
                ISSUE BY {sortIndicator('issueBy')}
              </th>
            </tr>
          </thead>

          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan="12" className="table-empty-row">
                  No matching Credit Note records.
                </td>
              </tr>
            ) : (
              filteredRows.map((r) => {
                const coClass =
                  r.company === 'WMG'
                    ? 'cn-co-badge--wmg'
                    : r.company === 'WMD'
                      ? 'cn-co-badge--wmd'
                      : 'cn-co-badge--other';

                const statusClass =
                  r.status === 'PENDING'
                    ? 'cn-status-pill--pending'
                    : r.status === '-'
                      ? 'cn-status-pill--blank'
                      : '';

                return (
                  <tr key={r.id}>
                    <td className="font-mono table-sticky-col">{r.date}</td>
                    <td className="cn-table-cell-code">{r.cnNo}</td>
                    <td className="text-center">
                      <span className={`cn-co-badge ${coClass}`}>{r.company}</span>
                    </td>
                    <td className="font-mono" title={r.grnNote}>
                      <span className="cn-cell-truncate cn-col-grn">{r.grnNote}</span>
                    </td>
                    <td className="cn-table-cell-outlet" title={r.mainOutlet}>
                      <span className="cn-cell-truncate cn-col-outlet">{r.mainOutlet}</span>
                    </td>
                    <td className="cn-table-cell-suboutlet" title={r.customer}>
                      <span className="cn-cell-truncate cn-col-customer">{r.customer}</span>
                    </td>
                    <td title={r.otherIssue ? `${r.reason} (${r.otherIssue})` : r.reason}>
                      <div className="cn-reason-cell">
                        <span className="cn-reason-main cn-cell-truncate cn-col-reason">{r.reason}</span>
                        {r.otherIssue && (
                          <span className="cn-reason-note cn-cell-truncate cn-col-reason">{r.otherIssue}</span>
                        )}
                      </div>
                    </td>
                    <td className="text-right cn-table-cell-amount">
                      {formatCurrency(r.total)}
                    </td>
                    <td>
                      <span className="pic-badge">{r.smDetails}</span>
                    </td>
                    <td className="text-center">
                      <span className={`cn-status-pill ${statusClass}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="font-mono">{r.approvedDate}</td>
                    <td>
                      <span className="pic-badge">{r.issueBy}</span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {filteredRows.length > 0 && (
            <tfoot>
              <tr className="table-summary-row">
                <td className="font-bold text-left table-sticky-col">
                  TOTAL ({filteredRows.length})
                </td>
                <td colSpan="6" />
                <td className="text-right font-mono font-bold">
                  {formatCurrency(filteredTotal)}
                </td>
                <td colSpan="4" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

export default CreditNoteTableDashboard;
