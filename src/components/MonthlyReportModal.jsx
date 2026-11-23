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
  collectionMonths = [],
  onlineTabs = [],
  isGenerating = false,
  onGenerate,
}) {
  const currentYear = new Date().getFullYear();

  // Build a unified list of months across Sales, Collection, and Online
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
          hasCollection: false,
          collectionGid: null,
          collectionLabel: null,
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

    collectionMonths.forEach((cm) => {
      const code = normalizeMonth(cm.label || cm.tab);
      const entry = ensure(code);
      if (entry) {
        entry.hasCollection = true;
        entry.collectionGid = cm.gid;
        entry.collectionLabel = cm.label;
      }
    });

    onlineTabs.forEach((tab) => {
      const code = normalizeMonth(tab);
      const entry = ensure(code);
      if (entry) {
        // Prefer current year's tab if multiple years exist for same month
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
          hasCollection: false,
          collectionGid: null,
          collectionLabel: null,
          hasOnline: false,
          onlineTab: null,
        },
      ];
    }

    return list;
  }, [availableMonths, collectionMonths, onlineTabs, currentYear]);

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
                Monthly PDF Report
              </h2>
              <p className="report-modal__subtitle">
                Compact executive summary for Director
              </p>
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
              Select Report Month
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
            <span className="report-modal__sources-label">Data matched for {selectedEntry?.shortLabel}:</span>
            <div className="report-modal__chips">
              <span className={`report-modal__chip ${selectedEntry?.hasSales ? 'ok' : 'missing'}`}>
                {selectedEntry?.hasSales ? '✓' : '•'} Sales
              </span>
              <span className={`report-modal__chip ${selectedEntry?.hasCollection ? 'ok' : 'missing'}`}>
                {selectedEntry?.hasCollection ? '✓' : '•'} Collection
              </span>
              <span className={`report-modal__chip ${selectedEntry?.hasOnline ? 'ok' : 'missing'}`}>
                {selectedEntry?.hasOnline ? '✓' : '•'} Online
              </span>
            </div>
          </div>

          <div className="report-modal__note">
            <span>✨</span>
            <span>
              Includes overall totals, KPI cards &amp; mini-tables for <strong>Linda, Kavita &amp; Shakti</strong> (Director excluded from KPI), plus standalone <strong>Online</strong> summary.
            </span>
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
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <span>⬇️</span>
                  <span>Download PDF</span>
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
