// src/components/MonthlyReportModal.jsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  MONTH_ORDER,
  normalizeMonth,
  getCurrentMonthCode,
} from '../utils/fetchSheet';
import './MonthlyReportModal.css';

const FULL_MONTH_LABELS = {
  JAN: 'January',
  FEB: 'February',
  MAR: 'March',
  APR: 'April',
  MAY: 'May',
  JUN: 'June',
  JUL: 'July',
  AUG: 'August',
  SEP: 'September',
  OCT: 'October',
  NOV: 'November',
  DEC: 'December',
};

function MonthlyReportModal({
  isOpen,
  onClose,
  availableMonths = [],
  seAvailableMonths = [],
  collectionMonths = [],
  cnMonths = [],
  onlineTabs = [],
  isGenerating = false,
  onGenerate,
}) {
  const currentYear = new Date().getFullYear();

  // Build a unified list of months across AM Sales, SE Sales, Collection, CN, and Online
  const unifiedMonths = useMemo(() => {
    const map = {};

    const ensure = (code) => {
      if (!code || !MONTH_ORDER.includes(code)) return null;
      if (!map[code]) {
        map[code] = {
          code,
          label: `${FULL_MONTH_LABELS[code] || code} ${currentYear}`,
          shortLabel: FULL_MONTH_LABELS[code] || code,
          hasSales: false,
          salesMonth: null,
          hasSeSales: false,
          hasCollection: false,
          collectionGid: null,
          collectionLabel: null,
          hasCn: false,
          hasOnline: false,
          onlineTab: null,
        };
      }
      return map[code];
    };

    availableMonths.forEach((m) => {
      const code = normalizeMonth(m);
      const entry = ensure(code);
      if (entry) {
        entry.hasSales = true;
        entry.salesMonth = m;
      }
    });

    seAvailableMonths.forEach((m) => {
      const code = normalizeMonth(m);
      const entry = ensure(code);
      if (entry) {
        entry.hasSeSales = true;
      }
    });

    collectionMonths.forEach((cm) => {
      const code = normalizeMonth(cm.label || cm.tab);
      const entry = ensure(code);
      if (entry) {
        entry.hasCollection = true;
        entry.collectionGid = cm.gid;
        entry.collectionLabel = cm.label;
      }
    });

    cnMonths.forEach((m) => {
      const code = normalizeMonth(m);
      const entry = ensure(code);
      if (entry) {
        entry.hasCn = true;
      }
    });

    onlineTabs.forEach((tab) => {
      const code = normalizeMonth(tab);
      const entry = ensure(code);
      if (entry) {
        if (!entry.onlineTab || String(tab).includes(String(currentYear))) {
          entry.hasOnline = true;
          entry.onlineTab = tab;
          const yearMatch = String(tab).match(/\b(20\d{2})\b/);
          if (yearMatch) {
            entry.label = `${FULL_MONTH_LABELS[code] || code} ${yearMatch[1]}`;
          }
        }
      }
    });

    const list = Object.values(map).sort(
      (a, b) => MONTH_ORDER.indexOf(a.code) - MONTH_ORDER.indexOf(b.code)
    );

    if (list.length === 0) {
      const fallbackCode = getCurrentMonthCode();
      return [
        {
          code: fallbackCode,
          label: `${FULL_MONTH_LABELS[fallbackCode] || fallbackCode} ${currentYear}`,
          shortLabel: FULL_MONTH_LABELS[fallbackCode] || fallbackCode,
          hasSales: false,
          salesMonth: fallbackCode,
          hasSeSales: false,
          hasCollection: false,
          collectionGid: null,
          collectionLabel: null,
          hasCn: false,
          hasOnline: false,
          onlineTab: null,
        },
      ];
    }

    return list;
  }, [availableMonths, seAvailableMonths, collectionMonths, cnMonths, onlineTabs, currentYear]);

  const defaultCode = useMemo(() => {
    const cur = getCurrentMonthCode();
    if (unifiedMonths.some((m) => m.code === cur)) return cur;
    return unifiedMonths[unifiedMonths.length - 1]?.code || cur;
  }, [unifiedMonths]);

  const [selectedCode, setSelectedCode] = useState(defaultCode);

  // Reset to current/default month whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedCode(defaultCode);
    }
  }, [isOpen, defaultCode]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isGenerating) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isGenerating, onClose]);

  if (!isOpen) return null;

  const selectedEntry =
    unifiedMonths.find((m) => m.code === selectedCode) || unifiedMonths[0];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isGenerating && onGenerate && selectedEntry) {
      onGenerate(selectedEntry);
    }
  };

  return (
    <div
      className="report-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isGenerating) {
          onClose();
        }
      }}
    >
      <div className="report-modal">
        <div className="report-modal__header">
          <div className="report-modal__title-wrap">
            <span className="report-modal__icon" aria-hidden="true">📄</span>
            <div>
              <h2 id="report-modal-title" className="report-modal__title">
                Monthly Report
              </h2>
            </div>
          </div>
          <button
            type="button"
            className="report-modal__close"
            onClick={onClose}
            disabled={isGenerating}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="report-modal__body">
          <div className="report-modal__field">
            <label htmlFor="report-month-select" className="report-modal__label">
              Month
            </label>
            <select
              id="report-month-select"
              className="report-modal__select"
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value)}
              disabled={isGenerating}
            >
              {unifiedMonths.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="report-modal__sources">
            <span className="report-modal__sources-label">Data ({selectedEntry?.shortLabel})</span>
            <div className="report-modal__chips">
              <span className={`report-modal__chip ${selectedEntry?.hasSales ? 'ok' : 'missing'}`}>
                {selectedEntry?.hasSales ? '✓' : '•'} AM Sales
              </span>
              <span className={`report-modal__chip ${selectedEntry?.hasSeSales ? 'ok' : 'missing'}`}>
                {selectedEntry?.hasSeSales ? '✓' : '•'} SE Sales
              </span>
              <span className={`report-modal__chip ${selectedEntry?.hasCollection ? 'ok' : 'missing'}`}>
                {selectedEntry?.hasCollection ? '✓' : '•'} Collection
              </span>
              <span className={`report-modal__chip ${selectedEntry?.hasCn ? 'ok' : 'missing'}`}>
                {selectedEntry?.hasCn ? '✓' : '•'} CN
              </span>
            </div>
          </div>

          <div className="report-modal__sources">
            <span className="report-modal__sources-label">Reports Generated (3 PDFs)</span>
            <div className="report-modal__chips">
              <span className="report-modal__chip report-modal__chip--team">AM</span>
              <span className="report-modal__chip report-modal__chip--team">AR</span>
              <span className="report-modal__chip report-modal__chip--team">SE</span>
            </div>
          </div>

          <div className="report-modal__footer">
            <button
              type="button"
              className="report-modal__btn report-modal__btn--cancel"
              onClick={onClose}
              disabled={isGenerating}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="report-modal__btn report-modal__btn--primary"
              disabled={isGenerating}
            >
              {isGenerating ? (
                <>
                  <span className="report-modal__spinner" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <span>⬇️</span>
                  <span>Download 3 PDFs</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default MonthlyReportModal;
