// src/components/ListingDashboard.jsx
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  LISTING_STATUS_META,
  fetchCustomerMatrix,
  fetchAllCustomerMatrices,
  exportCustomerGapPdf,
} from '../utils/fetchListing';
import { getMemberProfile, resolveAvatarStage } from '../config/memberProfiles';
import MemberAvatar from './MemberAvatar';
import './KpiDashboard.css';
import './ListingDashboard.css';

// Sort priority for expanded customer SKU table:
// Listed -> Approved -> Not Listed -> De-listed -> N/A -> Blank
const STATUS_SORT_RANK = {
  L: 0,
  A: 1,
  N: 2,
  D: 3,
  X: 4,
  '': 5,
};

function getSkuRowStatusRank(codes) {
  if (!Array.isArray(codes) || codes.length === 0) {
    return { bestRank: 5, bestCount: 0 };
  }
  let bestRank = 5;
  for (let i = 0; i < codes.length; i++) {
    const r = STATUS_SORT_RANK[codes[i]] ?? 5;
    if (r < bestRank) bestRank = r;
  }
  let bestCount = 0;
  for (let i = 0; i < codes.length; i++) {
    const r = STATUS_SORT_RANK[codes[i]] ?? 5;
    if (r === bestRank) bestCount++;
  }
  return { bestRank, bestCount };
}

function getKpiTone(pct) {
  if (pct == null || Number.isNaN(Number(pct))) return 'neutral';
  if (pct >= 75) return 'excellent';
  if (pct >= 50) return 'good';
  if (pct >= 25) return 'progress';
  return 'danger';
}

function getMood(pct, hasData = true) {
  if (!hasData || pct == null || Number.isNaN(Number(pct))) {
    return { label: 'No data', emoji: '💤', cls: 'neutral' };
  }
  const val = Math.round(Math.max(0, Number(pct) || 0));
  if (val >= 90) return { label: 'Superstar', emoji: '🌟', cls: 'excellent' };
  if (val >= 65) return { label: 'Great job', emoji: '✨', cls: 'good' };
  if (val >= 40) return { label: 'Keep going', emoji: '🌱', cls: 'progress' };
  return { label: 'Push harder', emoji: '🔥', cls: 'danger' };
}

function fmtPct(val) {
  if (val == null || Number.isNaN(Number(val))) return '—';
  return `${Number(val).toFixed(1)}%`;
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function clamp(val) {
  return Math.max(0, Math.min(100, Number(val) || 0));
}

function normStr(str) {
  return String(str || '')
    .replace(/[\u2018\u2019]/g, "'")
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

/**
 * Computes a customer's average KPI across its active outlets.
 * Covers all 3 situations:
 *  1. 1 customer, 1 outlet, 1 listing -> that outlet's KPI
 *  2. 1 customer, many outlets, many listings -> average of each outlet's KPI
 *  3. 1 customer, many outlets, 1 shared listing -> shared listing's KPI (= avg across all outlets)
 */
function computeCustomerOutletAvgKpi(customer) {
  if (!customer) return null;
  const outlets = Array.isArray(customer.outlets) ? customer.outlets : [];
  const active = outlets.filter((o) => {
    if (o.eligible != null) return o.eligible > 0;
    return o.kpiPercent != null && !Number.isNaN(Number(o.kpiPercent));
  });
  if (active.length > 0) {
    const sum = active.reduce((acc, o) => {
      if (o.eligible > 0 && o.listed != null) {
        return acc + (o.listed / o.eligible) * 100;
      }
      return acc + Number(o.kpiPercent || 0);
    }, 0);
    return round1(sum / active.length);
  }
  return customer.kpiPercent != null ? Number(customer.kpiPercent) : null;
}

function ListingDashboard({
  snapshot = null,
  notSetup = false,
  loading = false,
  error = null,
  teamMode = 'am',
  subTab = 'dashboard',
  onSubTabChange,
}) {
  const activeTab = ['dashboard', 'table', 'sku'].includes(subTab) ? subTab : 'dashboard';
  const isSeMode = teamMode === 'se';

  // Table tab state
  const [selectedRep, setSelectedRep] = useState('ALL');
  const [tableSearch, setTableSearch] = useState('');
  const [sortBy, setSortBy] = useState('avgKpi'); // 'rep' | 'customerName' | 'outletCount' | 'avgKpi'
  const [sortOrder, setSortOrder] = useState('desc');

  // Expanded Customer Matrix state inside Table tab
  const [expandedRowKey, setExpandedRowKey] = useState('');
  const [expandedCustomerKey, setExpandedCustomerKey] = useState('');
  const [customerMatrix, setCustomerMatrix] = useState(null);
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [matrixStatusFilter, setMatrixStatusFilter] = useState('ALL');
  const [matrixGroupFilter, setMatrixGroupFilter] = useState('ALL');
  const [matrixSearch, setMatrixSearch] = useState('');
  const [showSharedOutletsList, setShowSharedOutletsList] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // SKU tab state
  const [skuGroupFilter, setSkuGroupFilter] = useState('ALL');
  const [skuSearch, setSkuSearch] = useState('');
  const [skuSort, setSkuSort] = useState('low'); // 'low' | 'high' | 'gaps'
  const [expandedSkuCode, setExpandedSkuCode] = useState('');
  const [allMatrices, setAllMatrices] = useState(null);
  const [allMatricesLoading, setAllMatricesLoading] = useState(false);

  // Reset rep filter & expanded row when switching AM <-> SE
  useEffect(() => {
    setSelectedRep('ALL');
    setExpandedRowKey('');
    setExpandedCustomerKey('');
    setCustomerMatrix(null);
    setShowSharedOutletsList(false);
  }, [teamMode]);

  const skus = useMemo(() => snapshot?.skus || [], [snapshot]);
  const rawAmSummary = useMemo(() => snapshot?.am_summary || [], [snapshot]);
  const rawSeSummary = useMemo(() => snapshot?.se_summary || [], [snapshot]);
  const rawCustomers = useMemo(() => snapshot?.customers || [], [snapshot]);
  const skuSummary = useMemo(() => snapshot?.sku_summary || [], [snapshot]);

  // Enrich customers with outlet-average KPI and normalized outletCount
  const customers = useMemo(
    () =>
      rawCustomers.map((c) => {
        const avgKpi = computeCustomerOutletAvgKpi(c);
        const outletCount =
          Number(c.outletCount) > 0
            ? Number(c.outletCount)
            : Array.isArray(c.outlets)
              ? c.outlets.length
              : 0;
        const listingMode =
          c.listingMode ||
          (Array.isArray(c.outlets) && c.outlets.length > 1
            ? 'multi'
            : c.outletMode === 'chain' || outletCount > 1
              ? 'shared'
              : 'single');
        return {
          ...c,
          avgKpi,
          kpiPercent: avgKpi,
          outletCount,
          listingMode,
          sharedOutlets: Array.isArray(c.sharedOutlets) ? c.sharedOutlets : [],
        };
      }),
    [rawCustomers]
  );

  const customerByKey = useMemo(() => {
    const map = new Map();
    customers.forEach((c) => map.set(c.customerKey, c));
    return map;
  }, [customers]);

  const skuGroups = useMemo(() => {
    const set = new Set();
    skus.forEach((s) => {
      if (s.group) set.add(s.group);
    });
    return Array.from(set).sort();
  }, [skus]);

  // AM Leaderboard (outlet-average KPI across all outlets handled by each AM)
  const amLeaderboard = useMemo(() => {
    const hasNewCalc = rawAmSummary.some((a) => a.calcMode === 'outlet_avg');
    if (hasNewCalc) {
      return [...rawAmSummary].sort(
        (a, b) => (b.kpiPercent ?? -1) - (a.kpiPercent ?? -1)
      );
    }

    // Fallback calculation from customer outlets for older snapshots before Apps Script re-sync
    const byAm = new Map();
    rawAmSummary.forEach((a) => {
      byAm.set(a.name, {
        name: a.name,
        kpiSum: 0,
        activeOutlets: 0,
        customerSet: new Set(),
        listed: 0,
        approved: 0,
        delisted: 0,
        notListed: 0,
        eligible: 0,
      });
    });

    customers.forEach((c) => {
      if (!c.am) return;
      if (!byAm.has(c.am)) {
        byAm.set(c.am, {
          name: c.am,
          kpiSum: 0,
          activeOutlets: 0,
          customerSet: new Set(),
          listed: 0,
          approved: 0,
          delisted: 0,
          notListed: 0,
          eligible: 0,
        });
      }
      const bucket = byAm.get(c.am);
      const colList = Array.isArray(c.outlets) ? c.outlets : [];
      if (c.listingMode === 'shared' && colList.length === 1 && colList[0].eligible > 0) {
        const rawPct = (colList[0].listed / colList[0].eligible) * 100;
        const count = Math.max(1, c.outletCount || 1);
        bucket.kpiSum += rawPct * count;
        bucket.activeOutlets += count;
        bucket.customerSet.add(c.customerKey);
        bucket.listed += colList[0].listed || 0;
        bucket.approved += colList[0].approved || 0;
        bucket.delisted += colList[0].delisted || 0;
        bucket.notListed += colList[0].notListed || 0;
        bucket.eligible += colList[0].eligible || 0;
      } else {
        colList.forEach((o) => {
          if (o.eligible > 0) {
            bucket.kpiSum += (o.listed / o.eligible) * 100;
            bucket.activeOutlets += 1;
            bucket.customerSet.add(c.customerKey);
            bucket.listed += o.listed || 0;
            bucket.approved += o.approved || 0;
            bucket.delisted += o.delisted || 0;
            bucket.notListed += o.notListed || 0;
            bucket.eligible += o.eligible || 0;
          }
        });
      }
    });

    return Array.from(byAm.values())
      .map((b) => ({
        name: b.name,
        customerCount: b.customerSet.size,
        outletCount: b.activeOutlets,
        listed: b.listed,
        approved: b.approved,
        delisted: b.delisted,
        notListed: b.notListed,
        eligible: b.eligible,
        kpiPercent: b.activeOutlets > 0 ? round1(b.kpiSum / b.activeOutlets) : null,
      }))
      .sort((a, b) => (b.kpiPercent ?? -1) - (a.kpiPercent ?? -1));
  }, [rawAmSummary, customers]);

  // SE Leaderboard (outlet-average KPI across all outlets handled by each SE)
  const seLeaderboard = useMemo(() => {
    const hasNewCalc = rawSeSummary.some((s) => s.calcMode === 'outlet_avg');
    if (hasNewCalc) {
      return [...rawSeSummary].sort(
        (a, b) => (b.kpiPercent ?? -1) - (a.kpiPercent ?? -1)
      );
    }

    // Fallback calculation from SE outlets array for older snapshots
    return rawSeSummary
      .map((se) => {
        const activeOutlets = (se.outlets || []).filter((o) => o.eligible > 0);
        const kpiSum = activeOutlets.reduce(
          (acc, o) => acc + (o.listed / o.eligible) * 100,
          0
        );
        return {
          ...se,
          outletCount: activeOutlets.length,
          kpiPercent: activeOutlets.length > 0 ? round1(kpiSum / activeOutlets.length) : null,
        };
      })
      .sort((a, b) => (b.kpiPercent ?? -1) - (a.kpiPercent ?? -1));
  }, [rawSeSummary]);

  const activeLeaderboard = isSeMode ? seLeaderboard : amLeaderboard;

  // Build SE Table rows grouped by (SE, Customer)
  const seCustomerRows = useMemo(() => {
    const rows = [];
    seLeaderboard.forEach((se) => {
      const grouped = new Map();
      (se.outlets || []).forEach((o) => {
        const key = o.customerKey || normStr(o.customerName);
        if (!grouped.has(key)) {
          grouped.set(key, {
            rowKey: `${se.name}::${key}`,
            rep: se.name,
            customerKey: key,
            customerName: o.customerName || key,
            outlets: [],
            kpiSum: 0,
            activeCount: 0,
          });
        }
        const g = grouped.get(key);
        g.outlets.push(o);
        if (o.eligible > 0) {
          g.kpiSum += (o.listed / o.eligible) * 100;
          g.activeCount += 1;
        } else if (o.kpiPercent != null) {
          g.kpiSum += Number(o.kpiPercent);
          g.activeCount += 1;
        }
      });

      grouped.forEach((g) => {
        const custObj = customerByKey.get(g.customerKey);
        rows.push({
          rowKey: g.rowKey,
          rep: g.rep,
          customerKey: g.customerKey,
          customerName: custObj?.customerName || g.customerName,
          outletCount: g.outlets.length,
          avgKpi: g.activeCount > 0 ? round1(g.kpiSum / g.activeCount) : null,
          seOutlets: g.outlets,
          customerObj: custObj || null,
        });
      });
    });
    return rows;
  }, [seLeaderboard, customerByKey]);

  // Build AM Table rows (1 row per customer)
  const amCustomerRows = useMemo(
    () =>
      customers.map((c) => ({
        rowKey: c.customerKey,
        rep: c.am || '—',
        customerKey: c.customerKey,
        customerName: c.customerName,
        outletCount: c.outletCount,
        avgKpi: c.avgKpi,
        customerObj: c,
      })),
    [customers]
  );

  const allTableRows = isSeMode ? seCustomerRows : amCustomerRows;

  // Distinct reps for Table filter dropdown
  const repFilterOptions = useMemo(() => {
    const set = new Set();
    allTableRows.forEach((r) => {
      if (r.rep && r.rep !== '—') set.add(r.rep);
    });
    return Array.from(set).sort();
  }, [allTableRows]);

  // Filtered & sorted rows for Table tab
  const filteredTableRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const list = allTableRows.filter((row) => {
      if (selectedRep !== 'ALL' && row.rep !== selectedRep) return false;
      if (q) {
        const matchCust = (row.customerName || '').toLowerCase().includes(q);
        const matchRep = (row.rep || '').toLowerCase().includes(q);
        if (!matchCust && !matchRep) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const valA = a[sortBy];
      const valB = b[sortBy];
      if (valA == null && valB == null) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;
      if (typeof valA === 'string') {
        const cmp = valA.localeCompare(valB);
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });

    return list;
  }, [allTableRows, selectedRep, tableSearch, sortBy, sortOrder]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder(column === 'rep' || column === 'customerName' ? 'asc' : 'desc');
    }
  };

  const sortIndicator = (col) =>
    sortBy === col ? (sortOrder === 'asc' ? '▲' : '▼') : '↕';

  const expandedRowObj = useMemo(
    () => allTableRows.find((r) => r.rowKey === expandedRowKey) || null,
    [allTableRows, expandedRowKey]
  );

  // On-demand load customer matrix when a row is expanded in Table tab
  useEffect(() => {
    if (activeTab !== 'table' || !expandedCustomerKey) {
      setCustomerMatrix(null);
      return undefined;
    }
    let active = true;
    setMatrixLoading(true);
    fetchCustomerMatrix(expandedCustomerKey, snapshot?.synced_at || '')
      .then((row) => {
        if (active) setCustomerMatrix(row);
      })
      .catch((err) => console.warn('Failed to load customer matrix:', err))
      .finally(() => {
        if (active) setMatrixLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, expandedCustomerKey, snapshot?.synced_at]);

  // On-demand load all matrices when expanding a SKU row in SKU tab
  useEffect(() => {
    if (activeTab !== 'sku' || !expandedSkuCode || allMatrices) return undefined;
    let active = true;
    setAllMatricesLoading(true);
    fetchAllCustomerMatrices(snapshot?.synced_at || '')
      .then((list) => {
        if (active) setAllMatrices(list);
      })
      .catch((err) => console.warn('Failed to load all matrices:', err))
      .finally(() => {
        if (active) setAllMatricesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, expandedSkuCode, allMatrices, snapshot?.synced_at]);

  // Clear cached allMatrices when snapshot refreshes
  useEffect(() => {
    setAllMatrices(null);
  }, [snapshot?.synced_at]);

  // Toggle expanding a row in Table tab
  const handleToggleExpandRow = useCallback((row) => {
    setExpandedRowKey((prev) => {
      if (prev === row.rowKey) {
        setExpandedCustomerKey('');
        return '';
      }
      setExpandedCustomerKey(row.customerKey);
      setMatrixStatusFilter('ALL');
      setMatrixGroupFilter('ALL');
      setMatrixSearch('');
      setShowSharedOutletsList(false);
      return row.rowKey;
    });
  }, []);

  // Clicking a Dashboard AM/SE card jumps to Table filtered to that rep
  const handleDashboardCardClick = useCallback(
    (repName) => {
      setSelectedRep(repName);
      setTableSearch('');
      setExpandedRowKey('');
      setExpandedCustomerKey('');
      if (onSubTabChange) onSubTabChange('table');
    },
    [onSubTabChange]
  );

  // Clicking a customer opportunity chip on SKU tab jumps to Table & expands that customer
  const handleOpenCustomerFromSku = useCallback(
    (customerKey, customerName) => {
      setSelectedRep('ALL');
      setMatrixStatusFilter('ALL');
      setMatrixGroupFilter('ALL');
      setMatrixSearch('');
      setShowSharedOutletsList(false);
      if (isSeMode) {
        const matchRow = seCustomerRows.find((r) => r.customerKey === customerKey);
        if (matchRow) {
          setTableSearch('');
          setExpandedRowKey(matchRow.rowKey);
          setExpandedCustomerKey(matchRow.customerKey);
        } else {
          setTableSearch(customerName || '');
          setExpandedRowKey('');
          setExpandedCustomerKey('');
        }
      } else {
        setTableSearch('');
        setExpandedRowKey(customerKey);
        setExpandedCustomerKey(customerKey);
      }
      if (onSubTabChange) onSubTabChange('table');
    },
    [isSeMode, seCustomerRows, onSubTabChange]
  );

  // Determine which outlet columns to display inside the expanded customer matrix
  const expandedMatrixColumns = useMemo(() => {
    const rawOutlets = customerMatrix?.outlets || expandedRowObj?.customerObj?.outlets || [];
    if (!isSeMode || !expandedRowObj || rawOutlets.length <= 1) {
      return rawOutlets.map((o, idx) => ({ outlet: o, colIdx: idx }));
    }
    const seName = expandedRowObj.rep;
    const seOutletNameSet = new Set(
      (expandedRowObj.seOutlets || []).map((o) => normStr(o.outletName))
    );
    const matched = rawOutlets
      .map((o, idx) => ({ outlet: o, colIdx: idx }))
      .filter(
        ({ outlet }) =>
          normStr(outlet.se) === normStr(seName) || seOutletNameSet.has(normStr(outlet.name))
      );
    return matched.length > 0 ? matched : rawOutlets.map((o, idx) => ({ outlet: o, colIdx: idx }));
  }, [customerMatrix, expandedRowObj, isSeMode]);

  // Filtered & status-sorted SKU rows inside the expanded Customer Matrix:
  // Listed -> Approved -> Not Listed -> De-listed -> N/A
  const filteredMatrixRows = useMemo(() => {
    const mat = customerMatrix?.matrix || {};
    const q = matrixSearch.trim().toLowerCase();

    return skus
      .map((sku, origIdx) => {
        const allCodes = mat[String(sku.code || '').toUpperCase()] || [];
        const visibleCodes = expandedMatrixColumns.map(({ colIdx }) => allCodes[colIdx] || '');
        const { bestRank, bestCount } = getSkuRowStatusRank(visibleCodes);
        return { sku, codes: visibleCodes, bestRank, bestCount, origIdx };
      })
      .filter(({ sku, codes }) => {
        if (matrixGroupFilter !== 'ALL' && sku.group !== matrixGroupFilter) return false;
        if (
          q &&
          !sku.code.toLowerCase().includes(q) &&
          !sku.name.toLowerCase().includes(q) &&
          !(sku.group || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        if (matrixStatusFilter !== 'ALL') {
          return codes.includes(matrixStatusFilter);
        }
        return true;
      })
      .sort(
        (a, b) =>
          a.bestRank - b.bestRank ||
          b.bestCount - a.bestCount ||
          a.origIdx - b.origIdx
      );
  }, [skus, customerMatrix, expandedMatrixColumns, matrixGroupFilter, matrixSearch, matrixStatusFilter]);

  // Shared outlet names (for Situation 3 customers where many outlets share 1 listing)
  const expandedSharedOutlets = useMemo(() => {
    if (!expandedRowObj) return [];
    if (isSeMode) {
      return (expandedRowObj.seOutlets || []).map((o) => ({
        name: o.outletName,
        se: expandedRowObj.rep,
      }));
    }
    return expandedRowObj.customerObj?.sharedOutlets || [];
  }, [expandedRowObj, isSeMode]);

  const handleExportGapPdf = async () => {
    const cust = expandedRowObj?.customerObj;
    if (!cust || !customerMatrix || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const outletsForPdf = expandedMatrixColumns.map((c) => c.outlet);
      const filteredMat = {};
      if (expandedMatrixColumns.length !== (customerMatrix.outlets || []).length) {
        const rawMat = customerMatrix.matrix || {};
        Object.keys(rawMat).forEach((k) => {
          const arr = rawMat[k] || [];
          filteredMat[k] = expandedMatrixColumns.map(({ colIdx }) => arr[colIdx] || '');
        });
      }
      await exportCustomerGapPdf({
        customer: {
          ...cust,
          kpiPercent: expandedRowObj.avgKpi,
        },
        skus,
        matrix:
          expandedMatrixColumns.length !== (customerMatrix.outlets || []).length
            ? filteredMat
            : customerMatrix.matrix || {},
        outlets: outletsForPdf,
      });
    } catch (err) {
      console.error('Failed to export gap PDF:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Filtered & sorted SKU coverage list
  const filteredSkus = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    const list = skuSummary.filter((s) => {
      if (skuGroupFilter !== 'ALL' && s.group !== skuGroupFilter) return false;
      if (
        q &&
        !s.code.toLowerCase().includes(q) &&
        !s.name.toLowerCase().includes(q) &&
        !(s.group || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    const sorted = [...list];
    if (skuSort === 'high') {
      sorted.sort((a, b) => (b.customerKpiPercent ?? -1) - (a.customerKpiPercent ?? -1));
    } else if (skuSort === 'not_listed') {
      sorted.sort(
        (a, b) =>
          Math.max(0, (b.customersEligible || 0) - (b.customersListed || 0)) -
          Math.max(0, (a.customersEligible || 0) - (a.customersListed || 0))
      );
    } else {
      sorted.sort((a, b) => (a.customerKpiPercent ?? 999) - (b.customerKpiPercent ?? 999));
    }
    return sorted;
  }, [skuSummary, skuGroupFilter, skuSearch, skuSort]);

  // Missing customers/outlets for expanded SKU
  const expandedSkuOpportunities = useMemo(() => {
    if (!expandedSkuCode || !allMatrices) return [];
    const upper = expandedSkuCode.toUpperCase();
    const results = [];
    allMatrices.forEach((cm) => {
      const arr = cm.matrix?.[upper] || [];
      let gaps = 0;
      let appr = 0;
      let delist = 0;
      const gapOutlets = [];
      arr.forEach((code, idx) => {
        if (code === 'N') {
          gaps++;
          if (cm.outlets?.[idx]?.name) gapOutlets.push(cm.outlets[idx].name);
        } else if (code === 'A') {
          appr++;
        } else if (code === 'D') {
          delist++;
        }
      });
      if (gaps > 0 || appr > 0 || delist > 0) {
        results.push({
          customerKey: cm.customer_key,
          customerName: cm.customer_name,
          am: cm.am || '-',
          gaps,
          appr,
          delist,
          outletTotal: cm.outlets?.length || 1,
          gapOutlets,
        });
      }
    });
    results.sort((a, b) => b.gaps - a.gaps || a.customerName.localeCompare(b.customerName));
    return results;
  }, [expandedSkuCode, allMatrices]);

  if (loading && !snapshot) {
    return (
      <div className="listing-empty">
        <div className="loading-spinner" />
        <p>Syncing listing...</p>
      </div>
    );
  }

  if (notSetup || !snapshot) {
    return (
      <div className="listing-empty listing-empty--card">
        <div className="listing-empty__icon">📋</div>
        <h3>{error ? 'Sync Error' : 'Pending Sync'}</h3>
        <p className="listing-empty__meta">
          {error || 'Run supabase_listing_schema.sql & Apps Script Sync.'}
        </p>
      </div>
    );
  }

  // Render card matching KpiDashboard's exact .bubble-card design, fonts, sizes, and responsive scaling
  const renderKpiStyleCard = (rep, idx) => {
    const profile = getMemberProfile(rep.name);
    const hasData = rep.kpiPercent != null && (rep.outletCount || 0) > 0;
    const pct = hasData ? clamp(rep.kpiPercent) : 0;
    const mood = getMood(rep.kpiPercent, hasData);
    const rank = idx + 1;
    const rankBadge = !hasData
      ? '💫'
      : rank === 1
        ? '🥇'
        : rank === 2
          ? '🥈'
          : rank === 3
            ? '🥉'
            : '💫';
    const avatarStage = resolveAvatarStage({
      page: 'kpi',
      percent: hasData ? rep.kpiPercent : 0,
      hasData,
      selectedMonth: 'ALL',
    });
    const donutText = !hasData
      ? '—'
      : pct >= 100
        ? '100'
        : Number(rep.kpiPercent).toFixed(1);

    return (
      <article
        key={rep.name}
        role="button"
        tabIndex={0}
        className={`bubble-card listing-bubble-card${!hasData ? ' listing-bubble-card--empty' : ''}`}
        style={{
          '--accent': profile.accent,
          '--soft': profile.soft,
          '--border': profile.border,
          '--card-bg': profile.cardBg,
          '--shadow': profile.shadow,
          '--grad': profile.gradient,
        }}
        onClick={() => handleDashboardCardClick(rep.name)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleDashboardCardClick(rep.name);
          }
        }}
        title={`Click to view ${rep.name}'s customers in Table`}
      >
        {/* Floating decorative bubbles (same as KPI page) */}
        <span className="deco-bubble deco-bubble--a" />
        <span className="deco-bubble deco-bubble--b" />
        <span className="deco-bubble deco-bubble--c" />

        {/* Header */}
        <header className="bubble-head">
          <div className="bubble-id">
            <span className="bubble-avatar" aria-hidden="true">
              {profile.emoji || '✨'}
            </span>
            <div className="bubble-name-wrap">
              <h3 className="bubble-name" title={rep.name}>
                {rep.name}
              </h3>
              <span className="bubble-role">
                {isSeMode ? 'Sales Executive' : 'Account Manager'}
              </span>
            </div>
          </div>
          <span className="bubble-rank">{rankBadge}</span>
        </header>

        {/* Hero donut + Animated Member Avatar (same as KPI page) */}
        <div className="bubble-hero">
          <div className="bubble-hero-metrics">
            <div className="donut-wrap">
              <svg className="donut" viewBox="0 0 120 120">
                <circle className="donut-track" cx="60" cy="60" r="50" />
                <circle
                  className="donut-fill"
                  cx="60"
                  cy="60"
                  r="50"
                  style={{
                    strokeDasharray: `${(pct / 100) * 314} 314`,
                    stroke: profile.accent,
                  }}
                />
              </svg>
              <div className="donut-center">
                <span className="donut-value listing-donut-value">{donutText}</span>
                {hasData && <span className="donut-unit listing-donut-unit">%</span>}
              </div>
            </div>
            <div className="bubble-hero-side">
              <span className="bubble-hero-label">
                {isSeMode ? 'SE Listing' : 'Listing KPI'}
              </span>
              <span className={`bubble-mood mood--${mood.cls}`}>
                {mood.emoji} {mood.label}
              </span>
            </div>
          </div>

          <div className="bubble-hero-avatar">
            <MemberAvatar
              profile={profile}
              stage={avatarStage}
              size="kpi"
              label={`${rep.name} ${profile.animal || ''} ${mood.label} avatar`}
            />
          </div>
        </div>

        {/* Single Listing KPI pill (same style as SE/AR pill on KPI page) */}
        <div className="bubble-pills bubble-pills--single">
          <div className="pill pill--sales">
            <div className="pill-top">
              <span className="pill-icon">📋</span>
              <span className="pill-title">Avg Outlet KPI</span>
              <span className="pill-rate">{hasData ? fmtPct(rep.kpiPercent) : '—'}</span>
            </div>
            <div className="pill-bar">
              <div
                className="pill-bar-fill pill-bar-fill--blue"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="pill-nums">
              <span>🏪 {rep.outletCount || 0} outlets handled</span>
              <span>🏢 {rep.customerCount || 0} customers</span>
            </div>
          </div>
        </div>

        {/* Footer chips */}
        <footer className="bubble-foot listing-bubble-foot">
          <span className="chip">
            🏪 {rep.outletCount || 0} {rep.outletCount === 1 ? 'outlet' : 'outlets'}
          </span>
          <span className="chip">
            🏢 {rep.customerCount || 0} {rep.customerCount === 1 ? 'customer' : 'customers'}
          </span>
          <span className="chip listing-chip--cta">View Table →</span>
        </footer>
      </article>
    );
  };

  return (
    <div className="listing-dashboard">
      {/* ================================================================
          SUB-TAB 1: DASHBOARD (Matches KPI Page for AM & SE)
         ================================================================ */}
      {activeTab === 'dashboard' && (
        <div className="kpi-page kpi-page--scrollable">
          {!isSeMode ? (
            <section className="kpi-section" aria-label="Account Managers Listing KPI">
              <div className="kpi-section-header">
                <span className="kpi-section-title">Account Managers</span>
                <span className="kpi-section-badge">
                  {activeLeaderboard.length} • Listing Avg KPI by Outlets
                </span>
              </div>
              <div className="bubble-grid bubble-grid--three">
                {activeLeaderboard.slice(0, 3).map((rep, i) => renderKpiStyleCard(rep, i))}
              </div>
              {activeLeaderboard.length > 3 && (
                <div className="bubble-grid bubble-grid--two-centered">
                  {activeLeaderboard.slice(3).map((rep, i) => renderKpiStyleCard(rep, i + 3))}
                </div>
              )}
            </section>
          ) : (
            <section className="kpi-section" aria-label="Sales Executives Listing KPI">
              <div className="kpi-section-header">
                <span className="kpi-section-title">Sales Executives</span>
                <span className="kpi-section-badge">
                  {activeLeaderboard.length} • Listing Avg KPI by Outlets
                </span>
              </div>
              <div className="bubble-grid bubble-grid--three">
                {activeLeaderboard.slice(0, 6).map((rep, i) => renderKpiStyleCard(rep, i))}
              </div>
              {activeLeaderboard.length > 6 && (
                <div
                  className={`bubble-grid ${
                    activeLeaderboard.length === 7
                      ? 'bubble-grid--one-centered'
                      : activeLeaderboard.length === 8
                        ? 'bubble-grid--two-centered'
                        : 'bubble-grid--three'
                  }`}
                >
                  {activeLeaderboard.slice(6).map((rep, i) => renderKpiStyleCard(rep, i + 6))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* ================================================================
          SUB-TAB 2: TABLE (AM / SE Customer Table with Expandable SKU Matrix)
         ================================================================ */}
      {activeTab === 'table' && (
        <div className="listing-panel listing-panel--full">
          <div className="listing-panel__bar listing-panel__bar--wrap">
            <div className="listing-panel__title">
              <span>{isSeMode ? 'SE Customers' : 'Customers'}</span>
              <span className="listing-count-chip">
                {filteredTableRows.length} / {allTableRows.length}
              </span>
              {selectedRep !== 'ALL' && (
                <button
                  type="button"
                  className="listing-clear-chip"
                  onClick={() => setSelectedRep('ALL')}
                >
                  {selectedRep} ✕
                </button>
              )}
            </div>

            <div className="listing-controls-right">
              <input
                type="search"
                className="listing-search"
                placeholder={isSeMode ? 'Search customer / SE...' : 'Search customer / AM...'}
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
              />
              <select
                className="listing-select"
                aria-label={isSeMode ? 'Filter by SE' : 'Filter by AM'}
                value={selectedRep}
                onChange={(e) => setSelectedRep(e.target.value)}
              >
                <option value="ALL">
                  {isSeMode
                    ? `All SEs (${repFilterOptions.length})`
                    : `All AMs (${repFilterOptions.length})`}
                </option>
                {repFilterOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="listing-table-wrap">
            <table className="listing-table listing-table--main">
              <colgroup>
                <col className="listing-col-rep" />
                <col className="listing-col-customer" />
                <col className="listing-col-outlets" />
                <col className="listing-col-kpi" />
              </colgroup>
              <thead>
                <tr>
                  <th
                    className="listing-th-sortable"
                    onClick={() => handleSort('rep')}
                  >
                    {isSeMode ? 'SE' : 'AM'}{' '}
                    <span className="listing-sort-ico">{sortIndicator('rep')}</span>
                  </th>
                  <th
                    className="listing-th-sortable"
                    onClick={() => handleSort('customerName')}
                  >
                    Customer{' '}
                    <span className="listing-sort-ico">{sortIndicator('customerName')}</span>
                  </th>
                  <th
                    className="num listing-th-sortable"
                    onClick={() => handleSort('outletCount')}
                  >
                    Outlets{' '}
                    <span className="listing-sort-ico">{sortIndicator('outletCount')}</span>
                  </th>
                  <th
                    className="num listing-th-sortable"
                    onClick={() => handleSort('avgKpi')}
                  >
                    Average KPI{' '}
                    <span className="listing-sort-ico">{sortIndicator('avgKpi')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredTableRows.map((row) => {
                  const isExpanded = expandedRowKey === row.rowKey;
                  const tone = getKpiTone(row.avgKpi);
                  const custObj = row.customerObj;
                  const isCompactMatrix = expandedMatrixColumns.length <= 2;

                  return (
                    <React.Fragment key={row.rowKey}>
                      <tr
                        className={`listing-table__clickable${isExpanded ? ' expanded' : ''}`}
                        onClick={() => handleToggleExpandRow(row)}
                      >
                        <td>
                          <span className="listing-am-tag">{row.rep}</span>
                        </td>
                        <td className="listing-table__primary">
                          <span className="listing-row-caret" aria-hidden="true">
                            {isExpanded ? '▾' : '▸'}
                          </span>
                          <span>{row.customerName}</span>
                        </td>
                        <td className="num listing-outlets-cell">{row.outletCount}</td>
                        <td className="num">
                          <div className="listing-kpi-cell">
                            <span className={`listing-kpi-badge tone-${tone}`}>
                              {fmtPct(row.avgKpi)}
                            </span>
                            <div className="listing-mini-bar">
                              <div
                                className={`listing-mini-bar__fill tone-bg-${tone}`}
                                style={{ width: `${clamp(row.avgKpi)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="listing-expand-row listing-expand-row--matrix">
                          <td colSpan={4}>
                            <div className="listing-expanded-card">
                              {/* Customer Summary Controls Bar */}
                              <div className="listing-expanded-bar">
                                <div className="listing-controls-left">
                                  <select
                                    className="listing-select"
                                    aria-label="Filter Brand Group"
                                    value={matrixGroupFilter}
                                    onChange={(e) => setMatrixGroupFilter(e.target.value)}
                                  >
                                    <option value="ALL">All Groups</option>
                                    {skuGroups.map((g) => (
                                      <option key={g} value={g}>
                                        {g}
                                      </option>
                                    ))}
                                  </select>

                                  <div className="listing-status-pills">
                                    {[
                                      { id: 'ALL', label: 'All' },
                                      { id: 'L', label: 'Listed' },
                                      { id: 'A', label: 'Approved' },
                                      { id: 'N', label: 'Not Listed' },
                                      { id: 'D', label: 'De-listed' },
                                      { id: 'X', label: 'N/A' },
                                    ].map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        className={`listing-filter-pill${
                                          matrixStatusFilter === opt.id ? ' active' : ''
                                        }`}
                                        onClick={() => setMatrixStatusFilter(opt.id)}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="listing-controls-right">
                                  <input
                                    type="search"
                                    className="listing-search"
                                    placeholder="Search SKU..."
                                    value={matrixSearch}
                                    onChange={(e) => setMatrixSearch(e.target.value)}
                                  />
                                  <button
                                    type="button"
                                    className="listing-pdf-btn"
                                    onClick={handleExportGapPdf}
                                    disabled={isExportingPdf || !customerMatrix}
                                  >
                                    {isExportingPdf ? 'Exporting...' : 'Not Listed PDF'}
                                  </button>
                                </div>
                              </div>

                              {/* Compact Customer Summary Strip */}
                              <div className="listing-cust-meta">
                                <span>
                                  <b>{row.customerName}</b>
                                </span>
                                <span>
                                  {isSeMode ? 'SE' : 'AM'}: <b>{row.rep}</b>
                                </span>
                                <span>
                                  Avg KPI:{' '}
                                  <b className={`tone-${tone}`}>{fmtPct(row.avgKpi)}</b>
                                </span>
                                <span>
                                  Outlets: <b>{row.outletCount}</b>
                                  {custObj?.listingMode === 'shared' && row.outletCount > 1
                                    ? ' (Shared Listing)'
                                    : ''}
                                </span>
                                {custObj && (
                                  <>
                                    <span className="listing-meta-stat listing-meta-stat--listed">
                                      Listed: <b>{custObj.listed}</b>
                                    </span>
                                    {custObj.approved > 0 && (
                                      <span className="listing-meta-stat listing-meta-stat--approved">
                                        Approved: <b>{custObj.approved}</b>
                                      </span>
                                    )}
                                    {custObj.delisted > 0 && (
                                      <span className="listing-meta-stat listing-meta-stat--delisted">
                                        De-listed: <b>{custObj.delisted}</b>
                                      </span>
                                    )}
                                    <span className="listing-meta-stat listing-meta-stat--gap">
                                      Not Listed: <b>{custObj.notListed}</b>
                                    </span>
                                  </>
                                )}
                                <span>
                                  Showing: <b>{filteredMatrixRows.length}</b> SKUs
                                </span>

                                {expandedSharedOutlets.length > 0 &&
                                  expandedMatrixColumns.length === 1 && (
                                    <button
                                      type="button"
                                      className="listing-outlets-toggle"
                                      onClick={() =>
                                        setShowSharedOutletsList((prev) => !prev)
                                      }
                                    >
                                      {showSharedOutletsList
                                        ? `Hide ${expandedSharedOutlets.length} outlets ▲`
                                        : `View ${expandedSharedOutlets.length} outlets ▾`}
                                    </button>
                                  )}
                              </div>

                              {/* Optional Shared Outlets Drawer (for Situation 3 customers) */}
                              {showSharedOutletsList && expandedSharedOutlets.length > 0 && (
                                <div className="listing-shared-outlets">
                                  {expandedSharedOutlets.map((o, oIdx) => (
                                    <span
                                      key={`${o.name}-${oIdx}`}
                                      className="listing-shared-outlet-pill"
                                    >
                                      {o.name}
                                      {o.se ? <em> · {o.se}</em> : null}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {/* Inline Scrollable SKU x Outlet Matrix Table */}
                              <div className="listing-expanded-table-wrap">
                                {matrixLoading ? (
                                  <div className="listing-inline-loading">
                                    <div className="loading-spinner" />
                                  </div>
                                ) : (
                                  <table
                                    className={`listing-table listing-table--matrix${
                                      isCompactMatrix ? ' listing-table--matrix-compact' : ''
                                    }`}
                                  >
                                    <thead>
                                      <tr>
                                        <th className="sticky-col-1">Code</th>
                                        <th className="sticky-col-2">Product</th>
                                        <th className="matrix-group-col">Group</th>
                                        {expandedMatrixColumns.map(({ outlet }, idx) => (
                                          <th
                                            key={`${outlet.name}-${idx}`}
                                            className="matrix-outlet-th"
                                          >
                                            <div
                                              className="matrix-outlet-th__name"
                                              title={outlet.name}
                                            >
                                              {expandedMatrixColumns.length === 1 &&
                                              row.outletCount > 1
                                                ? `${row.customerName} (${row.outletCount} outlets)`
                                                : outlet.name}
                                            </div>
                                            <div className="matrix-outlet-th__meta">
                                              {outlet.se ? <span>{outlet.se}</span> : null}
                                              <span>{fmtPct(outlet.kpiPercent)}</span>
                                            </div>
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {filteredMatrixRows.map(({ sku, codes }) => (
                                        <tr key={sku.code}>
                                          <td className="sticky-col-1 mono">{sku.code}</td>
                                          <td
                                            className="sticky-col-2 listing-sku-name"
                                            title={sku.name}
                                          >
                                            {sku.name}
                                          </td>
                                          <td className="matrix-group-col">
                                            <span className="listing-group-tag">
                                              {sku.group || '-'}
                                            </span>
                                          </td>
                                          {expandedMatrixColumns.map((_, idx) => {
                                            const code = codes[idx] || '';
                                            const meta =
                                              LISTING_STATUS_META[code] ||
                                              LISTING_STATUS_META[''];
                                            return (
                                              <td key={idx} className="matrix-cell">
                                                <span
                                                  className={`listing-status-chip listing-status-chip--${meta.tone}`}
                                                >
                                                  {expandedMatrixColumns.length > 4
                                                    ? meta.short
                                                    : meta.label}
                                                </span>
                                              </td>
                                            );
                                          })}
                                        </tr>
                                      ))}
                                      {filteredMatrixRows.length === 0 && (
                                        <tr>
                                          <td
                                            colSpan={3 + expandedMatrixColumns.length}
                                            className="listing-table__empty"
                                          >
                                            No matching SKUs
                                          </td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {filteredTableRows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="listing-table__empty">
                      No matching customers
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================
          SUB-TAB 3: BY SKU (OPPORTUNITY FINDER)
         ================================================================ */}
      {activeTab === 'sku' && (
        <div className="listing-panel listing-panel--full">
          <div className="listing-panel__bar listing-panel__bar--wrap">
            <div className="listing-controls-left">
              <select
                className="listing-select"
                aria-label="Filter Brand Group"
                value={skuGroupFilter}
                onChange={(e) => setSkuGroupFilter(e.target.value)}
              >
                <option value="ALL">All Groups</option>
                {skuGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>

              <select
                className="listing-select"
                aria-label="Sort SKUs"
                value={skuSort}
                onChange={(e) => setSkuSort(e.target.value)}
              >
                <option value="low">Lowest Coverage</option>
                <option value="high">Highest Coverage</option>
                <option value="not_listed">Most Not Listed</option>
              </select>
            </div>

            <input
              type="search"
              className="listing-search"
              placeholder="Search SKU code / name..."
              value={skuSearch}
              onChange={(e) => setSkuSearch(e.target.value)}
            />
          </div>

          <div className="listing-table-wrap">
            <table className="listing-table listing-table--sku">
              <colgroup>
                <col className="listing-sku-col-code" />
                <col className="listing-sku-col-product" />
                <col className="listing-sku-col-group" />
                <col className="listing-sku-col-listed" />
                <col className="listing-sku-col-notlisted" />
                <col className="listing-sku-col-cov" />
              </colgroup>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Product</th>
                  <th>Group</th>
                  <th className="num">Listed</th>
                  <th className="num">Not Listed</th>
                  <th className="num">Coverage %</th>
                </tr>
              </thead>
              <tbody>
                {filteredSkus.map((s) => {
                  const isExpanded = expandedSkuCode === s.code;
                  const tone = getKpiTone(s.customerKpiPercent);
                  const notListedCustomers = Math.max(
                    0,
                    (s.customersEligible || 0) - (s.customersListed || 0)
                  );
                  return (
                    <React.Fragment key={s.code}>
                      <tr
                        className={`listing-table__clickable${isExpanded ? ' expanded' : ''}`}
                        onClick={() => setExpandedSkuCode(isExpanded ? '' : s.code)}
                      >
                        <td className="mono listing-code-cell">{s.code}</td>
                        <td className="listing-table__primary listing-product-cell">{s.name}</td>
                        <td>
                          <span className="listing-group-tag">{s.group || '-'}</span>
                        </td>
                        <td
                          className="num strong-listed"
                          title={`${s.customersListed} of ${s.customersEligible} eligible customers (${s.listed} outlet listings)`}
                        >
                          <b>{s.customersListed}</b>/{s.customersEligible}
                        </td>
                        <td className="num">{notListedCustomers}</td>
                        <td className="num">
                          <span className={`listing-kpi-badge tone-${tone}`}>
                            {fmtPct(s.customerKpiPercent)}
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="listing-expand-row">
                          <td colSpan={6}>
                            {allMatricesLoading ? (
                              <div className="listing-inline-loading listing-inline-loading--sm">
                                <div className="loading-spinner" />
                              </div>
                            ) : expandedSkuOpportunities.length === 0 ? (
                              <div className="listing-opp-empty">All eligible customers listed</div>
                            ) : (
                              <div className="listing-opp-grid">
                                {expandedSkuOpportunities.map((op) => (
                                  <button
                                    key={op.customerKey}
                                    type="button"
                                    className="listing-opp-chip"
                                    onClick={() =>
                                      handleOpenCustomerFromSku(op.customerKey, op.customerName)
                                    }
                                  >
                                    <span className="listing-opp-chip__name">{op.customerName}</span>
                                    <span className="listing-opp-chip__meta">
                                      {op.am} • {op.gaps > 0 ? `${op.gaps} Not Listed` : ''}
                                      {op.appr > 0 ? ` ${op.appr} Appr` : ''}
                                      {op.delist > 0 ? ` ${op.delist} Delist` : ''}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default ListingDashboard;
