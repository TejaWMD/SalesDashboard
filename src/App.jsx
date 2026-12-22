// src/App.jsx
import React, { Suspense, lazy, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  getSSOSession,
  clearSSOSession,
  isSSOAdmin,
  DEFAULT_MAIN_PORTAL_URL,
} from './utils/ssoAuth';
import {
  getUserRoleGroup,
  canAccessView,
  ACCOUNT_MANAGER_NAMES,
  AR_TEAM_NAMES,
  SE_TEAM_NAMES,
  normalizePersonName,
} from './utils/userAccess';
import Sidebar from './components/Sidebar';
import HomepageDashboard from './components/HomepageDashboard';
import KpiDashboard from './components/KpiDashboard';
import SalesDashboard from './components/SalesDashboard';
import TableDashboard from './components/TableDashboard';
import CollectionDashboard from './components/CollectionDashboard';
import CollectionTableDashboard from './components/CollectionTableDashboard';
import TvControls from './components/TvControls';
import wmdLogo from './assets/wmd-logo.jpg';

// Lazy-load secondary views so initial bundle stays lean and fast
const CnVsCollectionDashboard = lazy(() => import('./components/CnVsCollectionDashboard'));
const PaymentUpdateTable = lazy(() => import('./components/PaymentUpdateTable'));
const CreditNoteDashboard = lazy(() => import('./components/CreditNoteDashboard'));
const CreditNoteTableDashboard = lazy(() => import('./components/CreditNoteTableDashboard'));
const OnlineSalesDashboard = lazy(() => import('./components/OnlineSalesDashboard'));
const OrderTrackingDashboard = lazy(() => import('./components/OrderTrackingDashboard'));
const AdminActivityDashboard = lazy(() => import('./components/AdminActivityDashboard'));
const MonthlyReportModal = lazy(() => import('./components/MonthlyReportModal'));
import {
  fetchSalesData,
  fetchSeSalesData,
  fetchPaymentData,
  fetchAllCollectionMonths,
  fetchOnlineData,
  fetchOnlineTabs,
  COLLECTION_MONTHS,
  MONTH_ORDER,
  normalizeMonth,
  getCollectionMonthCode,
  findCollectionMonthByCode,
  createEmptyPaymentData,
  mergePaymentDataList,
  buildPaymentViewData,
  getCurrentMonthCode,
  getDefaultSalesMonth,
  getDefaultCollectionMonth,
  getDefaultOnlineTab,
} from './utils/fetchSheet';
import { fetchPaymentUpdateData } from './utils/fetchPaymentUpdate';
import {
  fetchOrderTrackingData,
  readCachedOrderTracking,
  writeCachedOrderTracking,
} from './utils/fetchOrderTracking';
import {
  fetchAllCreditNoteData,
  getDefaultCnMonth,
  CN_MONTHS,
} from './utils/fetchCreditNote';
import {
  recordUserActivity,
  sendUserHeartbeat,
  formatDashboardLocation,
  startCloudActivitySync,
  syncFromCloud,
} from './utils/activityTracker';
import './styles.css';

const AUTO_REFRESH_INTERVAL_MS = 60000; // 60 seconds auto-sync
const HEARTBEAT_INTERVAL_MS = 12000; // 12 seconds presence heartbeat
const VALID_VIEWS = ['homepage', 'kpi', 'sales', 'collection', 'credit-note', 'payment-update', 'online', 'order-tracking', 'admin'];
const VIEW_STATE_STORAGE_KEY = 'wmd_sales_dashboard_view_state';
const DASHBOARD_CACHE_KEY = 'wmd_sales_dashboard_core_cache_v2';
const DASHBOARD_CACHE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes stale-while-revalidate

function readDashboardCache() {
  if (typeof window === 'undefined') return null;
  try {
    window.sessionStorage.removeItem('wmd_sales_dashboard_core_cache_v1');
    const raw = window.sessionStorage.getItem(DASHBOARD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - (Number(parsed.savedAt) || 0) > DASHBOARD_CACHE_MAX_AGE_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeDashboardCache(patch) {
  if (typeof window === 'undefined' || !patch) return;
  try {
    const prev = readDashboardCache() || {};
    window.sessionStorage.setItem(
      DASHBOARD_CACHE_KEY,
      JSON.stringify({ ...prev, ...patch, savedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function readSavedViewState() {
  if (typeof window === 'undefined') return {};
  for (const storage of [window.sessionStorage, window.localStorage]) {
    try {
      const raw = storage.getItem(VIEW_STATE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage access or parse errors
    }
  }
  return {};
}

function writeSavedViewState(state) {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(state);
  for (const storage of [window.sessionStorage, window.localStorage]) {
    try {
      storage.setItem(VIEW_STATE_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota/privacy errors
    }
  }
}

function clearSavedViewState() {
  if (typeof window === 'undefined') return;
  for (const storage of [window.sessionStorage, window.localStorage]) {
    try {
      storage.removeItem(VIEW_STATE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

function App() {
  // SSO session hand-off from MainApp Portal
  const [ssoSession, setSsoSession] = useState(() => getSSOSession());
  const isAuthenticated = Boolean(ssoSession && ssoSession.email);
  const currentUserEmail = useMemo(
    () => (ssoSession?.email ? String(ssoSession.email).trim().toLowerCase() : null),
    [ssoSession]
  );
  const isAdmin = useMemo(() => isSSOAdmin(ssoSession), [ssoSession]);
  const roleGroup = useMemo(() => getUserRoleGroup(ssoSession), [ssoSession]);

  const initialSavedState = useMemo(() => readSavedViewState(), []);
  const initialDashboardCache = useMemo(() => readDashboardCache(), []);
  const initialOrdersCache = useMemo(() => readCachedOrderTracking(), []);

  // Active view: 'homepage' | 'kpi' | 'sales' | 'collection' | 'payment-update' | 'online' | 'admin'
  const [activeView, setActiveView] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const v = params.get('view');
      if (v && VALID_VIEWS.includes(v) && canAccessView(getUserRoleGroup(getSSOSession()), v)) {
        return v;
      }
    } catch (e) {}
    if (
      initialSavedState.activeView &&
      VALID_VIEWS.includes(initialSavedState.activeView) &&
      canAccessView(getUserRoleGroup(getSSOSession()), initialSavedState.activeView)
    ) {
      return initialSavedState.activeView;
    }
    return 'homepage';
  });

  // Header sub-tabs for Sales and Collection ('dashboard' | 'table' | 'payment-update')
  const [salesSubTab, setSalesSubTab] = useState(() =>
    ['dashboard', 'table'].includes(initialSavedState.salesSubTab)
      ? initialSavedState.salesSubTab
      : 'dashboard'
  );
  const [collectionSubTab, setCollectionSubTab] = useState(() =>
    ['dashboard', 'table', 'cn-vs-collection', 'payment-update'].includes(initialSavedState.collectionSubTab)
      ? initialSavedState.collectionSubTab
      : 'dashboard'
  );
  const [cnSubTab, setCnSubTab] = useState(() =>
    ['dashboard', 'table'].includes(initialSavedState.cnSubTab)
      ? initialSavedState.cnSubTab
      : 'dashboard'
  );
  // Admin-only team switchers for Homepage ('am' | 'ar' | 'se'), KPI ('am' | 'ar' | 'se'),
  // Sales ('am' | 'se'), and Collection ('am' | 'ar')
  const [homepageTeamTab, setHomepageTeamTab] = useState(() =>
    ['am', 'ar', 'se'].includes(initialSavedState.homepageTeamTab)
      ? initialSavedState.homepageTeamTab
      : 'am'
  );
  const [kpiTeamTab, setKpiTeamTab] = useState(() =>
    ['am', 'ar', 'se'].includes(initialSavedState.kpiTeamTab)
      ? initialSavedState.kpiTeamTab
      : 'am'
  );
  const [salesTeamTab, setSalesTeamTab] = useState(() =>
    ['am', 'se'].includes(initialSavedState.salesTeamTab)
      ? initialSavedState.salesTeamTab
      : 'am'
  );
  const [collectionTeamTab, setCollectionTeamTab] = useState(() =>
    ['am', 'ar'].includes(initialSavedState.collectionTeamTab)
      ? initialSavedState.collectionTeamTab
      : 'am'
  );

  // Collapsible Sidebar states (Desktop/TV collapse & Mobile drawer)
  // Default collapsed on tablet widths (769px–1180px) so main workspace has maximum breathing room
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth > 768 && window.innerWidth <= 1180
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Close mobile sidebar on Escape key and lock background scroll while drawer is open
  useEffect(() => {
    if (!isMobileSidebarOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileSidebarOpen]);

  // Sales data states (hydrated immediately from session cache when available)
  const [salesRows, setSalesRows] = useState(() => initialDashboardCache?.salesRows || []);
  const [seSalesRows, setSeSalesRows] = useState(() => initialDashboardCache?.seSalesRows || []);
  const [availableMonths, setAvailableMonths] = useState(
    () => initialDashboardCache?.availableMonths || [getCurrentMonthCode()]
  );
  const [seAvailableMonths, setSeAvailableMonths] = useState(
    () => initialDashboardCache?.seAvailableMonths || []
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    initialSavedState.hasManualMonth && initialSavedState.selectedMonth
      ? initialSavedState.selectedMonth
      : getCurrentMonthCode()
  );
  const hasManuallySelectedSalesMonthRef = useRef(Boolean(initialSavedState.hasManualMonth));

  // Payment data states
  const [paymentData, setPaymentData] = useState(
    () => initialDashboardCache?.paymentData || { rows: [], picList: [], summary: {} }
  );
  const [paymentDataByMonth, setPaymentDataByMonth] = useState(
    () => initialDashboardCache?.paymentDataByMonth || {}
  );
  const [paymentUpdateData, setPaymentUpdateData] = useState(
    () => initialDashboardCache?.paymentUpdateData || { rows: [], columns: [], sections: [] }
  );

  // Collection month tabs (default to current calendar month, fallback to latest)
  const [selectedCollectionGid, setSelectedCollectionGid] = useState(() => {
    const savedGid = initialSavedState.selectedCollectionGid;
    if (savedGid && COLLECTION_MONTHS.some((m) => String(m.gid) === String(savedGid))) {
      return savedGid;
    }
    const defaultCol = getDefaultCollectionMonth(COLLECTION_MONTHS);
    return defaultCol ? defaultCol.gid : '';
  });
  const selectedCollectionGidRef = useRef(selectedCollectionGid);

  // Online sales month tabs (one sheet tab per month, discovered automatically)
  const [onlineTabs, setOnlineTabs] = useState([]);
  const [selectedOnlineTab, setSelectedOnlineTab] = useState(
    () => initialSavedState.selectedOnlineTab || ''
  );
  const onlineTabsRef = useRef([]);
  const selectedOnlineTabRef = useRef(selectedOnlineTab);

  // Online sales data states
  const [onlineData, setOnlineData] = useState({
    shopeeTotal: 0,
    tiktokTotal: 0,
    totalSales: 0,
    shopeePercent: 0,
    tiktokPercent: 0,
    dailyRecords: [],
    activeDaysCount: 0,
    dailyAverage: 0,
    peakDay: null,
  });

  // Credit Note (CN) data states
  const [cnData, setCnData] = useState(
    () =>
      initialDashboardCache?.cnData || {
        rows: [],
        byMonth: {},
        availableMonths: CN_MONTHS.map((m) => m.code),
        storeMappingCount: 0,
      }
  );
  const [selectedCnMonth, setSelectedCnMonth] = useState(() =>
    initialSavedState.hasManualCnMonth && initialSavedState.selectedCnMonth
      ? initialSavedState.selectedCnMonth
      : getDefaultCnMonth(CN_MONTHS.map((m) => m.code))
  );
  const hasManuallySelectedCnMonthRef = useRef(Boolean(initialSavedState.hasManualCnMonth));
  const [selectedCnCompany, setSelectedCnCompany] = useState('ALL');
  const [selectedCnReason, setSelectedCnReason] = useState('ALL');
  const [cnDrillOutlet, setCnDrillOutlet] = useState('ALL');
  const [selectedCnCompareMonth, setSelectedCnCompareMonth] = useState(() =>
    initialSavedState.selectedCnCompareMonth || 'ALL'
  );

  const [isLoading, setIsLoading] = useState(
    () => !(initialDashboardCache?.salesRows?.length > 0)
  );
  const [lastUpdated, setLastUpdated] = useState('');
  const [error, setError] = useState(null);
  const isLoadingDataRef = useRef(false);

  // Order Tracking (SQL Accounting -> Sales Supabase, Admin only)
  const [orderTrackingData, setOrderTrackingData] = useState(
    () => initialOrdersCache || { orders: [], syncedAt: null }
  );
  const [isOrderTrackingLoading, setIsOrderTrackingLoading] = useState(false);
  const [orderTrackingLastUpdated, setOrderTrackingLastUpdated] = useState('');
  const [orderTrackingError, setOrderTrackingError] = useState(null);
  const isLoadingOrdersRef = useRef(false);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Monthly PDF Report Modal & Generation state (Admin only)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportToast, setReportToast] = useState(null);

  const currentLocationLabel = useMemo(
    () =>
      formatDashboardLocation(
        activeView,
        salesSubTab,
        collectionSubTab,
        selectedMonth,
        cnSubTab,
        selectedCnMonth
      ),
    [activeView, salesSubTab, collectionSubTab, selectedMonth, cnSubTab, selectedCnMonth]
  );

  // Start cross-device cloud activity sync on mount
  useEffect(() => {
    const stopSync = startCloudActivitySync();
    return () => {
      if (stopSync) stopSync();
    };
  }, []);

  // Keep live presence heartbeat updated for the currently logged-in user
  useEffect(() => {
    if (!currentUserEmail) return undefined;

    // Broadcast this device's active presence immediately on mount/view change
    sendUserHeartbeat(
      currentUserEmail,
      currentLocationLabel,
      `Viewing ${currentLocationLabel}`
    );

    // Pull latest cloud state in parallel
    syncFromCloud();

    const heartbeatTimer = setInterval(() => {
      sendUserHeartbeat(
        currentUserEmail,
        currentLocationLabel,
        `Viewing ${currentLocationLabel}`
      );
    }, HEARTBEAT_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        sendUserHeartbeat(
          currentUserEmail,
          currentLocationLabel,
          `Viewing ${currentLocationLabel}`
        );
        syncFromCloud();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(heartbeatTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [currentUserEmail, currentLocationLabel]);

  // Two-phase real-time fetch from Google Sheets:
  // Phase 1 (critical): AM Sales, SE Sales, Collection — immediately unblocks UI spinner.
  // Phase 2 (background): Credit Notes, Payment Update, Online Sales — never stall initial load.
  const loadData = useCallback(async (isSilent = false) => {
    if (isLoadingDataRef.current) return;
    isLoadingDataRef.current = true;
    if (!isSilent) setIsLoading(true);
    setError(null);

    try {
      // Phase 1: Core dashboard data (fast direct gviz fetches)
      const [salesRes, seSalesRes, allCollectionRes] = await Promise.all([
        fetchSalesData(),
        fetchSeSalesData().catch((err) => {
          console.warn('Failed to fetch SE sales sheet:', err);
          return { rows: [], availableMonths: [] };
        }),
        fetchAllCollectionMonths(COLLECTION_MONTHS),
      ]);

      const activeCollectionGid = String(selectedCollectionGidRef.current || '');
      let activePaymentRes = allCollectionRes?.byGid?.[activeCollectionGid];
      if (!activePaymentRes) {
        activePaymentRes = await fetchPaymentData(selectedCollectionGidRef.current);
      }

      const activeSeSet = new Set(SE_TEAM_NAMES);
      const activeSeRows = (seSalesRes?.rows || []).filter((r) =>
        activeSeSet.has(normalizePersonName(r.person))
      );
      const activeSeMonths = Array.from(
        new Set(activeSeRows.map((r) => normalizeMonth(r.month)).filter(Boolean))
      );

      setSalesRows(salesRes.rows);
      setSeSalesRows(activeSeRows);
      setAvailableMonths(salesRes.availableMonths);
      setSeAvailableMonths(activeSeMonths);
      setPaymentDataByMonth(allCollectionRes?.byMonth || {});
      setPaymentData(activePaymentRes);

      // Default Sales month to current calendar month (or latest available) until user manually picks one
      if (salesRes.availableMonths.length > 0 && !hasManuallySelectedSalesMonthRef.current) {
        const preferred = getDefaultSalesMonth(salesRes.availableMonths);
        setSelectedMonth(preferred);
      }

      writeDashboardCache({
        salesRows: salesRes.rows,
        seSalesRows: activeSeRows,
        availableMonths: salesRes.availableMonths,
        seAvailableMonths: activeSeMonths,
        paymentDataByMonth: allCollectionRes?.byMonth || {},
        paymentData: activePaymentRes,
      });

      const now = new Date();
      setLastUpdated(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );

      // Unblock UI immediately once core sales & collection data are ready!
      setIsLoading(false);

      // Phase 2: Secondary datasets run concurrently in the background
      await Promise.allSettled([
        fetchPaymentUpdateData()
          .then((paymentUpdateRes) => {
            if (paymentUpdateRes) {
              setPaymentUpdateData(paymentUpdateRes);
              writeDashboardCache({ paymentUpdateData: paymentUpdateRes });
            }
          })
          .catch((err) => {
            console.warn('Failed to fetch Payment Update sheet:', err);
          }),
        fetchAllCreditNoteData()
          .then((creditNoteRes) => {
            if (creditNoteRes) {
              setCnData(creditNoteRes);
              writeDashboardCache({ cnData: creditNoteRes });
              if (
                creditNoteRes.availableMonths.length > 0 &&
                !hasManuallySelectedCnMonthRef.current
              ) {
                setSelectedCnMonth(getDefaultCnMonth(creditNoteRes.availableMonths));
              }
            }
          })
          .catch((err) => {
            console.warn('Failed to fetch Credit Note spreadsheet:', err);
          }),
        (async () => {
          const tabs = await fetchOnlineTabs(onlineTabsRef.current);
          if (tabs.length === 0) return;
          let tab = selectedOnlineTabRef.current;
          if (!tabs.includes(tab)) {
            tab = getDefaultOnlineTab(tabs);
          }
          const data = await fetchOnlineData(tab);
          onlineTabsRef.current = tabs;
          selectedOnlineTabRef.current = tab;
          setOnlineTabs(tabs);
          setSelectedOnlineTab(tab);
          setOnlineData(data);
        })().catch((err) => {
          console.warn('Failed to fetch Online Sales sheet:', err);
        }),
      ]);
    } catch (err) {
      console.error('Failed to fetch data from Google Sheets:', err);
      setError('Unable to load data. Check your connection.');
    } finally {
      setIsLoading(false);
      isLoadingDataRef.current = false;
    }
  }, []);

  // Fetch Order Tracking data from Sales Supabase (Admin only)
  const loadOrderTracking = useCallback(async (isSilent = false) => {
    if (isLoadingOrdersRef.current) return;
    isLoadingOrdersRef.current = true;
    if (!isSilent) setIsOrderTrackingLoading(true);
    setOrderTrackingError(null);
    try {
      const res = await fetchOrderTrackingData();
      setOrderTrackingData(res);
      const now = new Date();
      setOrderTrackingLastUpdated(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } catch (err) {
      console.error('Failed to fetch Order Tracking data:', err);
      setOrderTrackingError(err?.message || 'Unable to load order tracking data.');
    } finally {
      setIsOrderTrackingLoading(false);
      isLoadingOrdersRef.current = false;
    }
  }, []);

  const handleOrderTrackingUpdated = useCallback((orderId, patch) => {
    setOrderTrackingData((prev) => {
      const next = {
        ...prev,
        orders: (prev.orders || []).map((o) => (o.id === orderId ? { ...o, ...patch } : o)),
      };
      writeCachedOrderTracking(next);
      return next;
    });
  }, []);

  // Load Order Tracking when Admin opens it & keep refreshed every 60s (pauses when tab hidden)
  useEffect(() => {
    if (!isAuthenticated || !isAdmin || activeView !== 'order-tracking') return undefined;
    // Show cached orders immediately if available while refreshing silently
    const hasCached = (orderTrackingData.orders || []).length > 0;
    loadOrderTracking(hasCached);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadOrderTracking(true);
      }
    }, AUTO_REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isAuthenticated, isAdmin, activeView, loadOrderTracking]);

  // Initial load & automatic refresh every 60s (pauses when tab hidden)
  useEffect(() => {
    if (isAuthenticated) {
      const hasCached = Boolean(initialDashboardCache?.salesRows?.length > 0);
      loadData(hasCached);
      const refreshTimer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          loadData(true);
        }
      }, AUTO_REFRESH_INTERVAL_MS);
      return () => clearInterval(refreshTimer);
    }
    return undefined;
  }, [isAuthenticated, loadData, initialDashboardCache]);

  // Fullscreen event listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleToggleFullscreen = () => {
    const entering = !document.fullscreenElement;
    if (entering) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.warn('Fullscreen request failed:', err);
      });
    } else {
      document.exitFullscreen().catch((err) => {
        console.warn('Exit fullscreen failed:', err);
      });
    }
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'FULLSCREEN_TOGGLE',
        location: currentLocationLabel,
        details: entering ? 'Entered Fullscreen Mode' : 'Exited Fullscreen Mode',
      });
    }
  };

  const handleReturnToMainApp = () => {
    const target = ssoSession?.portal_url || DEFAULT_MAIN_PORTAL_URL;
    window.location.href = target;
  };

  const handleLockDashboard = () => {
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'LOGOUT',
        location: currentLocationLabel,
        details: 'Signed out of dashboard (returned to Main Portal)',
        status: 'offline',
      });
    }
    clearSSOSession();
    clearSavedViewState();
    setSsoSession(null);
    const target = ssoSession?.portal_url || DEFAULT_MAIN_PORTAL_URL;
    window.location.href = target;
  };

  // Persist active view, sub-tabs, and month selections across reloads & sync ?view= in URL
  useEffect(() => {
    if (!isAuthenticated) return;
    if (!canAccessView(roleGroup, activeView)) {
      setActiveView('homepage');
      return;
    }

    writeSavedViewState({
      activeView,
      salesSubTab,
      collectionSubTab,
      cnSubTab,
      homepageTeamTab,
      kpiTeamTab,
      salesTeamTab,
      collectionTeamTab,
      selectedMonth,
      hasManualMonth: hasManuallySelectedSalesMonthRef.current,
      selectedCnMonth,
      hasManualCnMonth: hasManuallySelectedCnMonthRef.current,
      selectedCnCompareMonth,
      selectedCollectionGid,
      selectedOnlineTab,
    });

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('view') !== activeView) {
        url.searchParams.set('view', activeView);
        window.history.replaceState({}, document.title, url.toString());
      }
    } catch {
      // Ignore history API errors in restricted environments
    }
  }, [
    isAuthenticated,
    isAdmin,
    roleGroup,
    activeView,
    salesSubTab,
    collectionSubTab,
    cnSubTab,
    homepageTeamTab,
    kpiTeamTab,
    salesTeamTab,
    collectionTeamTab,
    selectedMonth,
    selectedCnMonth,
    selectedCnCompareMonth,
    selectedCollectionGid,
    selectedOnlineTab,
  ]);

  // Record SSO login presence on entry
  useEffect(() => {
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'LOGIN',
        location: 'Homepage',
        details: `Connected via Main Portal SSO (${ssoSession?.role_label || ssoSession?.role || 'Staff'})`,
        status: 'online',
      });
    }
  }, [currentUserEmail]);

  const handleViewChange = (nextView) => {
    if (!canAccessView(roleGroup, nextView)) return;
    setActiveView(nextView);
    if (currentUserEmail) {
      const nextLoc = formatDashboardLocation(
        nextView,
        salesSubTab,
        collectionSubTab,
        selectedMonth,
        cnSubTab,
        selectedCnMonth
      );
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'NAVIGATION',
        location: nextLoc,
        details: `Opened ${nextLoc}`,
      });
    }
  };

  // Filter AM & SE sales rows according to selected month
  const filteredSalesRows = useMemo(() => {
    if (selectedMonth === 'ALL') return salesRows;
    const targetMonth = normalizeMonth(selectedMonth);
    return salesRows.filter((r) => normalizeMonth(r.month) === targetMonth);
  }, [salesRows, selectedMonth]);

  const filteredSeSalesRows = useMemo(() => {
    if (selectedMonth === 'ALL') return seSalesRows;
    const targetMonth = normalizeMonth(selectedMonth);
    return seSalesRows.filter((r) => normalizeMonth(r.month) === targetMonth);
  }, [seSalesRows, selectedMonth]);

  // Unified month list for Homepage, KPI, Sales, and Collection
  // (union of AM Sales months, SE Sales months, Collection months, and current calendar month)
  const unifiedAvailableMonths = useMemo(() => {
    const monthsSet = new Set();
    const currentCode = getCurrentMonthCode();
    if (currentCode) monthsSet.add(currentCode);
    availableMonths.forEach((m) => {
      const code = normalizeMonth(m);
      if (code) monthsSet.add(code);
    });
    seAvailableMonths.forEach((m) => {
      const code = normalizeMonth(m);
      if (code) monthsSet.add(code);
    });
    COLLECTION_MONTHS.forEach((cm) => {
      const code = getCollectionMonthCode(cm);
      if (code) monthsSet.add(code);
    });
    return Array.from(monthsSet).sort((a, b) => {
      const ia = MONTH_ORDER.indexOf(a);
      const ib = MONTH_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [availableMonths, seAvailableMonths]);

  // Collection data strictly matched to the selected month.
  // If no collection sheet exists for that month (e.g. DEC before it's added), returns 0s.
  const activeMonthPaymentData = useMemo(() => {
    if (selectedMonth === 'ALL') {
      return mergePaymentDataList(Object.values(paymentDataByMonth));
    }
    const targetMonth = normalizeMonth(selectedMonth);
    if (!targetMonth) return createEmptyPaymentData();
    return paymentDataByMonth[targetMonth] || createEmptyPaymentData();
  }, [selectedMonth, paymentDataByMonth]);

  // Effective team views:
  // - Admin: controlled by per-page team switcher tabs
  // - Non-admin: locked strictly to their own team group ('ar', 'am', or 'se')
  const effectiveHomepageTeamTab = isAdmin ? homepageTeamTab : roleGroup;
  const effectiveKpiTeamTab = isAdmin ? kpiTeamTab : roleGroup;
  const effectiveSalesTeamTab = isAdmin
    ? salesTeamTab
    : roleGroup === 'se'
      ? 'se'
      : 'am';
  const effectiveCollectionTeamTab = isAdmin
    ? collectionTeamTab
    : roleGroup === 'ar'
      ? 'ar'
      : 'am';

  const activeSalesRows =
    effectiveSalesTeamTab === 'se' ? filteredSeSalesRows : filteredSalesRows;

  const filteredCollectionData = useMemo(() => {
    const allowedNames =
      effectiveCollectionTeamTab === 'ar' ? AR_TEAM_NAMES : ACCOUNT_MANAGER_NAMES;
    return buildPaymentViewData(activeMonthPaymentData.rows || [], {
      groupBy: effectiveCollectionTeamTab,
      allowedNames,
    });
  }, [activeMonthPaymentData, effectiveCollectionTeamTab]);

  const handleHomepageTeamTabChange = (nextTeamTab) => {
    if (!isAdmin) return;
    setHomepageTeamTab(nextTeamTab);
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'SUBTAB_CHANGE',
        location: currentLocationLabel,
        details: `Switched Homepage team tab to ${nextTeamTab.toUpperCase()}`,
      });
    }
  };

  const handleKpiTeamTabChange = (nextTeamTab) => {
    if (!isAdmin) return;
    setKpiTeamTab(nextTeamTab);
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'SUBTAB_CHANGE',
        location: currentLocationLabel,
        details: `Switched KPI team tab to ${nextTeamTab.toUpperCase()}`,
      });
    }
  };

  const handleSalesTeamTabChange = (nextTeamTab) => {
    if (!isAdmin) return;
    setSalesTeamTab(nextTeamTab);
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'SUBTAB_CHANGE',
        location: currentLocationLabel,
        details: `Switched Sales team tab to ${nextTeamTab === 'se' ? 'SE' : 'AM'}`,
      });
    }
  };

  const handleCollectionTeamTabChange = (nextTeamTab) => {
    if (!isAdmin) return;
    setCollectionTeamTab(nextTeamTab);
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'SUBTAB_CHANGE',
        location: currentLocationLabel,
        details: `Switched Collection team tab to ${nextTeamTab === 'ar' ? 'AR Team' : 'Account Manager'}`,
      });
    }
  };

  const activeSubTab =
    activeView === 'sales'
      ? salesSubTab
      : activeView === 'credit-note'
        ? cnSubTab
        : collectionSubTab;
  const handleSubTabChange = (tab) => {
    if (activeView === 'sales') {
      setSalesSubTab(tab);
    } else if (activeView === 'collection') {
      setCollectionSubTab(tab);
    } else if (activeView === 'credit-note') {
      setCnSubTab(tab);
    }
    if (currentUserEmail) {
      const nextLoc = formatDashboardLocation(
        activeView,
        activeView === 'sales' ? tab : salesSubTab,
        activeView === 'collection' ? tab : collectionSubTab,
        selectedMonth,
        activeView === 'credit-note' ? tab : cnSubTab,
        selectedCnMonth
      );
      const subTabTitle =
        tab === 'table'
          ? 'Table View'
          : tab === 'cn-vs-collection'
            ? 'CN vs Collection View'
            : tab === 'payment-update'
              ? 'Payment Update View'
              : 'Dashboard View';
      const sectionLabel =
        activeView === 'sales'
          ? 'Sales Performance'
          : activeView === 'credit-note'
            ? 'Credit Note'
            : 'Collection Tracking';
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'SUBTAB_CHANGE',
        location: nextLoc,
        details: `Switched to ${subTabTitle} in ${sectionLabel}`,
      });
    }
  };

  // Overlapping months present in both Collection and Credit Note (e.g. OCT, NOV, DEC)
  const overlappingCnCollectionMonths = useMemo(() => {
    const colCodes = new Set(
      COLLECTION_MONTHS.map((m) => getCollectionMonthCode(m)).filter(Boolean)
    );
    Object.keys(paymentDataByMonth || {}).forEach((code) => {
      if (code) colCodes.add(normalizeMonth(code));
    });
    const cnCodes = Array.isArray(cnData.availableMonths) ? cnData.availableMonths : [];
    const overlap = cnCodes.filter((code) => colCodes.has(normalizeMonth(code)));
    return overlap.sort((a, b) => {
      const ia = MONTH_ORDER.indexOf(a);
      const ib = MONTH_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return a.localeCompare(b);
    });
  }, [paymentDataByMonth, cnData.availableMonths]);

  // Keep selectedCnCompareMonth valid if overlapping months change
  useEffect(() => {
    if (
      selectedCnCompareMonth !== 'ALL' &&
      overlappingCnCollectionMonths.length > 0 &&
      !overlappingCnCollectionMonths.includes(selectedCnCompareMonth)
    ) {
      setSelectedCnCompareMonth('ALL');
    }
  }, [overlappingCnCollectionMonths, selectedCnCompareMonth]);

  const handleCnCompareMonthChange = (newMonth) => {
    setSelectedCnCompareMonth(newMonth);
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'FILTER_CHANGE',
        location: currentLocationLabel,
        details: `Changed CN vs Collection Month filter to ${newMonth === 'ALL' ? 'All Overlapping Months' : newMonth}`,
      });
    }
  };

  // Credit Note rows filtered by selected CN month
  const activeCnRows = useMemo(() => {
    if (selectedCnMonth === 'ALL') return cnData.rows || [];
    return cnData.byMonth?.[selectedCnMonth] || [];
  }, [cnData, selectedCnMonth]);

  const handleCnMonthChange = (newMonth) => {
    hasManuallySelectedCnMonthRef.current = true;
    setSelectedCnMonth(newMonth);
    if (currentUserEmail) {
      const nextLoc = formatDashboardLocation(
        activeView,
        salesSubTab,
        collectionSubTab,
        selectedMonth,
        cnSubTab,
        newMonth
      );
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'FILTER_CHANGE',
        location: nextLoc,
        details: `Changed Credit Note Month filter to ${newMonth === 'ALL' ? 'All Months' : newMonth}`,
      });
    }
  };

  const handleCnDrillDownOutlet = (outletName) => {
    setCnDrillOutlet(outletName || 'ALL');
    setCnSubTab('table');
  };

  const handleOnlineTabChange = async (newTab) => {
    selectedOnlineTabRef.current = newTab;
    setSelectedOnlineTab(newTab);
    try {
      const data = await fetchOnlineData(newTab);
      // Ignore stale responses if the user switched again meanwhile
      if (selectedOnlineTabRef.current === newTab) setOnlineData(data);
    } catch (err) {
      console.error('Failed to fetch online sales tab:', err);
      setError('Failed to load online sales.');
    }
  };

  const handleCollectionMonthChange = async (newGid) => {
    selectedCollectionGidRef.current = newGid;
    setSelectedCollectionGid(newGid);
    setIsLoading(true);
    try {
      const data = await fetchPaymentData(newGid);
      if (selectedCollectionGidRef.current === newGid) {
        setPaymentData(data);
      }
      const matchedMonth = COLLECTION_MONTHS.find((m) => String(m.gid) === String(newGid));
      const monthCode = getCollectionMonthCode(matchedMonth);
      if (monthCode) {
        setPaymentDataByMonth((prev) => ({ ...prev, [monthCode]: data }));
      }
    } catch (err) {
      console.error('Failed to fetch collection tab for selected month:', err);
      setError('Failed to load collection data.');
    } finally {
      setIsLoading(false);
    }

    if (currentUserEmail) {
      const monthObj = COLLECTION_MONTHS.find((m) => String(m.gid) === String(newGid));
      const monthLabel = monthObj?.label || newGid;
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'FILTER_CHANGE',
        location: currentLocationLabel,
        details: `Changed Collection Month filter to ${monthLabel}`,
      });
    }
  };

  const handleMonthChange = (newMonth) => {
    hasManuallySelectedSalesMonthRef.current = true;
    setSelectedMonth(newMonth);

    const normalized = normalizeMonth(newMonth);
    const matchedCollection = findCollectionMonthByCode(normalized, COLLECTION_MONTHS);
    if (matchedCollection?.gid) {
      selectedCollectionGidRef.current = matchedCollection.gid;
      setSelectedCollectionGid(matchedCollection.gid);
      if (paymentDataByMonth[normalized]) {
        setPaymentData(paymentDataByMonth[normalized]);
      }
    }

    if (currentUserEmail) {
      const nextLoc = formatDashboardLocation(
        activeView,
        salesSubTab,
        collectionSubTab,
        newMonth
      );
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'FILTER_CHANGE',
        location: nextLoc,
        details: `Changed Month filter to ${newMonth === 'ALL' ? 'All Months' : newMonth}`,
      });
    }
  };

  const handleManualRefresh = () => {
    if (isAdmin && activeView === 'order-tracking') {
      loadOrderTracking(false);
      if (currentUserEmail) {
        recordUserActivity({
          email: currentUserEmail,
          actionType: 'DATA_REFRESH',
          location: currentLocationLabel,
          details: 'Triggered manual Order Tracking data sync',
        });
      }
      return;
    }
    loadData(false);
    if (currentUserEmail) {
      recordUserActivity({
        email: currentUserEmail,
        actionType: 'DATA_REFRESH',
        location: currentLocationLabel,
        details: 'Triggered manual Google Sheets data sync',
      });
    }
  };

  // Download Monthly PDF Reports for Admin (AM, AR, SE — 3 PDFs in one click)
  const handleDownloadReport = async (monthEntry) => {
    if (!isAdmin || !monthEntry) return;
    setIsGeneratingReport(true);
    try {
      const emptyPayment = createEmptyPaymentData();
      const activeSeSet = new Set(SE_TEAM_NAMES);

      // Fetch exact month data for AM Sales, SE Sales, Collection, and Credit Notes concurrently
      const [reportSalesRows, reportSeSalesRows, reportPaymentData, reportCnRows] = await Promise.all([
        salesRows.length > 0 ? Promise.resolve(salesRows) : fetchSalesData().then((r) => r.rows),
        seSalesRows.length > 0
          ? Promise.resolve(seSalesRows)
          : fetchSeSalesData()
              .then((r) => (r.rows || []).filter((row) => activeSeSet.has(normalizePersonName(row.person))))
              .catch(() => []),
        monthEntry.hasCollection && monthEntry.collectionGid
          ? paymentDataByMonth[monthEntry.code]?.rows?.length > 0
            ? Promise.resolve(paymentDataByMonth[monthEntry.code])
            : fetchPaymentData(monthEntry.collectionGid)
          : Promise.resolve(emptyPayment),
        cnData.byMonth?.[monthEntry.code]
          ? Promise.resolve(cnData.byMonth[monthEntry.code])
          : monthEntry.hasCn
            ? fetchAllCreditNoteData()
                .then((res) => res?.byMonth?.[monthEntry.code] || [])
                .catch(() => [])
            : Promise.resolve([]),
      ]);

      const { generateMonthlyReportBundle } = await import('./utils/generatePdfReport');
      const res = await generateMonthlyReportBundle({
        salesRows: reportSalesRows,
        seSalesRows: reportSeSalesRows,
        selectedMonth: monthEntry.code,
        monthLabel: monthEntry.label,
        paymentData: reportPaymentData,
        cnRows: reportCnRows,
        currentUserEmail,
      });

      setIsReportModalOpen(false);
      const teamList = res.files.map((f) => f.team).join(', ');
      setReportToast({
        type: 'success',
        message: `3 reports downloaded (${teamList})`,
      });

      if (currentUserEmail) {
        recordUserActivity({
          email: currentUserEmail,
          actionType: 'EXPORT_REPORT',
          location: currentLocationLabel,
          details: `Exported AM, AR & SE Monthly PDF Reports for ${monthEntry.label}`,
        });
      }
    } catch (err) {
      console.error('Failed to generate PDF reports:', err);
      const detail = err instanceof Error && err.message
        ? ` ${err.message}`
        : '';
      setReportToast({
        type: 'error',
        message: `Failed to generate PDFs.${detail}`,
      });
    } finally {
      setIsGeneratingReport(false);
      setTimeout(() => {
        setReportToast(null);
      }, 5000);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      const baseUrl = ssoSession?.portal_url || DEFAULT_MAIN_PORTAL_URL;
      const separator = baseUrl.includes('?') ? '&' : '?';
      window.location.replace(`${baseUrl}${separator}restricted=true`);
    }
  }, [isAuthenticated, ssoSession]);

  // If user is not authenticated via MainApp Portal, redirect to MainApp Restricted page
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className={`app-container ${isFullscreen ? 'app-container--fullscreen' : ''}`}>
      {/* Collapsible Responsive Sidebar across all pages */}
      <Sidebar
        activeView={activeView}
        onViewChange={handleViewChange}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isMobileOpen={isMobileSidebarOpen}
        onOpenMobile={() => setIsMobileSidebarOpen(true)}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        currentUserEmail={currentUserEmail}
        isAdmin={isAdmin}
        roleGroup={roleGroup}
        onOpenReportModal={() => setIsReportModalOpen(true)}
        isGeneratingReport={isGeneratingReport}
        onReturnToMainApp={handleReturnToMainApp}
        onLockDashboard={handleLockDashboard}
      />

      {/* Admin Monthly PDF Report Picker Modal */}
      {isAdmin && isReportModalOpen && (
        <Suspense fallback={null}>
          <MonthlyReportModal
            isOpen={isReportModalOpen}
            onClose={() => setIsReportModalOpen(false)}
            availableMonths={availableMonths}
            seAvailableMonths={seAvailableMonths}
            collectionMonths={COLLECTION_MONTHS}
            cnMonths={cnData.availableMonths}
            onlineTabs={onlineTabs}
            isGenerating={isGeneratingReport}
            onGenerate={handleDownloadReport}
          />
        </Suspense>
      )}

      {/* Right Main Workspace */}
      <div className="app-workspace">
        <div className="app-topbar">
          <header className="app-header">
            <div className="app-header__branding">
              <div className="app-header__logo-icon">
                {activeView === 'homepage' && '🏠'}
                {activeView === 'kpi' && '🎯'}
                {activeView === 'sales' && '💰'}
                {activeView === 'collection' && '💵'}
                {activeView === 'credit-note' && '🧾'}
                {activeView === 'payment-update' && '📝'}
                {activeView === 'online' && '🛒'}
                {activeView === 'order-tracking' && '📦'}
                {activeView === 'admin' && '🛡️'}
              </div>
              <div className="app-header__title-wrap">
                <h1 className="app-header__title">
                  {activeView === 'homepage' && 'Home'}
                  {activeView === 'kpi' && 'KPI'}
                  {activeView === 'sales' && 'Sales'}
                  {activeView === 'collection' && 'Collection'}
                  {activeView === 'credit-note' && 'Credit Note'}
                  {activeView === 'payment-update' && 'Updates'}
                  {activeView === 'online' && 'Online'}
                  {activeView === 'order-tracking' && 'Orders'}
                  {activeView === 'admin' && 'Activity'}
                </h1>
              </div>
            </div>

            <div className="app-header__mobile-actions">
              <div
                className="app-header__mobile-sync"
                title={
                  (activeView === 'order-tracking' ? isOrderTrackingLoading : isLoading)
                    ? activeView === 'order-tracking'
                      ? 'Syncing orders...'
                      : 'Syncing Google Sheets...'
                    : `Last synced: ${(activeView === 'order-tracking' ? orderTrackingLastUpdated || lastUpdated : lastUpdated) || 'Just now'}`
                }
              >
                <span
                  className={`tv-controls__live-dot ${
                    (activeView === 'order-tracking' ? isOrderTrackingLoading : isLoading)
                      ? 'pulsing'
                      : ''
                  }`}
                />
                <span className="app-header__mobile-sync-text">
                  {(activeView === 'order-tracking' ? isOrderTrackingLoading : isLoading)
                    ? 'Sync...'
                    : (activeView === 'order-tracking'
                        ? orderTrackingLastUpdated || lastUpdated
                        : lastUpdated) || 'Live'}
                </span>
              </div>

              <button
                type="button"
                className="app-header__mobile-refresh"
                onClick={handleManualRefresh}
                disabled={activeView === 'order-tracking' ? isOrderTrackingLoading : isLoading}
                title="Refresh data"
                aria-label="Refresh data"
              >
                <svg
                  className={`tv-btn__icon ${
                    (activeView === 'order-tracking' ? isOrderTrackingLoading : isLoading)
                      ? 'spin'
                      : ''
                  }`}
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

              <button
                type="button"
                className="app-header__mobile-logo"
                onClick={handleReturnToMainApp}
                title="Return to MainApp Portal"
                aria-label="Return to MainApp Portal"
              >
                <img src={wmdLogo} alt="WMD Company Logo" />
              </button>
            </div>
          </header>

          <TvControls
            selectedMonth={selectedMonth}
            onMonthChange={handleMonthChange}
            availableMonths={unifiedAvailableMonths}
            onlineTabs={onlineTabs}
            selectedOnlineTab={selectedOnlineTab}
            onOnlineTabChange={handleOnlineTabChange}
            cnMonths={cnData.availableMonths}
            selectedCnMonth={selectedCnMonth}
            onCnMonthChange={handleCnMonthChange}
            cnCompareMonths={overlappingCnCollectionMonths}
            selectedCnCompareMonth={selectedCnCompareMonth}
            onCnCompareMonthChange={handleCnCompareMonthChange}
            collectionMonths={COLLECTION_MONTHS}
            selectedCollectionGid={selectedCollectionGid}
            onCollectionMonthChange={handleCollectionMonthChange}
            activeView={activeView}
            activeSubTab={activeSubTab}
            onSubTabChange={handleSubTabChange}
            isAdmin={isAdmin}
            homepageTeamTab={effectiveHomepageTeamTab}
            onHomepageTeamTabChange={handleHomepageTeamTabChange}
            kpiTeamTab={effectiveKpiTeamTab}
            onKpiTeamTabChange={handleKpiTeamTabChange}
            salesTeamTab={effectiveSalesTeamTab}
            onSalesTeamTabChange={handleSalesTeamTabChange}
            collectionTeamTab={effectiveCollectionTeamTab}
            onCollectionTeamTabChange={handleCollectionTeamTabChange}
            lastUpdated={
              activeView === 'order-tracking'
                ? orderTrackingLastUpdated || lastUpdated
                : lastUpdated
            }
            onManualRefresh={handleManualRefresh}
            isLoading={activeView === 'order-tracking' ? isOrderTrackingLoading : isLoading}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onLockDashboard={handleLockDashboard}
            onReturnToMainApp={handleReturnToMainApp}
          />
        </div>

        {/* Executive Report Download Toast Feedback */}
        {reportToast && (
          <div className={`report-toast-banner report-toast-banner--${reportToast.type}`}>
            <div className="report-toast-content">
              <span>{reportToast.type === 'success' ? '📄' : '⚠️'}</span>
              <span>{reportToast.message}</span>
            </div>
            <button
              type="button"
              className="report-toast-close"
              onClick={() => setReportToast(null)}
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}

        {/* Error alert if any */}
        {error && (
          <div className="error-banner">
            <span>⚠️ {error}</span>
            <button type="button" onClick={() => loadData(false)}>
              Retry
            </button>
          </div>
        )}

        {/* Main Content Area (Fitted 100vh on TV without page scroll) */}
        <main className="app-main">
          <Suspense
            fallback={
              <div className="loading-state">
                <div className="loading-spinner" />
                <p>Loading view...</p>
              </div>
            }
          >
            {activeView === 'homepage' ? (
              <HomepageDashboard
                salesRows={filteredSalesRows}
                seSalesRows={filteredSeSalesRows}
                paymentData={activeMonthPaymentData}
                selectedMonth={selectedMonth}
                activeTeamTab={effectiveHomepageTeamTab}
                roleGroup={roleGroup}
                isLoading={isLoading}
              />
            ) : activeView === 'order-tracking' && isAdmin ? (
              <OrderTrackingDashboard
                orders={orderTrackingData.orders}
                loading={isOrderTrackingLoading}
                error={orderTrackingError}
                onOrderUpdated={handleOrderTrackingUpdated}
                currentUserEmail={currentUserEmail}
              />
            ) : activeView === 'admin' && isAdmin ? (
              <AdminActivityDashboard currentUserEmail={currentUserEmail} />
            ) : isLoading && salesRows.length === 0 && seSalesRows.length === 0 ? (
              <div className="loading-state">
                <div className="loading-spinner" />
                <p>Syncing data...</p>
              </div>
            ) : (
              <>
                {activeView === 'kpi' && (
                  <KpiDashboard
                    salesRows={filteredSalesRows}
                    seSalesRows={filteredSeSalesRows}
                    paymentData={activeMonthPaymentData}
                    selectedMonth={selectedMonth}
                    activeTeamTab={effectiveKpiTeamTab}
                    roleGroup={roleGroup}
                  />
                )}
                {activeView === 'sales' && canAccessView(roleGroup, 'sales') &&
                  (salesSubTab === 'dashboard' ? (
                    <SalesDashboard
                      rows={activeSalesRows}
                      teamMode={effectiveSalesTeamTab}
                    />
                  ) : (
                    <TableDashboard
                      rows={activeSalesRows}
                      teamMode={effectiveSalesTeamTab}
                    />
                  ))}
                {activeView === 'collection' &&
                  (collectionSubTab === 'dashboard' ? (
                    <CollectionDashboard
                      data={filteredCollectionData}
                      teamMode={effectiveCollectionTeamTab}
                    />
                  ) : collectionSubTab === 'table' ? (
                    <CollectionTableDashboard
                      rows={filteredCollectionData.rows}
                      teamMode={effectiveCollectionTeamTab}
                    />
                  ) : collectionSubTab === 'cn-vs-collection' ? (
                    <CnVsCollectionDashboard
                      paymentDataByMonth={paymentDataByMonth}
                      cnByMonth={cnData.byMonth}
                      overlappingMonths={overlappingCnCollectionMonths}
                      selectedMonth={selectedCnCompareMonth}
                    />
                  ) : (
                    <PaymentUpdateTable data={paymentUpdateData} isLoading={isLoading} />
                  ))}
                {activeView === 'credit-note' && canAccessView(roleGroup, 'credit-note') &&
                  (cnSubTab === 'dashboard' ? (
                    <CreditNoteDashboard
                      rows={activeCnRows}
                      allRows={cnData.rows}
                      selectedMonth={selectedCnMonth}
                      selectedCompany={selectedCnCompany}
                      onCompanyChange={setSelectedCnCompany}
                      selectedReason={selectedCnReason}
                      onReasonChange={setSelectedCnReason}
                      onDrillDownOutlet={handleCnDrillDownOutlet}
                    />
                  ) : (
                    <CreditNoteTableDashboard
                      rows={activeCnRows}
                      selectedCompany={selectedCnCompany}
                      onCompanyChange={setSelectedCnCompany}
                      selectedReason={selectedCnReason}
                      onReasonChange={setSelectedCnReason}
                      initialOutletFilter={cnDrillOutlet}
                      onClearInitialOutlet={() => setCnDrillOutlet('ALL')}
                    />
                  ))}
                {activeView === 'payment-update' && (
                  <PaymentUpdateTable data={paymentUpdateData} isLoading={isLoading} />
                )}
                {activeView === 'online' && isAdmin && (
                  <OnlineSalesDashboard data={onlineData} monthLabel={selectedOnlineTab} />
                )}
              </>
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default App;
