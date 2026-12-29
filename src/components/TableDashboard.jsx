// src/components/TableDashboard.jsx
import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  formatCurrency,
  formatPercent,
  resolveCustomerOutletCount,
} from '../utils/fetchSheet';
import './TableDashboard.css';

function TableDashboard({ rows = [], teamMode = 'am', customerOutletsData = null }) {
  const isSeMode = teamMode === 'se';
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPerson, setSelectedPerson] = useState('ALL');
  const [sortBy, setSortBy] = useState('store');
  const [sortOrder, setSortOrder] = useState('asc');
  const [isTvAutoScroll, setIsTvAutoScroll] = useState(false);

  const scrollContainerRef = useRef(null);

  useEffect(() => {
    setSelectedPerson('ALL');
  }, [teamMode]);

  // Enrich rows with outlet count and per-outlet averages from OUTLETS (AM & SE)
  const enrichedRows = useMemo(() => {
    return rows.map((row) => {
      const outletCount = resolveCustomerOutletCount(row.store, customerOutletsData, {
        teamMode,
        person: row.person,
      });
      const hasOutlets = outletCount !== null && outletCount > 0;
      const avgTargetPerOutlet =
        hasOutlets && row.target !== null && row.target !== undefined
          ? row.target / outletCount
          : null;
      const avgSalesPerOutlet =
        hasOutlets && row.sales !== null && row.sales !== undefined
          ? row.sales / outletCount
          : null;

      return {
        ...row,
        outletCount: hasOutlets ? outletCount : null,
        avgTargetPerOutlet,
        avgSalesPerOutlet,
      };
    });
  }, [rows, customerOutletsData, teamMode]);

  // Distinct persons for filter dropdown
  const uniquePersons = useMemo(() => {
    return Array.from(new Set(enrichedRows.map((r) => r.person))).filter(Boolean).sort();
  }, [enrichedRows]);

  // Filtered & sorted rows
  const filteredRows = useMemo(() => {
    return enrichedRows
      .filter((row) => {
        if (selectedPerson !== 'ALL' && row.person !== selectedPerson) {
          return false;
        }
        if (searchTerm) {
          const term = searchTerm.toLowerCase();
          const matchStore = (row.store || '').toLowerCase().includes(term);
          const matchPerson = (row.person || '').toLowerCase().includes(term);
          const matchMonth = (row.month || '').toLowerCase().includes(term);
          if (!matchStore && !matchPerson && !matchMonth) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let valA = a[sortBy];
        let valB = b[sortBy];

        // Handle nulls/blanks so they sort to bottom
        if (valA === null && valB === null) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;

        if (typeof valA === 'string') {
          return sortOrder === 'asc'
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      });
  }, [enrichedRows, searchTerm, selectedPerson, sortBy, sortOrder]);

  // Computed summary for the filtered set
  const filteredSummary = useMemo(() => {
    let targetTotal = 0;
    let salesTotal = 0;
    let targetCount = 0;
    let salesCount = 0;
    let matchedTargetTotal = 0;
    let matchedTargetOutlets = 0;
    let matchedSalesTotal = 0;
    let matchedSalesOutlets = 0;
    const uniqueOutletMap = new Map();

    filteredRows.forEach((r) => {
      if (r.target !== null && r.target !== undefined) {
        targetTotal += r.target;
        targetCount++;
        if (r.outletCount && r.outletCount > 0) {
          matchedTargetTotal += r.target;
          matchedTargetOutlets += r.outletCount;
        }
      }
      if (r.sales !== null && r.sales !== undefined) {
        salesTotal += r.sales;
        salesCount++;
        if (r.outletCount && r.outletCount > 0) {
          matchedSalesTotal += r.sales;
          matchedSalesOutlets += r.outletCount;
        }
      }
      if (r.outletCount && r.outletCount > 0) {
        const key = `${String(r.store || '').trim().toUpperCase()}::${String(r.person || '').trim().toUpperCase()}`;
        if (!uniqueOutletMap.has(key)) {
          uniqueOutletMap.set(key, r.outletCount);
        }
      }
    });

    const overallPct = targetTotal > 0 ? (salesTotal / targetTotal) * 100 : null;
    let totalUniqueOutlets = 0;
    uniqueOutletMap.forEach((count) => {
      totalUniqueOutlets += count;
    });

    return {
      targetTotal: targetCount > 0 ? targetTotal : null,
      salesTotal: salesCount > 0 ? salesTotal : null,
      overallPct,
      totalUniqueOutlets: totalUniqueOutlets > 0 ? totalUniqueOutlets : null,
      avgTargetPerOutlet:
        matchedTargetOutlets > 0 ? matchedTargetTotal / matchedTargetOutlets : null,
      avgSalesPerOutlet:
        matchedSalesOutlets > 0 ? matchedSalesTotal / matchedSalesOutlets : null,
    };
  }, [filteredRows]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder(column === 'store' || column === 'person' || column === 'month' ? 'asc' : 'desc');
    }
  };

  // TV Smooth Auto-Scroll Feature for unattended TV screens
  useEffect(() => {
    if (!isTvAutoScroll) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    const interval = setInterval(() => {
      if (!el) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 5) {
        // Pause briefly at bottom then jump back to top
        setTimeout(() => {
          if (el) el.scrollTop = 0;
        }, 1200);
      } else {
        el.scrollTop += 1.5;
      }
    }, 40);

    return () => clearInterval(interval);
  }, [isTvAutoScroll]);

  return (
    <div className="table-dashboard">
      {/* Top Filter and Controls Bar */}
      <div className="table-top-bar">
        <div className="table-info">
          <div className="table-info-left">
            <h2 className="table-title">Outlets</h2>
            <span className="table-subtitle">
              {filteredRows.length} / {rows.length}
            </span>
          </div>
        </div>

        <div className="table-actions">
          {/* Search box */}
          <div className="table-search-box">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search..."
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

          {/* PIC Filter Dropdown */}
          <select
            className="table-pic-select"
            value={selectedPerson}
            onChange={(e) => setSelectedPerson(e.target.value)}
          >
            <option value="ALL">
              {isSeMode ? `All SEs (${uniquePersons.length})` : `All AMs (${uniquePersons.length})`}
            </option>
            {uniquePersons.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table Container fitting 100vh on TV */}
      <div className="table-scroll-wrapper" ref={scrollContainerRef}>
        <table className="master-data-table sales-data-table">
          <thead>
            <tr>
              <th onClick={() => handleSort('store')} className="sortable text-left table-sticky-col">
                STORE {sortBy === 'store' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => handleSort('person')} className="sortable text-left">
                {isSeMode ? 'SE' : 'AM'} {sortBy === 'person' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => handleSort('month')} className="sortable text-center">
                MONTH {sortBy === 'month' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => handleSort('target')} className="sortable text-right">
                TARGET {sortBy === 'target' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => handleSort('sales')} className="sortable text-right">
                SALES {sortBy === 'sales' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => handleSort('salesPercent')} className="sortable text-right">
                RATE % {sortBy === 'salesPercent' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => handleSort('avgTargetPerOutlet')} className="sortable text-right">
                AVG TARGET / OUTLET {sortBy === 'avgTargetPerOutlet' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => handleSort('avgSalesPerOutlet')} className="sortable text-right">
                AVG SALES / OUTLET {sortBy === 'avgSalesPerOutlet' ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan="8" className="table-empty-row">
                  No matching records.
                </td>
              </tr>
            ) : (
              filteredRows.map((r, i) => {
                const sVsTPct = r.salesPercent;
                let pctClass = 'text-dim';
                if (sVsTPct !== null && sVsTPct !== undefined) {
                  if (sVsTPct >= 100) pctClass = 'pct-exceeded';
                  else if (sVsTPct >= 70) pctClass = 'pct-on-track';
                  else if (sVsTPct >= 40) pctClass = 'pct-in-progress';
                  else pctClass = 'pct-lagging';
                }

                return (
                  <tr key={r.id || i}>
                    <td className="store-name-cell font-semibold table-sticky-col">
                      <div className="store-name-wrap">
                        <span className="store-name-text" title={r.store}>
                          {r.store}
                        </span>
                        {r.outletCount !== null && (
                          <span
                            className="outlet-count-badge"
                            title={`${r.outletCount} ${r.outletCount === 1 ? 'outlet' : 'outlets'}`}
                          >
                            {r.outletCount}
                            <span className="outlet-count-badge__unit">
                              {r.outletCount === 1 ? ' outlet' : ' outlets'}
                            </span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="pic-badge">{r.person}</span>
                    </td>
                    <td className="text-center font-mono text-muted">{r.month}</td>
                    <td className="text-right font-mono text-primary font-bold">
                      {formatCurrency(r.target)}
                    </td>
                    <td className="text-right font-mono font-bold text-success">
                      {formatCurrency(r.sales)}
                    </td>
                    <td className={`text-right font-mono font-bold ${pctClass}`}>
                      {formatPercent(r.salesPercent)}
                    </td>
                    <td className="text-right font-mono text-primary font-bold">
                      {formatCurrency(r.avgTargetPerOutlet)}
                    </td>
                    <td className="text-right font-mono font-bold text-success">
                      {formatCurrency(r.avgSalesPerOutlet)}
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
                  <div className="store-name-wrap">
                    <span className="store-name-text">TOTAL ({filteredRows.length})</span>
                    {filteredSummary.totalUniqueOutlets !== null && (
                      <span
                        className="outlet-count-badge outlet-count-badge--summary"
                        title={`${filteredSummary.totalUniqueOutlets} total outlets`}
                      >
                        {filteredSummary.totalUniqueOutlets}
                        <span className="outlet-count-badge__unit"> outlets</span>
                      </span>
                    )}
                  </div>
                </td>
                <td colSpan="2" />
                <td className="text-right font-mono font-bold text-primary">
                  {formatCurrency(filteredSummary.targetTotal)}
                </td>
                <td className="text-right font-mono font-bold text-success">
                  {formatCurrency(filteredSummary.salesTotal)}
                </td>
                <td className="text-right font-mono font-bold text-lemon">
                  {formatPercent(filteredSummary.overallPct)}
                </td>
                <td className="text-right font-mono font-bold text-primary">
                  {formatCurrency(filteredSummary.avgTargetPerOutlet)}
                </td>
                <td className="text-right font-mono font-bold text-success">
                  {formatCurrency(filteredSummary.avgSalesPerOutlet)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

export default TableDashboard;
