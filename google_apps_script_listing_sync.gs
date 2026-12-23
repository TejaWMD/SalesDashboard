/**
 * =============================================================================
 * WMD Sales Dashboard — Listing Google Sheet -> Supabase Sync Script
 * =============================================================================
 * Paste this into your "LISTING FOR OUTLETS" Google Sheet:
 *   Extensions -> Apps Script -> Replace Code.gs -> Save -> Reload Sheet
 *
 * One-time setup from the new "Listing Sync" menu in Google Sheets:
 *   1. Click "Listing Sync -> Set Supabase Service Role Key" (paste service_role key)
 *   2. Click "Listing Sync -> Sync to Dashboard Now"
 *   3. Click "Listing Sync -> Enable Auto-Sync (Every 5 Min)"
 * =============================================================================
 */

var SUPABASE_URL = 'https://mjichzlfjhmmjuxwizaj.supabase.co';
var SERVICE_KEY_PROP = 'SUPABASE_SERVICE_ROLE_KEY';

var ACCOUNT_MANAGERS = ['SHAKTI', 'KAVITA', 'LINDA', 'MUUGAA', 'JAY'];
var SALES_EXECUTIVES = ['MALIK', 'WAN', 'WINNIE', 'LYNA', 'ERIE', 'KHAIRUL', 'HAMKA'];

var CUSTOMER_ALIASES = {
  'HERO': 'HERO MARKET',
  'LS MART': 'LSMART',
  'VG': 'VILLAGE GROCER',
  'BORONGDIN': 'BORONG DIN',
  'C MART': 'CMART',
  'CB WHOLESALES': 'CB',
  'CS BROTHERS': 'CS BROTHER',
  'GT PENANG': 'GT PENANG WINNIE',
  '7-ELEVEN': '7 ELEVEN',
  'TMG - UPCOMING': 'TMG',
  'FAMILY STORE MELAKA': 'FAMILY STORE',
  'FAMILY STORE N9': 'FAMILY STORE',
};

var VALID_STATUS_MAP = {
  'LISTED': 'L',
  'APPROVED': 'A',
  'DE-LISTED': 'D',
  'DELISTED': 'D',
  'NOT LISTED': 'N',
  'NOT APPLICABLE': 'X',
  'N/A': 'X',
};

var CODE_TO_LABEL = {
  'L': 'LISTED',
  'A': 'APPROVED',
  'D': 'DE-LISTED',
  'N': 'NOT LISTED',
  'X': 'NOT APPLICABLE',
  '': '',
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Listing Sync')
    .addItem('Sync to Dashboard Now', 'syncListingToSupabase')
    .addSeparator()
    .addItem('Set Supabase Service Role Key', 'promptServiceRoleKey')
    .addItem('Enable Auto-Sync (Every 5 Min)', 'enableAutoSyncTrigger')
    .addItem('Disable Auto-Sync', 'disableAutoSyncTrigger')
    .addToUi();
}

function promptServiceRoleKey() {
  var ui = SpreadsheetApp.getUi();
  var resp = ui.prompt(
    'Supabase Service Role Key',
    'Paste your Sales Supabase service_role key (stored privately in Script Properties):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  var key = String(resp.getResponseText() || '').trim();
  if (!key) {
    ui.alert('Key cannot be empty.');
    return;
  }
  PropertiesService.getScriptProperties().setProperty(SERVICE_KEY_PROP, key);
  ui.alert('Saved! Now click "Listing Sync -> Sync to Dashboard Now".');
}

function enableAutoSyncTrigger() {
  disableAutoSyncTrigger(true);
  ScriptApp.newTrigger('syncListingToSupabase')
    .timeBased()
    .everyMinutes(5)
    .create();
  SpreadsheetApp.getUi().alert('Auto-sync enabled! Changes sync to the dashboard every 5 minutes.');
}

function disableAutoSyncTrigger(silent) {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'syncListingToSupabase') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  if (!silent) {
    SpreadsheetApp.getUi().alert('Auto-sync disabled.');
  }
}

function normKey_(str) {
  return String(str || '')
    .replace(/[\u2018\u2019]/g, "'")
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function normCompact_(str) {
  return normKey_(str).replace(/[^A-Z0-9]/g, '');
}

function canonicalCustomer_(name) {
  var k = normKey_(name);
  return CUSTOMER_ALIASES[k] || k;
}

function isOneCharDiff_(a, b) {
  if (!a || !b || Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
  var i = 0, j = 0, diffs = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++; j++;
    } else {
      diffs++;
      if (diffs > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
  }
  return diffs + (a.length - i) + (b.length - j) <= 1;
}

function matchOutletSe_(headerText, meta) {
  if (!meta || !meta.outlets || meta.outlets.length === 0) return '';
  var hNorm = normKey_(headerText);
  var hComp = normCompact_(headerText);
  if (!hNorm) return '';

  // 1. Exact normalized match
  for (var i = 0; i < meta.outlets.length; i++) {
    if (meta.outlets[i].outletNorm && meta.outlets[i].outletNorm === hNorm) {
      return meta.outlets[i].se;
    }
  }
  // 2. Compact alphanumeric match
  for (var j = 0; j < meta.outlets.length; j++) {
    if (meta.outlets[j].outletCompact && meta.outlets[j].outletCompact === hComp) {
      return meta.outlets[j].se;
    }
  }
  // 3. Suffix / prefix containment (e.g. "CLC BANTING" vs "BANTING")
  for (var k = 0; k < meta.outlets.length; k++) {
    var oNorm = meta.outlets[k].outletNorm;
    var oComp = meta.outlets[k].outletCompact;
    if (oNorm && oNorm.length >= 3) {
      if (hNorm.endsWith(' ' + oNorm) || oNorm.endsWith(' ' + hNorm)) {
        return meta.outlets[k].se;
      }
      if (oComp && oComp.length >= 4 && (hComp.indexOf(oComp) !== -1 || oComp.indexOf(hComp) !== -1)) {
        return meta.outlets[k].se;
      }
    }
  }
  // 4. 1-character typo tolerance (e.g. "WAKAF TEMBUSU" vs "WAKAF TEMBESU")
  for (var m = 0; m < meta.outlets.length; m++) {
    if (isOneCharDiff_(hComp, meta.outlets[m].outletCompact)) {
      return meta.outlets[m].se;
    }
  }
  return '';
}

function isChainHeader_(headerText, totalCols) {
  if (totalCols > 1) return false;
  var h = normKey_(headerText);
  return !h || h.indexOf('ALL OUTLET') !== -1 || h.indexOf('NO OUTLET NAME') !== -1;
}

function shouldSkipSheet_(sheet) {
  if (sheet.isSheetHidden()) return true;
  var name = sheet.getName();
  var u = normKey_(name);
  if (u.indexOf('ACTIVE INACTIVE') === 0) return true;
  if (u.indexOf('COPY OF ') === 0) return true;
  if (u === 'OUTLETS (AM & SE)' || u === 'EXAMPLE' || u === 'TEMPLATE') return true;
  return false;
}

function supabaseRequest_(method, path, serviceKey, body, extraHeaders) {
  var headers = {
    'apikey': serviceKey,
    'Authorization': 'Bearer ' + serviceKey,
    'Content-Type': 'application/json',
  };
  if (extraHeaders) {
    for (var k in extraHeaders) {
      if (extraHeaders.hasOwnProperty(k)) headers[k] = extraHeaders[k];
    }
  }
  var options = {
    method: method,
    headers: headers,
    muteHttpExceptions: true,
  };
  if (body !== undefined && body !== null) {
    options.payload = JSON.stringify(body);
  }
  var resp = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/' + path, options);
  var code = resp.getResponseCode();
  var text = resp.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('Supabase ' + method + ' ' + path + ' failed (' + code + '): ' + text);
  }
  return text ? JSON.parse(text) : null;
}

function round1_(num) {
  return Math.round(num * 10) / 10;
}

function syncListingToSupabase() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;

  var startedAt = Date.now();
  try {
    var serviceKey = PropertiesService.getScriptProperties().getProperty(SERVICE_KEY_PROP);
    if (!serviceKey) {
      throw new Error('Missing Supabase Service Role Key. Run "Listing Sync -> Set Supabase Service Role Key" first.');
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var allSheets = ss.getSheets();

    // 1. Find SKU Master tab (starts with "ACTIVE INACTIVE SKUs")
    var skuSheet = null;
    var outletsSheet = null;
    for (var s = 0; s < allSheets.length; s++) {
      var nm = normKey_(allSheets[s].getName());
      if (!skuSheet && nm.indexOf('ACTIVE INACTIVE SKU') === 0) skuSheet = allSheets[s];
      if (!outletsSheet && nm === 'OUTLETS (AM & SE)') outletsSheet = allSheets[s];
    }
    if (!skuSheet || !outletsSheet) {
      throw new Error('Required master tabs ("ACTIVE INACTIVE SKUs..." and "OUTLETS (AM & SE)") not found.');
    }

    // Parse Active SKUs
    var skuValues = skuSheet.getDataRange().getValues();
    var skus = [];
    var skuByCode = {};
    for (var r = 1; r < skuValues.length; r++) {
      var code = String(skuValues[r][0] || '').trim();
      var desc = String(skuValues[r][1] || '').trim();
      var grp = String(skuValues[r][2] || '').trim();
      var activeVal = String(skuValues[r][4] || '').trim().toLowerCase();
      if (code && activeVal === 'true') {
        var skuObj = { code: code, name: desc, group: grp };
        skus.push(skuObj);
        skuByCode[code.toUpperCase()] = skuObj;
      }
    }

    // 2. Parse OUTLETS (AM & SE)
    var outletValues = outletsSheet.getDataRange().getValues();
    var curCustomer = '';
    var custMetaByKey = {};
    var custKeyByCompact = {};
    for (var i = 1; i < outletValues.length; i++) {
      var rawC = String(outletValues[i][0] || '').trim();
      var rawO = String(outletValues[i][1] || '').trim();
      var rawAm = normKey_(outletValues[i][2]);
      var rawSe = normKey_(outletValues[i][3]);
      if (rawC) curCustomer = rawC;
      if (curCustomer && (rawC || rawO || rawAm || rawSe)) {
        var ck = canonicalCustomer_(curCustomer);
        if (!custMetaByKey[ck]) {
          custMetaByKey[ck] = { customerName: curCustomer, am: '', outlets: [] };
          custKeyByCompact[normCompact_(ck)] = ck;
        }
        if (rawAm && !custMetaByKey[ck].am) {
          custMetaByKey[ck].am = rawAm;
        }
        custMetaByKey[ck].outlets.push({
          outlet: rawO,
          outletNorm: normKey_(rawO),
          outletCompact: normCompact_(rawO),
          am: rawAm,
          se: rawSe,
        });
      }
    }

    function resolveMeta_(tabName) {
      var ck = canonicalCustomer_(tabName);
      if (custMetaByKey[ck]) return { key: ck, meta: custMetaByKey[ck] };
      var comp = normCompact_(tabName);
      if (custKeyByCompact[comp]) {
        var foundKey = custKeyByCompact[comp];
        return { key: foundKey, meta: custMetaByKey[foundKey] };
      }
      return { key: normKey_(tabName), meta: null };
    }

    var syncedIso = new Date().toISOString();
    var changeMonth = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM');

    // 3. Load existing matrices from Supabase so we can auto-detect status changes
    var existingRows = supabaseRequest_(
      'GET',
      'listing_customer_matrices?select=customer_key,outlets,matrix',
      serviceKey
    ) || [];
    var existingByKey = {};
    for (var e = 0; e < existingRows.length; e++) {
      existingByKey[existingRows[e].customer_key] = existingRows[e];
    }

    var customersSummary = [];
    var matrixPayloadRows = [];
    var changeLogRows = [];

    var amSet = {};
    for (var a = 0; a < ACCOUNT_MANAGERS.length; a++) amSet[ACCOUNT_MANAGERS[a]] = true;
    var seSet = {};
    for (var b = 0; b < SALES_EXECUTIVES.length; b++) seSet[SALES_EXECUTIVES[b]] = true;

    // Track per-SKU aggregate across all active customer tabs (1 count per outlet column)
    var skuAgg = {};
    for (var sk = 0; sk < skus.length; sk++) {
      skuAgg[skus[sk].code.toUpperCase()] = {
        code: skus[sk].code,
        name: skus[sk].name,
        group: skus[sk].group,
        listed: 0,
        approved: 0,
        delisted: 0,
        notListed: 0,
        na: 0,
        eligible: 0,
        customersListed: 0,
        customersEligible: 0,
      };
    }

    var amOutletBuckets = {};
    for (var ab = 0; ab < ACCOUNT_MANAGERS.length; ab++) {
      amOutletBuckets[ACCOUNT_MANAGERS[ab]] = [];
    }

    var seOutletBuckets = {};
    for (var sb = 0; sb < SALES_EXECUTIVES.length; sb++) {
      seOutletBuckets[SALES_EXECUTIVES[sb]] = [];
    }

    var totalOutletsCount = 0;

    // 4. Parse every customer tab
    for (var t = 0; t < allSheets.length; t++) {
      var sheet = allSheets[t];
      if (shouldSkipSheet_(sheet)) continue;

      var tabName = sheet.getName();
      var values = sheet.getDataRange().getValues();
      if (!values || values.length < 2) continue;

      var header = values[0];
      var resolved = resolveMeta_(tabName);
      var meta = resolved.meta;
      // Keep distinct customer_key per tab (e.g. FAMILY STORE N9 vs FAMILY STORE MELAKA)
      var tabKey = normKey_(tabName);
      var amName = (meta && meta.am) ? meta.am : '';

      // Detect valid outlet columns (ignore blank/legend columns)
      var outletCols = [];
      for (var ci = 2; ci < header.length; ci++) {
        var hdr = String(header[ci] || '').trim();
        if (!hdr) continue;
        var hits = 0;
        var scanMax = Math.min(values.length, 45);
        for (var sr = 1; sr < scanMax; sr++) {
          var sv = normKey_(values[sr][ci]);
          if (VALID_STATUS_MAP[sv]) hits++;
        }
        if (hits > 0) {
          outletCols.push({ colIdx: ci, name: hdr });
        }
      }
      // Fallback: 1 column with blank header (e.g. AOMORI / JAYA GADING)
      if (outletCols.length === 0) {
        var fallbackHits = 0;
        var fbScanMax = Math.min(values.length, 45);
        for (var fr = 1; fr < fbScanMax; fr++) {
          if (values[fr].length > 2 && VALID_STATUS_MAP[normKey_(values[fr][2])]) {
            fallbackHits++;
          }
        }
        if (fallbackHits > 0) {
          outletCols.push({ colIdx: 2, name: tabName.trim() });
        }
      }

      if (outletCols.length === 0) continue;

      // Classify into the 3 listing situations:
      // 1. Single customer, 1 outlet, 1 listing ('single')
      // 2. Single customer, many outlets, many listings ('multi')
      // 3. Single customer, many outlets, 1 shared listing ('shared')
      var expOutlets = meta ? meta.outlets.length : 0;
      var isDistinctSubTab = (tabKey === 'FAMILY STORE MELAKA');
      var isMultiCol = outletCols.length > 1;
      var isSharedMultiOutlet = (!isMultiCol && !isDistinctSubTab && meta && expOutlets > 1);
      var listingMode = isMultiCol ? 'multi' : (isSharedMultiOutlet ? 'shared' : 'single');
      var outletMode = isSharedMultiOutlet ? 'chain' : 'outlet';

      var outletStats = [];
      for (var oc = 0; oc < outletCols.length; oc++) {
        var seName = '';
        if (meta && !isDistinctSubTab) {
          if (listingMode === 'single' && expOutlets === 1) {
            seName = meta.outlets[0].se;
          } else if (listingMode === 'multi') {
            seName = matchOutletSe_(outletCols[oc].name, meta);
          }
        }
        outletStats.push({
          name: outletCols[oc].name,
          se: seName,
          listed: 0,
          approved: 0,
          delisted: 0,
          notListed: 0,
          na: 0,
          eligible: 0,
          kpiPercent: null,
        });
      }

      var matrix = {};
      var custCounts = { L: 0, A: 0, D: 0, N: 0, X: 0 };

      for (var rr = 1; rr < values.length; rr++) {
        var skuCodeRaw = String(values[rr][0] || '').trim();
        if (!skuCodeRaw) continue;
        var skuUpper = skuCodeRaw.toUpperCase();
        var skuRowCodes = [];
        var skuListedInCust = false;
        var skuEligibleInCust = false;

        for (var cIdx = 0; cIdx < outletCols.length; cIdx++) {
          var rawCell = values[rr][outletCols[cIdx].colIdx];
          var statusCode = VALID_STATUS_MAP[normKey_(rawCell)] || '';
          skuRowCodes.push(statusCode);

          if (statusCode === 'L') {
            outletStats[cIdx].listed++;
            custCounts.L++;
            skuListedInCust = true;
            skuEligibleInCust = true;
          } else if (statusCode === 'A') {
            outletStats[cIdx].approved++;
            custCounts.A++;
            skuEligibleInCust = true;
          } else if (statusCode === 'D') {
            outletStats[cIdx].delisted++;
            custCounts.D++;
            skuEligibleInCust = true;
          } else if (statusCode === 'N') {
            outletStats[cIdx].notListed++;
            custCounts.N++;
            skuEligibleInCust = true;
          } else if (statusCode === 'X') {
            outletStats[cIdx].na++;
            custCounts.X++;
          }

          if (skuAgg[skuUpper] && statusCode) {
            if (statusCode === 'L') skuAgg[skuUpper].listed++;
            else if (statusCode === 'A') skuAgg[skuUpper].approved++;
            else if (statusCode === 'D') skuAgg[skuUpper].delisted++;
            else if (statusCode === 'N') skuAgg[skuUpper].notListed++;
            else if (statusCode === 'X') skuAgg[skuUpper].na++;
          }
        }

        if (skuAgg[skuUpper]) {
          if (skuListedInCust) skuAgg[skuUpper].customersListed++;
          if (skuEligibleInCust) skuAgg[skuUpper].customersEligible++;
        }
        matrix[skuUpper] = skuRowCodes;
      }

      // Finalize per-column outlet KPIs
      var activeOutletKpiSum = 0;
      var activeOutletKpiCount = 0;
      for (var oi = 0; oi < outletStats.length; oi++) {
        var os = outletStats[oi];
        os.eligible = os.listed + os.approved + os.delisted + os.notListed;
        var rawKpi = os.eligible > 0 ? (os.listed / os.eligible) * 100 : null;
        os.kpiPercent = rawKpi !== null ? round1_(rawKpi) : null;
        if (rawKpi !== null) {
          activeOutletKpiSum += rawKpi;
          activeOutletKpiCount++;
        }
      }

      // Assign per-outlet KPI entries into AM and SE buckets across all 3 situations
      var sharedOutlets = [];
      var actualOutletCount = outletStats.length;

      if (listingMode === 'shared' && meta && meta.outlets.length > 0) {
        // Situation 3: 1 customer, many outlets, 1 shared listing
        var sharedCol = outletStats[0];
        var sharedRawKpi = sharedCol.eligible > 0 ? (sharedCol.listed / sharedCol.eligible) * 100 : null;
        actualOutletCount = meta.outlets.length;

        for (var mi = 0; mi < meta.outlets.length; mi++) {
          var mo = meta.outlets[mi];
          var moName = mo.outlet || tabName.trim();
          var moAm = (mo.am && amSet[mo.am]) ? mo.am : amName;
          var moSe = mo.se || '';
          sharedOutlets.push({ name: moName, se: moSe });

          if (sharedRawKpi !== null) {
            if (amSet[moAm]) {
              amOutletBuckets[moAm].push({
                customerKey: tabKey,
                rawKpi: sharedRawKpi,
                listed: sharedCol.listed,
                approved: sharedCol.approved,
                delisted: sharedCol.delisted,
                notListed: sharedCol.notListed,
                na: sharedCol.na,
                eligible: sharedCol.eligible,
              });
            }
            if (seSet[moSe]) {
              seOutletBuckets[moSe].push({
                customerKey: tabKey,
                customerName: tabName.trim(),
                outletName: moName,
                am: moAm,
                listingMode: 'shared',
                listed: sharedCol.listed,
                approved: sharedCol.approved,
                delisted: sharedCol.delisted,
                notListed: sharedCol.notListed,
                na: sharedCol.na,
                eligible: sharedCol.eligible,
                kpiPercent: sharedCol.kpiPercent,
                rawKpi: sharedRawKpi,
              });
            }
          }
        }
      } else {
        // Situation 1 (single) & Situation 2 (multi): 1 listing column per outlet
        for (var oj = 0; oj < outletStats.length; oj++) {
          var oStat = outletStats[oj];
          if (oStat.eligible <= 0) continue;
          var oRawKpi = (oStat.listed / oStat.eligible) * 100;

          if (amSet[amName]) {
            amOutletBuckets[amName].push({
              customerKey: tabKey,
              rawKpi: oRawKpi,
              listed: oStat.listed,
              approved: oStat.approved,
              delisted: oStat.delisted,
              notListed: oStat.notListed,
              na: oStat.na,
              eligible: oStat.eligible,
            });
          }
          if (seSet[oStat.se]) {
            seOutletBuckets[oStat.se].push({
              customerKey: tabKey,
              customerName: tabName.trim(),
              outletName: oStat.name,
              am: amName,
              listingMode: listingMode,
              listed: oStat.listed,
              approved: oStat.approved,
              delisted: oStat.delisted,
              notListed: oStat.notListed,
              na: oStat.na,
              eligible: oStat.eligible,
              kpiPercent: oStat.kpiPercent,
              rawKpi: oRawKpi,
            });
          }
        }
      }

      var custEligible = custCounts.L + custCounts.A + custCounts.D + custCounts.N;
      // Customer KPI = average of each outlet's KPI
      var custKpi = activeOutletKpiCount > 0 ? round1_(activeOutletKpiSum / activeOutletKpiCount) : null;
      totalOutletsCount += actualOutletCount;

      // Detect status changes vs previous Supabase snapshot (skip on first seed)
      var prev = existingByKey[tabKey];
      if (prev && prev.matrix && Array.isArray(prev.outlets)) {
        var prevOutletIdxByName = {};
        for (var po = 0; po < prev.outlets.length; po++) {
          prevOutletIdxByName[normKey_(prev.outlets[po].name)] = po;
        }
        for (var mSku in matrix) {
          if (!matrix.hasOwnProperty(mSku)) continue;
          var prevRow = prev.matrix[mSku];
          if (!Array.isArray(prevRow)) continue;
          var newRow = matrix[mSku];
          for (var ci2 = 0; ci2 < outletStats.length; ci2++) {
            var pIdx = prevOutletIdxByName[normKey_(outletStats[ci2].name)];
            if (pIdx === undefined || pIdx >= prevRow.length) continue;
            var oldC = prevRow[pIdx] || '';
            var newC = newRow[ci2] || '';
            if (oldC !== newC && newC) {
              var changeType = 'STATUS_CHANGE';
              if (newC === 'L' && oldC === 'D') changeType = 'RELISTED';
              else if (newC === 'L') changeType = 'NEW_LISTING';
              else if (newC === 'A') changeType = 'APPROVED';
              else if (newC === 'D') changeType = 'DELISTED';

              var skuInfo = skuByCode[mSku];
              changeLogRows.push({
                changed_at: syncedIso,
                change_month: changeMonth,
                customer_key: tabKey,
                customer_name: tabName.trim(),
                outlet_name: outletStats[ci2].name,
                am: amName,
                se: outletStats[ci2].se || '',
                sku_code: skuInfo ? skuInfo.code : mSku,
                sku_name: skuInfo ? skuInfo.name : '',
                old_status: CODE_TO_LABEL[oldC] || '',
                new_status: CODE_TO_LABEL[newC] || newC,
                change_type: changeType,
              });
            }
          }
        }
      }

      customersSummary.push({
        customerKey: tabKey,
        tabName: tabName,
        customerName: tabName.trim(),
        am: amName,
        outletMode: outletMode,
        listingMode: listingMode,
        outletCount: actualOutletCount,
        listed: custCounts.L,
        approved: custCounts.A,
        delisted: custCounts.D,
        notListed: custCounts.N,
        na: custCounts.X,
        eligible: custEligible,
        kpiPercent: custKpi,
        outlets: outletStats,
        sharedOutlets: sharedOutlets,
      });

      matrixPayloadRows.push({
        customer_key: tabKey,
        tab_name: tabName,
        customer_name: tabName.trim(),
        am: amName,
        outlet_mode: outletMode,
        outlets: outletStats,
        matrix: matrix,
        synced_at: syncedIso,
      });
    }

    // 5. Build AM Summary (Average KPI across all active outlets handled by each AM)
    var amSummary = ACCOUNT_MANAGERS.map(function (am) {
      var oList = amOutletBuckets[am] || [];
      var sumKpi = 0, listed = 0, approved = 0, delisted = 0, notListed = 0, na = 0, eligible = 0;
      var custSet = {};
      for (var k = 0; k < oList.length; k++) {
        sumKpi += oList[k].rawKpi;
        listed += oList[k].listed;
        approved += oList[k].approved;
        delisted += oList[k].delisted;
        notListed += oList[k].notListed;
        na += oList[k].na;
        eligible += oList[k].eligible;
        custSet[oList[k].customerKey] = true;
      }
      return {
        name: am,
        calcMode: 'outlet_avg',
        customerCount: Object.keys(custSet).length,
        outletCount: oList.length,
        listed: listed,
        approved: approved,
        delisted: delisted,
        notListed: notListed,
        na: na,
        eligible: eligible,
        kpiPercent: oList.length > 0 ? round1_(sumKpi / oList.length) : null,
      };
    });
    amSummary.sort(function (a, b) {
      return (b.kpiPercent === null ? -1 : b.kpiPercent) - (a.kpiPercent === null ? -1 : a.kpiPercent);
    });

    // 6. Build SE Summary (Average KPI across all active outlets handled by each SE, including shared-listing customers)
    var seSummary = SALES_EXECUTIVES.map(function (se) {
      var oList = seOutletBuckets[se] || [];
      var sumKpi = 0, listed = 0, approved = 0, delisted = 0, notListed = 0, na = 0, eligible = 0;
      var custSet = {};
      var cleanOutlets = [];
      for (var k = 0; k < oList.length; k++) {
        sumKpi += oList[k].rawKpi;
        listed += oList[k].listed;
        approved += oList[k].approved;
        delisted += oList[k].delisted;
        notListed += oList[k].notListed;
        na += oList[k].na;
        eligible += oList[k].eligible;
        custSet[oList[k].customerKey] = true;
        cleanOutlets.push({
          customerKey: oList[k].customerKey,
          customerName: oList[k].customerName,
          outletName: oList[k].outletName,
          am: oList[k].am,
          listingMode: oList[k].listingMode,
          listed: oList[k].listed,
          approved: oList[k].approved,
          delisted: oList[k].delisted,
          notListed: oList[k].notListed,
          na: oList[k].na,
          eligible: oList[k].eligible,
          kpiPercent: oList[k].kpiPercent,
        });
      }
      return {
        name: se,
        calcMode: 'outlet_avg',
        customerCount: Object.keys(custSet).length,
        outletCount: oList.length,
        listed: listed,
        approved: approved,
        delisted: delisted,
        notListed: notListed,
        na: na,
        eligible: eligible,
        kpiPercent: oList.length > 0 ? round1_(sumKpi / oList.length) : null,
        outlets: cleanOutlets,
      };
    });
    seSummary.sort(function (a, b) {
      return (b.kpiPercent === null ? -1 : b.kpiPercent) - (a.kpiPercent === null ? -1 : a.kpiPercent);
    });

    // 7. Build SKU Summary
    var skuSummary = [];
    for (var sIdx = 0; sIdx < skus.length; sIdx++) {
      var agg = skuAgg[skus[sIdx].code.toUpperCase()];
      agg.eligible = agg.listed + agg.approved + agg.delisted + agg.notListed;
      agg.kpiPercent = agg.eligible > 0 ? round1_((agg.listed / agg.eligible) * 100) : null;
      agg.customerKpiPercent = agg.customersEligible > 0
        ? round1_((agg.customersListed / agg.customersEligible) * 100)
        : null;
      skuSummary.push(agg);
    }

    // Sort customers by KPI descending (nulls at bottom)
    customersSummary.sort(function (a, b) {
      return (b.kpiPercent === null ? -1 : b.kpiPercent) - (a.kpiPercent === null ? -1 : a.kpiPercent);
    });

    // 8. Upsert matrices in batches of 15
    for (var mb = 0; mb < matrixPayloadRows.length; mb += 15) {
      var chunk = matrixPayloadRows.slice(mb, mb + 15);
      supabaseRequest_(
        'POST',
        'listing_customer_matrices?on_conflict=customer_key',
        serviceKey,
        chunk,
        { 'Prefer': 'resolution=merge-duplicates,return=minimal' }
      );
    }

    // 9. Append detected changes to listing_change_log (in batches of 200)
    if (changeLogRows.length > 0) {
      for (var cb = 0; cb < changeLogRows.length; cb += 200) {
        supabaseRequest_(
          'POST',
          'listing_change_log',
          serviceKey,
          changeLogRows.slice(cb, cb + 200),
          { 'Prefer': 'return=minimal' }
        );
      }
    }

    // 10. Upsert single-row executive snapshot last (atomic freshness marker)
    var snapshotRow = [{
      id: 'current',
      synced_at: syncedIso,
      spreadsheet_id: ss.getId(),
      total_active_skus: skus.length,
      total_customers: customersSummary.length,
      total_outlets: totalOutletsCount,
      skus: skus,
      am_summary: amSummary,
      se_summary: seSummary,
      customers: customersSummary,
      sku_summary: skuSummary,
    }];
    supabaseRequest_(
      'POST',
      'listing_snapshots?on_conflict=id',
      serviceKey,
      snapshotRow,
      { 'Prefer': 'resolution=merge-duplicates,return=minimal' }
    );

    var elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
    Logger.log('Synced ' + customersSummary.length + ' customers (' + totalOutletsCount + ' outlets), ' + changeLogRows.length + ' changes in ' + elapsed + 's');
    try {
      ss.toast(
        'Synced ' + customersSummary.length + ' customers (' + changeLogRows.length + ' changes) in ' + elapsed + 's',
        'Listing Sync',
        5
      );
    } catch (e) {
      // Ignore toast errors when running from time-driven trigger
    }
  } finally {
    lock.releaseLock();
  }
}
