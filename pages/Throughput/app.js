document.addEventListener('DOMContentLoaded', () => {
  const escapeHtml = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  // ══════════════════════════════════════════════
  // CHART DATA LABELS PLUGIN REGISTRATION
  // ══════════════════════════════════════════════
  if (window.ChartDataLabels) {
    Chart.register(window.ChartDataLabels);
  }

  // ══════════════════════════════════════════════
  // CHART REGISTRY & RESPONSIVE RESIZE HANDLER
  // ══════════════════════════════════════════════
  const charts = {};

  function resizeAllCharts() {
    Object.values(charts).forEach(chart => {
      if (chart && typeof chart.resize === 'function') {
        chart.resize();
      }
    });
  }

  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(resizeAllCharts, 120);
  });

  // ══════════════════════════════════════════════
  // AUTH INITIALIZATION
  // ══════════════════════════════════════════════
  if (window.GoogleSheetsService) {
    window.GoogleSheetsService.initAuth();
    updateAuthUI();
  }

  function updateAuthUI() {
    const isAuth = window.GoogleSheetsService.isAuthenticated();
    document.getElementById('btnGoogleLogin')?.classList.toggle('hidden', isAuth);
    document.getElementById('userInfo')?.classList.toggle('hidden', !isAuth);
    if (isAuth && window.GoogleSheetsService.userEmail) {
      document.getElementById('userEmail').textContent = window.GoogleSheetsService.userEmail;
    }
  }

  document.getElementById('btnGoogleLogin')?.addEventListener('click', () => {
    window.GoogleSheetsService.requestAccessToken((ok) => { if (ok) updateAuthUI(); });
  });
  document.getElementById('btnGoogleLogout')?.addEventListener('click', () => {
    window.GoogleSheetsService.logout(); updateAuthUI();
  });

  // ══════════════════════════════════════════════
  // DRIVE MODAL
  // ══════════════════════════════════════════════
  document.getElementById('btnBrowseDrive')?.addEventListener('click', () => {
    if (!window.GoogleSheetsService.isAuthenticated()) {
      window.GoogleSheetsService.requestAccessToken((ok) => { if (ok) { updateAuthUI(); openDriveModal(); } });
    } else { openDriveModal(); }
  });
  document.getElementById('close-modal-btn')?.addEventListener('click', () => {
    document.getElementById('drive-modal').classList.add('hidden');
  });
  document.getElementById('drive-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'drive-modal') e.target.classList.add('hidden');
  });

  document.getElementById('drive-search-input')?.addEventListener('input', (e) => {
    if (typeof window.filterDriveList === 'function') window.filterDriveList(e.target.value);
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tp-action], [data-tp-copy-chart], [data-tp-div-view], [data-tp-copy-card], [data-tp-copy-glossary]');
    if (!btn) return;
    if (btn.dataset.tpCopyChart) {
      window.copyThroughputChartImage(btn.dataset.tpCopyChart);
      return;
    }
    if (btn.dataset.tpDivView) {
      window.setDivTableProcessView(btn.dataset.prefix, btn.dataset.tpDivView);
      return;
    }
    if (btn.dataset.tpCopyCard) {
      window.copyDivisionProcessCardImage(btn.dataset.tpCopyCard, btn.dataset.cardTitle);
      return;
    }
    if (btn.dataset.tpCopyGlossary) {
      window.copyGlossaryImage(btn.dataset.tpCopyGlossary);
      return;
    }
    switch (btn.dataset.tpAction) {
      case 'copy-triple':
        window.copyTripleChartsSlideImage();
        break;
      case 'clear-div-filter':
        window.clearDivisionFilter();
        break;
      case 'copy-corp-slide':
        window.copyCorporateSummarySlideImage(btn.dataset.prefix);
        break;
      case 'copy-corp-table':
        window.copyCorporateTableImage(btn.dataset.prefix);
        break;
      case 'copy-active-div-table':
        window.copyActiveDivisionTableImage(btn.dataset.prefix);
        break;
    }
  });

  async function openDriveModal() {
    const modal = document.getElementById('drive-modal');
    const loading = document.getElementById('drive-loading');
    const emptyMsg = document.getElementById('drive-empty');
    const fileList = document.getElementById('drive-file-list');
    const searchInput = document.getElementById('drive-search-input');

    modal.classList.remove('hidden');
    loading.classList.remove('hidden');
    fileList.innerHTML = '';
    emptyMsg.classList.add('hidden');
    if (searchInput) searchInput.value = '';

    const files = await window.GoogleSheetsService.fetchRecentSpreadsheets();
    loading.classList.add('hidden');

    if (!files || files.length === 0) {
      emptyMsg.classList.remove('hidden');
      return;
    }

    files.forEach(file => {
      const li = document.createElement('li');
      li.className = 'file-list-item';
      li.dataset.filename = (file.name || '').toLowerCase();

      const date = new Date(file.modifiedTime).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

      let isShared = true;
      let ownerName = 'Desconocido';

      if (file.owners && file.owners.length > 0) {
        if (file.owners[0].me) {
          isShared = false;
          ownerName = 'Tú';
        } else {
          ownerName = file.owners[0].displayName || 'Compartido';
        }
      }

      const isExcel = file.mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || (file.name || '').toLowerCase().endsWith('.xlsx');
      const badgeClass = isShared ? 'badge-shared' : 'badge-owned';
      const badgeText = isShared ? 'Compartido' : 'Mío';
      const iconClass = isExcel ? 'fa-triangle-exclamation text-danger' : (isShared ? 'fa-file-excel file-icon-shared' : 'fa-file-excel file-icon-owned');
      const ownerIcon = isShared ? 'fa-users' : 'fa-user';

      const excelWarningHtml = isExcel ? `<span class="file-badge custom-tooltip-icon" style="background: #fee2e2; color: #ef4444; border: 1px solid #fecaca; margin-right: 5px;" data-tooltip="Ábrelo en Drive y dale a 'Guardar como Hoja de cálculo de Google'">⚠️ Inválido (.xlsx)</span>` : '';

      const safeFileName = escapeHtml(file.name);
      const safeOwnerName = escapeHtml(ownerName);

      li.innerHTML = `
        <div class="file-item-icon">
          <i class="fa-solid ${iconClass}"></i>
        </div>
        <div class="file-item-content">
          <div class="file-item-title" title="${safeFileName}">${safeFileName}</div>
          <div class="file-item-meta">
            <span class="owner"><i class="fa-solid ${ownerIcon}"></i> ${safeOwnerName}</span>
            <span class="date"><i class="fa-regular fa-clock"></i> ${date}</span>
          </div>
        </div>
        <div class="file-item-action">
          ${excelWarningHtml}
          <span class="file-badge ${badgeClass}">${badgeText}</span>
        </div>
      `;

      li.addEventListener('click', () => {
        document.getElementById('sheetUrlInput').value = file.id;
        modal.classList.add('hidden');
        document.getElementById('btnFetchData').click();
      });

      fileList.appendChild(li);
    });
  }

  window.filterDriveList = function (searchTerm) {
    const term = (searchTerm || '').toLowerCase();
    const items = document.querySelectorAll('#drive-file-list .file-list-item');
    let hasVisible = false;

    items.forEach(item => {
      if ((item.dataset.filename || '').includes(term)) {
        item.style.display = 'flex';
        hasVisible = true;
      } else {
        item.style.display = 'none';
      }
    });

    const empty = document.getElementById('drive-empty');
    if (empty) {
      if (hasVisible) {
        empty.classList.add('hidden');
      } else {
        empty.classList.remove('hidden');
      }
    }
  };

  // ══════════════════════════════════════════════
  // TABS & INTERACTION
  // ══════════════════════════════════════════════
  document.querySelectorAll('.glass-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.glass-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.target).classList.add('active');
      requestAnimationFrame(() => {
        resizeAllCharts();
      });
    });
  });
  document.getElementById('btnChangeSheet')?.addEventListener('click', () => {
    // Resetear input y datos cargados
    const inputEl = document.getElementById('sheetUrlInput');
    if (inputEl) inputEl.value = '';

    window.dataSecos = null;
    window.dataFrescos = null;
    window.parsedDivisionData = null;
    window.dataDivision = null;
    window.parsedBasesData = null;
    window.dataBases = null;

    // Destruir instancias de gráficos para liberar memoria
    Object.keys(charts).forEach(key => {
      if (charts[key] && typeof charts[key].destroy === 'function') {
        charts[key].destroy();
      }
      delete charts[key];
    });

    document.getElementById('dashboardSection')?.classList.add('hidden');
    document.getElementById('connectionSuccessInfo')?.classList.add('hidden');
    document.getElementById('connectBox')?.classList.remove('hidden');
  });

  // Permitir presionar Enter en el input para cargar
  document.getElementById('sheetUrlInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btnFetchData')?.click();
    }
  });


  // ══════════════════════════════════════════════
  // FETCH DATA
  // ══════════════════════════════════════════════
  document.getElementById('btnFetchData')?.addEventListener('click', async () => {
    const urlOrId = document.getElementById('sheetUrlInput').value.trim();
    if (!urlOrId) return alert("Ingresa la URL o busca un archivo en Google Drive.");
    const sheetId = window.GoogleSheetsService.extractSpreadsheetId(urlOrId);
    if (!sheetId) return alert("ID de hoja de cálculo inválido.");
    if (!window.GoogleSheetsService.isAuthenticated()) return alert("Inicia sesión primero.");

    document.getElementById('loadingIndicator').classList.remove('hidden');

    try {
      // Resolver nombre exacto de la pestaña BD_Grafico
      const tabs = await window.GoogleSheetsService.fetchSheetTabs(sheetId);
      const tabNames = tabs.map(t => t.title);
      const sheetGrafico = tabNames.find(t => t.trim().toUpperCase().replace('Á', 'A') === 'BD_GRAFICO');
      if (!sheetGrafico) throw new Error(`No se encontró 'BD_Grafico'. Pestañas disponibles: ${tabNames.join(', ')}`);
      const sg = `'${sheetGrafico}'`;

      // ─────────────────────────────────────────────
      // RANGOS PRECISOS DE LA HOJA BD_Grafico:
      // Frescos: Columnas A a L (A5:L109)
      // Secos:   Columnas V a AE (V5:AE109) -> Incluye PLAN DESPACHO y PLAN INV
      // ─────────────────────────────────────────────
      const fetchTasks = [
        window.GoogleSheetsService.fetchSheetData(sheetId, `${sg}!A5:L109`).then(d => { window.dataFrescos = d; }),
        window.GoogleSheetsService.fetchSheetData(sheetId, `${sg}!V5:AE109`).then(d => { window.dataSecos = d; })
      ];

      // Cargar desglose de divisiones si la pestaña DIVISION existe
      const sheetDivisionTab = tabNames.find(t => {
        const c = t.trim().toUpperCase().replace('Ó', 'O');
        return c === 'DIVISION' || c === 'DIVISIONES';
      });
      if (sheetDivisionTab) {
        fetchTasks.push(
          window.GoogleSheetsService.fetchSheetData(sheetId, `'${sheetDivisionTab}'!A1:AZ55`)
            .then(d => {
              window.dataDivision = d;
              window.parsedDivisionData = parseDivisionSheet(d?.rawValues);
            })
            .catch(divErr => console.warn("Aviso al cargar DIVISION:", divErr))
        );
      }

      // Cargar hoja transaccional BASES para agregación directa por División y Semana
      const sheetBasesTab = tabNames.find(t => {
        const c = t.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return c === 'BASES' || c === 'BASE';
      });
      if (sheetBasesTab) {
        fetchTasks.push(
          window.GoogleSheetsService.fetchSheetData(sheetId, `'${sheetBasesTab}'!A1:J`)
            .then(d => {
              window.dataBases = d;
              window.parsedBasesData = parseBasesSheet(d?.rawValues || d?.rows);
            })
            .catch(basesErr => console.warn("Aviso al cargar BASES:", basesErr))
        );
      }

      await Promise.all(fetchTasks);

      document.getElementById('connectBox').classList.add('hidden');
      document.getElementById('connectionSuccessInfo').classList.remove('hidden');
      document.getElementById('connectedSheetName').textContent = `Documento cargado (ID: ${sheetId.substring(0, 12)}...)`;
      document.getElementById('dashboardSection').classList.remove('hidden');

      renderAll();
    } catch (e) {
      console.error(e);
      alert("Error: " + e.message);
    } finally {
      document.getElementById('loadingIndicator').classList.add('hidden');
    }
  });

  document.getElementById('btnApplyFilters')?.addEventListener('click', renderAll);
  document.getElementById('toggleDataLabels')?.addEventListener('change', renderAll);

  // ══════════════════════════════════════════════
  // PROYECCIÓN A FUTURO (PROYECTADAS DEL MES / PLAN)
  // ══════════════════════════════════════════════
  const toggleFutureEl = document.getElementById('toggleFutureWeeks');
  const weeksFilterEl = document.getElementById('weeksFilter');

  toggleFutureEl?.addEventListener('change', (e) => {
    if (!weeksFilterEl) return;
    if (!e.target.checked) {
      // Si desmarca el toggle y estaba en una opción con proyección, pasamos a la versión cerrada correspondiente
      if (weeksFilterEl.value === 'current_plus_month' || weeksFilterEl.value === 'current_plus_4') weeksFilterEl.value = 'current';
      else if (weeksFilterEl.value === '4_plus_month' || weeksFilterEl.value === '4_plus_4') weeksFilterEl.value = '4';
      else if (weeksFilterEl.value === '8_plus_month' || weeksFilterEl.value === '8_plus_4') weeksFilterEl.value = '8';
      else if (weeksFilterEl.value === 'month_current') weeksFilterEl.value = 'current';
    } else {
      // Si activa el toggle y tenía una opción cerrada simple, pasamos a la opción proyectada del mes
      if (weeksFilterEl.value === 'current') weeksFilterEl.value = 'current_plus_month';
      else if (weeksFilterEl.value === '4') weeksFilterEl.value = '4_plus_month';
      else if (weeksFilterEl.value === '8') weeksFilterEl.value = '8_plus_month';
    }
    renderAll();
  });

  weeksFilterEl?.addEventListener('change', (e) => {
    if (toggleFutureEl) {
      if (e.target.value.includes('plus_') || e.target.value === 'month_current') {
        toggleFutureEl.checked = true;
      }
    }
    // Si el usuario cambia el selector de semanas rodantes, restablecemos el filtro de mes específico en modo semanal
    if (selectedWeeklyMonths.size > 0) {
      selectedWeeklyMonths.clear();
      updateMonthPillsUI();
    }
    renderAll();
  });

  // ══════════════════════════════════════════════
  // CATÁLOGO Y CONFIGURACIÓN DE DIVISIONES
  // ══════════════════════════════════════════════
  const DIVISION_NAMES = {
    J01: 'PGC COMESTIBLE',
    J02: 'PGC NO COMESTIBLE',
    J03: 'CARNES Y PESCADOS',
    J04: 'FRUTAS Y VERDURAS',
    J05: 'FLC',
    J06: 'PANADERIA Y PASTELERIA',
    J07: 'PLATOS PREPARADOS',
    J08: 'VESTUARIO',
    J09: 'HOGAR',
    J10: 'BAZAR',
    J11: 'ELECTROHOGAR',
    J12: 'INSTITUCIONALES'
  };

  // Centro de Distribución principal asociado a cada división
  const DIVISION_PRIMARY_CD = {
    J01: 'secos',
    J02: 'secos',
    J03: 'frescos',
    J04: 'frescos',
    J05: 'frescos',
    J06: 'frescos',
    J07: 'frescos',
    J08: 'secos',
    J09: 'secos',
    J10: 'secos',
    J11: 'secos',
    J12: 'secos'
  };

  // Participación volumétrica promedio de referencia por CD (normalizada al 100%)
  const DIVISION_SHARE = {
    Secos: {
      J01: 0.593, J02: 0.196, J08: 0.093, J09: 0.043,
      J10: 0.025, J05: 0.025, J11: 0.018, J06: 0.004,
      J07: 0.003, J12: 0.0, J03: 0.0, J04: 0.0
    },
    Frescos: {
      J05: 0.338, J04: 0.254, J06: 0.228, J07: 0.132,
      J03: 0.039, J01: 0.009, J02: 0.0, J08: 0.0,
      J09: 0.0, J10: 0.0, J11: 0.0, J12: 0.0
    }
  };

  // Multi-selección activa de divisiones (código Set)
  const selectedDivisions = new Set();

  // Parser universal de etiquetas de semana ([36-2026], 36-2026, [2026-36], S36, Sem 36, 36)
  function parseWeekLabel(label, defaultYear = 2026) {
    if (label === null || label === undefined) return null;
    const s = String(label).trim().replace(/[\[\]]/g, '');
    if (!s) return null;

    // Formato 1: "36-2026" o "36/2026" (Semana-Año)
    let m = s.match(/^(\d{1,2})[-\/](\d{4})$/);
    if (m) {
      const w = parseInt(m[1], 10);
      const y = parseInt(m[2], 10);
      if (w >= 1 && w <= 53 && y >= 2020 && y <= 2040) {
        return { week: w, year: y, key: `${y}-${w}` };
      }
    }

    // Formato 2: "2026-36" o "2026/36" (Año-Semana)
    m = s.match(/^(\d{4})[-\/](\d{1,2})$/);
    if (m) {
      const y = parseInt(m[1], 10);
      const w = parseInt(m[2], 10);
      if (w >= 1 && w <= 53 && y >= 2020 && y <= 2040) {
        return { week: w, year: y, key: `${y}-${w}` };
      }
    }

    // Formato 3: "S36", "Sem 36", "Semana 36", "SEM 36"
    m = s.match(/^(?:SEM(?:ANA)?|S)\s*(\d{1,2})$/i);
    if (m) {
      const w = parseInt(m[1], 10);
      if (w >= 1 && w <= 53) {
        return { week: w, year: defaultYear, key: `${defaultYear}-${w}` };
      }
    }

    // Formato 4: Solo número "36" (1 a 53)
    if (/^\d{1,2}$/.test(s)) {
      const w = parseInt(s, 10);
      if (w >= 1 && w <= 53) {
        return { week: w, year: defaultYear, key: `${defaultYear}-${w}` };
      }
    }

    return null;
  }

  // Parser dinámico y resiliente de la hoja DIVISION
  function parseDivisionSheet(rawValues) {
    if (!rawValues || rawValues.length < 20) return null;
    const divData = { Secos: {}, Frescos: {} };

    // Función auxiliar para parsear una sub-tabla por bloques de procesos (Secos o Frescos)
    function parseSubTable(startR, endR) {
      let headerRowIdx = -1;
      let firstDataRowIdx = -1;
      let codeCols = [];

      for (let r = startR; r <= Math.min(endR, rawValues.length - 1); r++) {
        const row = rawValues[r] || [];
        const found = [];
        for (let c = 0; c < row.length; c++) {
          const val = String(row[c] || '').trim().toUpperCase();
          if (/^J\d{2}$/.test(val)) {
            found.push(c);
          }
        }
        if (found.length >= 2 || (found.length >= 1 && firstDataRowIdx === -1)) {
          firstDataRowIdx = r;
          codeCols = found;
          // Buscar fila de cabecera de semanas inmediatamente arriba (r-1, r-2, r-3)
          for (let hr = r - 1; hr >= Math.max(0, r - 3); hr--) {
            const hRow = rawValues[hr] || [];
            let wCount = 0;
            for (let c = 0; c < hRow.length; c++) {
              if (parseWeekLabel(hRow[c])) wCount++;
            }
            if (wCount >= 2) {
              headerRowIdx = hr;
              break;
            }
          }
          break;
        }
      }

      if (headerRowIdx === -1 || firstDataRowIdx === -1 || codeCols.length === 0) {
        return null;
      }

      const headerRow = rawValues[headerRowIdx] || [];
      const colRec = codeCols[0];
      const colDesp = codeCols.length > 1 ? codeCols[1] : 9999;
      const colInv = codeCols.length > 2 ? codeCols[2] : 9999;

      const recWeeks = [];
      const despWeeks = [];
      const invWeeks = [];

      // Escanear dinámicamente todas las columnas de la fila de cabeceras
      for (let c = 0; c < headerRow.length; c++) {
        const p = parseWeekLabel(headerRow[c]);
        if (!p) continue;

        if (c > colRec && c < colDesp) {
          recWeeks.push({ col: c, key: p.key });
        } else if (c > colDesp && c < colInv) {
          despWeeks.push({ col: c, key: p.key });
        } else if (c > colInv && c < colInv + 25) {
          invWeeks.push({ col: c, key: p.key });
        }
      }

      const subData = {};

      for (let r = firstDataRowIdx; r <= Math.min(endR, rawValues.length - 1); r++) {
        const row = rawValues[r] || [];

        const codeR = String(row[colRec] || '').trim().toUpperCase();
        const codeD = colDesp < 9999 ? String(row[colDesp] || '').trim().toUpperCase() : '';
        const codeI = colInv < 9999 ? String(row[colInv] || '').trim().toUpperCase() : '';

        // Detener si llegamos al final de la sub-tabla (fila de Total general o encabezado Cajas)
        if (codeR === 'TOTAL' && (codeD === 'TOTAL' || codeD === '') && (codeI === 'TOTAL' || codeI === '')) {
          break;
        }
        if (codeR.includes('CAJAS') || codeD.includes('CAJAS') || codeI.includes('CAJAS')) {
          break;
        }

        // Código Recibo
        if (/^J\d{2}$/.test(codeR)) {
          if (!subData[codeR]) subData[codeR] = { recibo: {}, despacho: {}, inventario: {} };
          recWeeks.forEach(w => {
            const raw = String(row[w.col] !== undefined && row[w.col] !== null ? row[w.col] : '').replace(/,/g, '').trim();
            const val = parseFloat(raw);
            if (!isNaN(val)) subData[codeR].recibo[w.key] = val;
          });
        }

        // Código Despacho
        if (colDesp < 9999 && /^J\d{2}$/.test(codeD)) {
          if (!subData[codeD]) subData[codeD] = { recibo: {}, despacho: {}, inventario: {} };
          despWeeks.forEach(w => {
            const raw = String(row[w.col] !== undefined && row[w.col] !== null ? row[w.col] : '').replace(/,/g, '').trim();
            const val = parseFloat(raw);
            if (!isNaN(val)) subData[codeD].despacho[w.key] = val;
          });
        }

        // Código Inventario
        if (colInv < 9999 && /^J\d{2}$/.test(codeI)) {
          if (!subData[codeI]) subData[codeI] = { recibo: {}, despacho: {}, inventario: {} };
          invWeeks.forEach(w => {
            const raw = String(row[w.col] !== undefined && row[w.col] !== null ? row[w.col] : '').replace(/,/g, '').trim();
            const val = parseFloat(raw);
            if (!isNaN(val)) subData[codeI].inventario[w.key] = val;
          });
        }
      }

      return subData;
    }

    // Secos (filas 15 a 31 aprox, se detiene estrictamente antes de Frescos)
    const secosData = parseSubTable(15, 31);
    if (secosData) divData.Secos = secosData;

    // Frescos (filas 36 a 48 aprox)
    const frescosData = parseSubTable(36, 48);
    if (frescosData) divData.Frescos = frescosData;

    return divData;
  }

  // ══════════════════════════════════════════════
  // PARSER DE LA HOJA BASES (Agrupación directa por División y Semana)
  // ══════════════════════════════════════════════
  function parseBasesSheet(rawInput) {
    if (!rawInput) return null;
    const rawValues = Array.isArray(rawInput) ? rawInput : (rawInput.rawValues || rawInput.rows || []);
    if (!rawValues || rawValues.length < 2) return null;

    // 1. Identificar columnas dinámicamente
    let headerRowIdx = -1;
    let colYear = -1, colProc = -1, colWeek = -1, colCd = -1, colDiv = -1, colCajas = -1, colSemAno = -1;

    for (let r = 0; r < Math.min(6, rawValues.length); r++) {
      const row = rawValues[r] || [];
      for (let c = 0; c < row.length; c++) {
        const h = String(row[c] || '').trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const cleanH = h.replace(/[\s_\-]/g, '');
        if (cleanH === 'ANO' || cleanH === 'YEAR' || cleanH === 'ANIO') colYear = c;
        else if ((cleanH.includes('SEM') && (cleanH.includes('ANO') || cleanH.includes('ANIO') || cleanH.includes('YEAR'))) || cleanH === 'SEMANO' || cleanH === 'SEMANAANO') colSemAno = c;
        else if (cleanH === 'SEMANA' || cleanH === 'WEEK' || cleanH === 'SEM') colWeek = c;
        else if (cleanH === 'CD' || cleanH === 'CENTRO' || cleanH === 'LOCAL') colCd = c;
        else if (cleanH.includes('DIVISION') || cleanH === 'DIV') colDiv = c;
        else if (cleanH.includes('CAJA') || cleanH === 'QTY' || cleanH === 'CANTIDAD') colCajas = c;
      }
      if (colProc === -1) {
        for (let c = 0; c < row.length; c++) {
          const h = String(row[c] || '').trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const cleanH = h.replace(/[\s_\-]/g, '');
          if (cleanH === 'PROCESO' || cleanH === 'PROCESS' || cleanH === 'OPERACION') colProc = c;
        }
      }
      if (colProc !== -1 && colWeek !== -1 && colDiv !== -1 && colCajas !== -1) {
        headerRowIdx = r;
        break;
      }
    }

    // Fallbacks si las cabeceras coinciden con el orden clásico A1:J
    if (headerRowIdx === -1) {
      headerRowIdx = 0;
      colYear = 0;
      colProc = 1;
      colWeek = 2;
      colCd = 4;
      colDiv = 6;
      colCajas = 7;
      colSemAno = 9;
    }

    const basesData = { Secos: {}, Frescos: {} };

    // 2. Recorrer y agregar todas las filas transaccionales
    for (let r = headerRowIdx + 1; r < rawValues.length; r++) {
      const row = rawValues[r] || [];
      if (!row || row.length === 0) continue;

      // CD: 655 = Secos, 676 = Frescos
      const cdRaw = String(row[colCd] !== undefined ? row[colCd] : '').trim().toLowerCase();
      let prefix = null;
      if (cdRaw === '655' || cdRaw.includes('655') || cdRaw.includes('seco')) {
        prefix = 'Secos';
      } else if (cdRaw === '676' || cdRaw.includes('676') || cdRaw.includes('fresco')) {
        prefix = 'Frescos';
      }
      if (!prefix) continue;

      // Proceso: RECIBO, DESPACHO, INVENTARIO
      const procRaw = String(row[colProc] || '').trim().toUpperCase();
      let proc = null;
      if (procRaw.includes('RECIB') || procRaw.includes('ENTRAD') || procRaw.includes('RECEPC')) proc = 'recibo';
      else if (procRaw.includes('DESPACH') || procRaw.includes('SALID')) proc = 'despacho';
      else if (procRaw.includes('INVENT') || procRaw.includes('STOCK')) proc = 'inventario';
      if (!proc) continue;

      // Código de División: J01, J02, J03, etc.
      const divRaw = String(row[colDiv] || '').trim().toUpperCase();
      const divMatch = divRaw.match(/J0?([1-9]|1[0-2])\b/i);
      if (!divMatch) continue;
      const div = 'J' + divMatch[1].padStart(2, '0');

      // Obtener clave de semana (año-semana)
      let weekKey = null;
      if (colSemAno !== -1 && row[colSemAno]) {
        const p = parseWeekLabel(row[colSemAno]);
        if (p) weekKey = p.key;
      }
      if (!weekKey) {
        const w = parseInt(row[colWeek], 10);
        const y = parseInt(row[colYear], 10) || 2026;
        if (!isNaN(w) && w >= 1 && w <= 53) {
          weekKey = `${y}-${w}`;
        }
      }
      if (!weekKey) continue;

      // Cantidad de cajas
      const cajasVal = cleanNumber(row[colCajas]);
      if (cajasVal === 0) continue;

      if (!basesData[prefix][div]) {
        basesData[prefix][div] = { recibo: {}, despacho: {}, inventario: {} };
      }
      if (!basesData[prefix][div][proc][weekKey]) {
        basesData[prefix][div][proc][weekKey] = 0;
      }
      basesData[prefix][div][proc][weekKey] += cajasVal;
    }

    return basesData;
  }

  // ══════════════════════════════════════════════
  // ══════════════════════════════════════════════
  // APARTADO DE DIVISIONES: FILTRADO MULTI-SELECCIÓN & INTERACTIVIDAD
  // ══════════════════════════════════════════════
  function updateDivisionUI() {
    const count = selectedDivisions.size;
    const isFiltering = count > 0;
    const isAll = count === 12;

    // 1. Actualizar estado visual de las 12 tarjetas de división
    document.querySelectorAll('.division-card').forEach(card => {
      const cardCode = card.dataset.code;
      if (isFiltering && !isAll) {
        if (selectedDivisions.has(cardCode)) {
          card.classList.add('active-selected');
          card.classList.remove('dimmed');
        } else {
          card.classList.remove('active-selected');
          card.classList.add('dimmed');
        }
      } else if (isAll) {
        card.classList.add('active-selected');
        card.classList.remove('dimmed');
      } else {
        card.classList.remove('active-selected', 'dimmed');
      }
    });

    // 2. Actualizar indicador y badge en el encabezado
    const indicator = document.getElementById('activeDivisionIndicator');
    const nameEl = document.getElementById('activeDivName');
    const badgeEl = document.getElementById('divTotalBadge');
    const btnClear = document.getElementById('btnClearDivisionFilter');

    if (badgeEl) {
      if (isFiltering && !isAll) {
        badgeEl.textContent = `${count} de 12 Seleccionadas`;
        badgeEl.style.background = '#2563eb';
        badgeEl.style.color = '#ffffff';
      } else if (isAll) {
        badgeEl.textContent = '12 de 12 Seleccionadas (Total)';
        badgeEl.style.background = '#059669';
        badgeEl.style.color = '#ffffff';
      } else {
        badgeEl.textContent = '12 Divisiones (4 Filas × 3 Columnas)';
        badgeEl.style.background = '#e0e7ff';
        badgeEl.style.color = '#3730a3';
      }
    }

    if (indicator && nameEl) {
      if (isFiltering) {
        indicator.style.display = 'inline-flex';
        const sortedCodes = Array.from(selectedDivisions).sort();
        if (isAll) {
          nameEl.textContent = 'Todas las divisiones (12)';
        } else if (sortedCodes.length === 1) {
          const c = sortedCodes[0];
          nameEl.textContent = `${c} · ${DIVISION_NAMES[c] || ''}`;
        } else {
          nameEl.textContent = `${sortedCodes.length} divisiones (${sortedCodes.join(', ')})`;
        }
        if (btnClear) {
          btnClear.innerHTML = `<i class="fa-solid fa-xmark"></i> Quitar filtros (${sortedCodes.length})`;
        }
      } else {
        indicator.style.display = 'none';
      }
    }
  }

  window.toggleDivisionFilter = function (code) {
    if (!code) {
      selectedDivisions.clear();
    } else {
      const wasEmpty = selectedDivisions.size === 0;
      if (selectedDivisions.has(code)) {
        selectedDivisions.delete(code);
      } else {
        selectedDivisions.add(code);
        // Si es la primera división que se selecciona, cambiar suavemente al tab de su CD principal
        if (wasEmpty) {
          const primaryCd = DIVISION_PRIMARY_CD[code] || 'secos';
          const targetTab = primaryCd === 'frescos' ? 'tab-frescos' : 'tab-secos';
          const targetBtn = document.querySelector(`.glass-tab-btn[data-target="${targetTab}"]`);
          if (targetBtn && !targetBtn.classList.contains('active')) {
            targetBtn.click();
          }
        }
      }
    }
    updateDivisionUI();
    renderAll();
  };

  window.clearDivisionFilter = function () {
    selectedDivisions.clear();
    updateDivisionUI();
    renderAll();
  };

  // Clic en tarjeta de división: activa/desactiva multi-selección SIN saltos ni redirecciones
  document.querySelectorAll('.division-card').forEach(card => {
    card.addEventListener('click', () => {
      const code = card.dataset.code;
      window.toggleDivisionFilter(code);
    });
  });

  // Botón para limpiar filtro desde el encabezado
  document.getElementById('btnClearDivisionFilter')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.clearDivisionFilter();
  });

  // Botón para seleccionar todas las divisiones corporativas
  document.getElementById('btnSelectAllDivisions')?.addEventListener('click', () => {
    Object.keys(DIVISION_NAMES).forEach(c => selectedDivisions.add(c));
    updateDivisionUI();
    renderAll();
  });

  // 3. Botón de colapso/expansión de la grilla de divisiones
  document.getElementById('btnToggleDivisions')?.addEventListener('click', () => {
    const grid = document.getElementById('divisionsGrid');
    const icon = document.getElementById('iconToggleDivisions');
    if (!grid || !icon) return;
    const isClosed = grid.style.display === 'none';
    grid.style.display = isClosed ? 'grid' : 'none';
    icon.className = isClosed ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down';
  });

  // ══════════════════════════════════════════════
  // ESTADOS Y CONTROLES DE KPI Y GRANULARIDAD (SEMANAL / MENSUAL)
  // ══════════════════════════════════════════════
  let kpiMode = 'periodo'; // 'periodo' | 'semana'
  let kpiModeMonth = 'periodo'; // 'periodo' | 'mes'
  let timeGranularity = 'week'; // 'week' | 'month'
  const selectedMonths = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const selectedWeeklyMonths = new Set(); // Meses específicos filtrados en modo semanal
  const excludedWeeks = new Set(); // Semanas excluidas manualmente por el usuario (ej. S53)
  let currentCandidateWeeksMeta = new Map(); // week -> { monthIdx, hasDataOrPlan, isFuture }
  let availableDataMonths = [];

  // Toggle KPI Semanal
  document.getElementById('btnKpiPeriodo')?.addEventListener('click', () => {
    kpiMode = 'periodo';
    document.getElementById('btnKpiPeriodo').classList.add('kpi-mode-active');
    document.getElementById('btnKpiSemana').classList.remove('kpi-mode-active');
    renderAll();
  });
  document.getElementById('btnKpiSemana')?.addEventListener('click', () => {
    kpiMode = 'semana';
    document.getElementById('btnKpiSemana').classList.add('kpi-mode-active');
    document.getElementById('btnKpiPeriodo').classList.remove('kpi-mode-active');
    renderAll();
  });

  // Toggle KPI Mensual
  document.getElementById('btnKpiPeriodoMonth')?.addEventListener('click', () => {
    kpiModeMonth = 'periodo';
    document.getElementById('btnKpiPeriodoMonth').classList.add('kpi-mode-active');
    document.getElementById('btnKpiSemanaMonth').classList.remove('kpi-mode-active');
    renderAll();
  });
  document.getElementById('btnKpiSemanaMonth')?.addEventListener('click', () => {
    kpiModeMonth = 'mes';
    document.getElementById('btnKpiSemanaMonth').classList.add('kpi-mode-active');
    document.getElementById('btnKpiPeriodoMonth').classList.remove('kpi-mode-active');
    renderAll();
  });

  // Toggle Granularidad Semanal / Mensual
  function setGranularity(mode) {
    timeGranularity = mode;
    const isM = mode === 'month';
    document.getElementById('btnGranularityWeek')?.classList.toggle('active', !isM);
    document.getElementById('btnGranularityMonth')?.classList.toggle('active', isM);

    const weekGrp = document.getElementById('weeklyFilterGroup');
    const monthGrp = document.getElementById('monthlyFilterGroup');
    const monthSelector = document.getElementById('monthSelectorContainer');
    const weekSelector = document.getElementById('weekSelectorContainer');

    if (weekGrp) weekGrp.style.display = isM ? 'none' : 'flex';
    if (monthGrp) monthGrp.style.display = isM ? 'flex' : 'none';
    if (monthSelector) monthSelector.style.display = 'block'; // Siempre visible en semanal y mensual
    if (weekSelector) weekSelector.style.display = isM ? 'none' : 'block';

    // Actualizar encabezados del selector de meses
    const selTitleText = document.getElementById('monthSelectorTitleText');
    const selHint = document.getElementById('monthSelectorHint');
    const quickActions = document.getElementById('weeklyMonthQuickActions');

    if (selTitleText) selTitleText.textContent = isM ? 'Selector de Meses a Graficar:' : 'Filtrar Semanas por Mes:';
    if (selHint) selHint.textContent = isM ? 'Haz clic en cualquier mes para agregarlo o quitarlo del análisis.' : 'Haz clic en un mes para ver sus semanas (cerradas y proyectadas) o usa "Semanas Rodantes".';
    if (quickActions) quickActions.style.display = isM ? 'none' : 'flex';

    // Subtítulos informativos
    const subSecos = document.getElementById('subtitleSecos');
    const subFrescos = document.getElementById('subtitleFrescos');
    if (subSecos) subSecos.textContent = isM ? 'Comparativa Evolutiva Mensual (2025 vs 2026) + Planes' : 'Comparativa Evolutiva Semanal (2025 vs 2026) + Planes';
    if (subFrescos) subFrescos.textContent = isM ? 'Comparativa Evolutiva Mensual (2025 vs 2026) + Planes' : 'Comparativa Evolutiva Semanal (2025 vs 2026) + Planes';

    // Badges en tarjetas de gráficos
    const badgeTextReciboDesp = isM ? 'Cajas / Mes' : 'Cajas / Semana';
    const badgeTextInv = isM ? 'Stock Cierre de Mes' : 'Stock en Cajas';
    ['Secos', 'Frescos'].forEach(p => {
      const bR = document.getElementById(`badge${p}Recibo`);
      const bD = document.getElementById(`badge${p}Despacho`);
      const bI = document.getElementById(`badge${p}Inventario`);
      if (bR) bR.textContent = badgeTextReciboDesp;
      if (bD) bD.textContent = badgeTextReciboDesp;
      if (bI) bI.textContent = badgeTextInv;
    });

    updateMonthPillsUI();
    renderAll();
  }

  document.getElementById('btnGranularityWeek')?.addEventListener('click', () => setGranularity('week'));
  document.getElementById('btnGranularityMonth')?.addEventListener('click', () => setGranularity('month'));

  // Acciones rápidas del selector en modo semanal
  document.getElementById('btnQuickCurrentMonth')?.addEventListener('click', () => {
    const curM = availableDataMonths.length > 0 ? availableDataMonths[availableDataMonths.length - 1] : 9; // Octubre
    selectedWeeklyMonths.clear();
    selectedWeeklyMonths.add(curM);
    showToast(`Mostrando semanas de ${MONTH_NAMES_FULL[curM]}`, 'info', 1800);
    updateMonthPillsUI();
    renderAll();
  });

  document.getElementById('btnResetRollingWeeks')?.addEventListener('click', () => {
    selectedWeeklyMonths.clear();
    showToast('Restablecido a rango de semanas rodantes', 'info', 1800);
    updateMonthPillsUI();
    renderAll();
  });

  // Acciones rápidas del selector individual de semanas
  document.getElementById('btnSelectAllWeeks')?.addEventListener('click', () => {
    excludedWeeks.clear();
    showToast('Mostrando todas las semanas del rango', 'info', 1800);
    renderAll();
  });

  document.getElementById('btnHideEmptyWeeks')?.addEventListener('click', () => {
    const emptyWeeks = [];
    currentCandidateWeeksMeta.forEach((meta, w) => {
      if (!meta.hasDataOrPlan) emptyWeeks.push(w);
    });
    if (emptyWeeks.length === 0) {
      showToast('No hay semanas vacías en el rango actual', 'info', 1800);
      return;
    }
    const candidateCount = currentCandidateWeeksMeta.size;
    if (emptyWeeks.length >= candidateCount) {
      showToast('Debe quedar al menos una semana visible', 'info', 2000);
      return;
    }
    emptyWeeks.forEach(w => excludedWeeks.add(w));
    showToast(`Ocultadas ${emptyWeeks.length} semana(s) sin datos ni plan`, 'info', 2000);
    renderAll();
  });

  // Presets de Meses (Modo Mensual)
  document.getElementById('monthsPresetFilter')?.addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === 'all') {
      selectedMonths.clear();
      for (let i = 0; i < 12; i++) selectedMonths.add(i);
    } else if (val === 'ytd') {
      selectedMonths.clear();
      if (availableDataMonths.length > 0) {
        availableDataMonths.forEach(m => selectedMonths.add(m));
      } else {
        for (let i = 0; i < 12; i++) selectedMonths.add(i);
      }
    } else if (val === 'last6') {
      selectedMonths.clear();
      const list = availableDataMonths.length > 0 ? availableDataMonths : [0, 1, 2, 3, 4, 5, 6, 7];
      const start = Math.max(0, list.length - 6);
      list.slice(start).forEach(m => selectedMonths.add(m));
    } else if (val === 'last3') {
      selectedMonths.clear();
      const list = availableDataMonths.length > 0 ? availableDataMonths : [0, 1, 2, 3, 4, 5, 6, 7];
      const start = Math.max(0, list.length - 3);
      list.slice(start).forEach(m => selectedMonths.add(m));
    }
    updateMonthPillsUI();
    renderAll();
  });

  document.getElementById('btnSelectAllMonths')?.addEventListener('click', () => {
    selectedMonths.clear();
    for (let i = 0; i < 12; i++) selectedMonths.add(i);
    const sel = document.getElementById('monthsPresetFilter');
    if (sel) sel.value = 'all';
    updateMonthPillsUI();
    renderAll();
  });

  document.getElementById('btnSelectDataMonths')?.addEventListener('click', () => {
    selectedMonths.clear();
    if (availableDataMonths.length > 0) {
      availableDataMonths.forEach(m => selectedMonths.add(m));
    } else {
      for (let i = 0; i < 12; i++) selectedMonths.add(i);
    }
    const sel = document.getElementById('monthsPresetFilter');
    if (sel) sel.value = 'ytd';
    updateMonthPillsUI();
    renderAll();
  });

  document.getElementById('toggleDataLabelsMonth')?.addEventListener('change', renderAll);

  function updateMonthPillsUI() {
    const wrap = document.getElementById('monthPillsWrap');
    if (!wrap) return;
    wrap.innerHTML = '';

    const isMonthMode = timeGranularity === 'month';

    for (let m = 0; m < 12; m++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'month-pill-btn';

      const isDataMonth = availableDataMonths.includes(m);
      if (isDataMonth) btn.classList.add('has-data');
      else btn.classList.add('future-month');

      if (isMonthMode) {
        if (selectedMonths.has(m)) btn.classList.add('active');
      } else {
        if (selectedWeeklyMonths.has(m)) btn.classList.add('active');
      }

      btn.textContent = MONTH_NAMES_SHORT[m];
      btn.title = `${MONTH_NAMES_FULL[m]} · ${isDataMonth ? 'Con datos cerrados' : 'Sin datos cerrados'}`;

      btn.addEventListener('click', () => {
        if (isMonthMode) {
          if (selectedMonths.has(m)) {
            if (selectedMonths.size > 1) {
              selectedMonths.delete(m);
            } else {
              showToast('Debes mantener al menos un mes seleccionado', 'info', 2000);
              return;
            }
          } else {
            selectedMonths.add(m);
          }
          const presetSel = document.getElementById('monthsPresetFilter');
          if (presetSel) presetSel.value = 'custom';
        } else {
          // Modo Semanal:
          if (selectedWeeklyMonths.has(m)) {
            selectedWeeklyMonths.delete(m);
            if (selectedWeeklyMonths.size === 0) {
              showToast('Restablecido a rango de semanas rodantes', 'info', 1800);
            }
          } else {
            selectedWeeklyMonths.clear();
            selectedWeeklyMonths.add(m);
            showToast(`Filtrando semanas de ${MONTH_NAMES_FULL[m]}`, 'info', 1800);
          }
        }
        updateMonthPillsUI();
        renderAll();
      });
      wrap.appendChild(btn);
    }

    const badge = document.getElementById('monthCountBadge');
    if (badge) {
      if (isMonthMode) {
        badge.textContent = `${selectedMonths.size} Mes${selectedMonths.size === 1 ? '' : 'es'} seleccionado${selectedMonths.size === 1 ? '' : 's'}`;
        badge.style.background = '#e0e7ff';
        badge.style.color = '#3730a3';
      } else {
        if (selectedWeeklyMonths.size > 0) {
          const mNames = Array.from(selectedWeeklyMonths).map(m => MONTH_NAMES_SHORT[m]).join(', ');
          badge.textContent = `Mes: ${mNames} (Filtrando semanas)`;
          badge.style.background = '#2563eb';
          badge.style.color = '#ffffff';
        } else {
          badge.textContent = 'Semanas rodantes';
          badge.style.background = '#e0e7ff';
          badge.style.color = '#3730a3';
        }
      }
    }
  }

  function updateWeekPillsUI() {
    const wrap = document.getElementById('weekPillsWrap');
    if (!wrap) return;
    wrap.innerHTML = '';

    const candidateList = Array.from(currentCandidateWeeksMeta.keys()).sort((a, b) => a - b);
    let activeCount = 0;

    candidateList.forEach(w => {
      const meta = currentCandidateWeeksMeta.get(w) || {};
      const isActive = !excludedWeeks.has(w);
      if (isActive) activeCount++;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'month-pill-btn';
      if (meta.hasDataOrPlan) btn.classList.add('has-data');
      else btn.classList.add('future-month');
      if (isActive) btn.classList.add('active');
      else btn.style.opacity = '0.45';

      const mShort = MONTH_NAMES_SHORT[meta.monthIdx] || '';
      btn.textContent = mShort ? `S${w} (${mShort})` : `S${w}`;
      btn.title = isActive
        ? `Semana ${w} (${mShort}) · Clic para ocultar de gráficos, KPIs y tablas`
        : `Semana ${w} (${mShort}) oculta · Clic para volver a mostrar`;

      btn.addEventListener('click', () => {
        if (excludedWeeks.has(w)) {
          excludedWeeks.delete(w);
        } else {
          const remaining = candidateList.filter(cw => cw !== w && !excludedWeeks.has(cw));
          if (remaining.length === 0) {
            showToast('Debes mantener al menos una semana visible', 'info', 2000);
            return;
          }
          excludedWeeks.add(w);
        }
        renderAll();
      });

      wrap.appendChild(btn);
    });

    const badge = document.getElementById('weekCountBadge');
    if (badge) {
      if (candidateList.length === 0) {
        badge.textContent = 'Sin semanas';
        badge.style.background = '#e0e7ff';
        badge.style.color = '#3730a3';
      } else if (activeCount === candidateList.length) {
        badge.textContent = `${activeCount} semana${activeCount === 1 ? '' : 's'} activa${activeCount === 1 ? '' : 's'}`;
        badge.style.background = '#e0e7ff';
        badge.style.color = '#3730a3';
      } else {
        badge.textContent = `${activeCount} de ${candidateList.length} semanas`;
        badge.style.background = '#2563eb';
        badge.style.color = '#ffffff';
      }
    }
  }

  function renderAll() {
    if (!window.dataFrescos || !window.dataSecos) return;
    const numWeeks = document.getElementById('weeksFilter')?.value || 'current_plus_month';
    const showLabelsWeek = document.getElementById('toggleDataLabels')?.checked ?? true;
    const showLabelsMonth = document.getElementById('toggleDataLabelsMonth')?.checked ?? true;
    const showLabels = timeGranularity === 'month' ? showLabelsMonth : showLabelsWeek;
    const includeFuture = document.getElementById('toggleFutureWeeks')?.checked ?? true;

    if (timeGranularity === 'month') {
      renderSectionMonth('Frescos', window.dataFrescos, resolveColumns(window.dataFrescos.headers, window.dataFrescos.rows), showLabels);
      renderSectionMonth('Secos', window.dataSecos, resolveColumns(window.dataSecos.headers, window.dataSecos.rows), showLabels);
    } else {
      currentCandidateWeeksMeta = new Map();
      renderSectionWeek('Frescos', window.dataFrescos, resolveColumns(window.dataFrescos.headers, window.dataFrescos.rows), numWeeks, showLabels, includeFuture);
      renderSectionWeek('Secos', window.dataSecos, resolveColumns(window.dataSecos.headers, window.dataSecos.rows), numWeeks, showLabels, includeFuture);
      updateWeekPillsUI();
    }
  }

  // ══════════════════════════════════════════════
  // DYNAMIC COLUMN RESOLUTION
  // ══════════════════════════════════════════════
  function resolveColumns(headers, rows) {
    const find = (keywords) => {
      // 1. Match exacto
      for (const h of headers) {
        const clean = h.trim().toUpperCase();
        for (const kw of keywords) {
          if (clean === kw) return h;
        }
      }
      // 2. Match parcial
      for (const h of headers) {
        const clean = h.trim().toUpperCase();
        for (const kw of keywords) {
          if (clean.includes(kw)) return h;
        }
      }
      return null;
    };

    // Detectar columna de fecha en base al contenido [X-YYYY]
    let timeCol = null;
    if (rows && rows.length > 0) {
      for (const h of headers) {
        for (let i = 0; i < Math.min(5, rows.length); i++) {
          const val = String(rows[i][h] || '');
          if (/^\[?\d{1,2}-\d{4}\]?$/.test(val.trim())) {
            timeCol = h;
            break;
          }
        }
        if (timeCol) break;
      }
    }
    if (!timeCol) timeCol = find(['SEMANA', 'SEMANA2', 'SEMAÑO']) || headers[0];

    const recibo = find(['RECIBO']);
    const despacho = find(['DESPACHO']);
    const inventario = find(['INVENTARIO ACT']) || find(['INVENTARIO']);
    const planRecibo = find(['PLAN RECIBO', 'PLAN_RECIBO']);
    const planDespacho = find(['PLAN DESPACHO', 'PLAN_DESPACHO']);
    const planInv = find(['PLAN INV', 'PLAN_INV', 'PLAN INVENTARIO']);

    return { timeCol, recibo, despacho, inventario, planRecibo, planDespacho, planInv };
  }

  // ══════════════════════════════════════════════
  // CORE PROCESSING & SECTION RENDERER (SEMANAL)
  // ══════════════════════════════════════════════

  function renderSectionWeek(prefix, data, cols, filterValue, showLabels, includeFuture = true) {
    if (!data.rows || data.rows.length === 0) return;

    // Determinar si hay filtro de división activo
    const countDivs = selectedDivisions.size;
    const isFilteringDivisions = countDivs > 0 && countDivs < 12;

    // Banner de división en este tab
    const bannerEl = document.getElementById(`divFilterBanner${prefix}`);
    if (bannerEl) {
      if (isFilteringDivisions) {
        bannerEl.style.display = 'flex';
        const sortedCodes = Array.from(selectedDivisions).sort();
        const pillsHtml = sortedCodes.map(c => `
          <span class="filter-pill-tag">
            <strong>${c}</strong> <span style="opacity:0.9;">${DIVISION_NAMES[c] || ''}</span>
            <i class="fa-solid fa-xmark remove-div-pill" data-code="${c}" title="Deseleccionar ${c}"></i>
          </span>
        `).join('');

        bannerEl.innerHTML = `
          <div class="banner-text" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:6px; font-weight:700;">
              <i class="fa-solid fa-filter text-primary"></i>
              <span>Filtrando ${countDivs} ${countDivs === 1 ? 'división' : 'divisiones'} en CD ${prefix.toUpperCase()}:</span>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
              ${pillsHtml}
            </div>
          </div>
          <button class="btn-clear-banner" data-tp-action="clear-div-filter">
            <i class="fa-solid fa-xmark"></i> Quitar filtros (${countDivs})
          </button>
        `;

        bannerEl.querySelectorAll('.remove-div-pill').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            window.toggleDivisionFilter(btn.dataset.code);
          });
        });
      } else {
        bannerEl.style.display = 'none';
        bannerEl.innerHTML = '';
      }
    }

    // Participación acumulada de las divisiones seleccionadas en este CD (para plan y fallback)
    let combinedShare = 1;
    if (isFilteringDivisions) {
      combinedShare = 0;
      selectedDivisions.forEach(code => {
        combinedShare += (DIVISION_SHARE[prefix]?.[code] || 0);
      });
    }

    // 1. Extraer y estructurar datos
    const allParsed = [];
    data.rows.forEach(row => {
      const label = row[cols.timeCol];
      if (!label) return;
      const parsed = parseWeekLabel(label);
      if (!parsed || isNaN(parsed.week) || isNaN(parsed.year)) return;

      const weekKey = `${parsed.year}-${parsed.week}`;
      const baseRec = parseFloat(row[cols.recibo]) || 0;
      const baseDesp = parseFloat(row[cols.despacho]) || 0;
      const baseInv = parseFloat(row[cols.inventario]) || 0;
      const basePlanRec = parseFloat(row[cols.planRecibo]) || 0;
      const basePlanDesp = parseFloat(row[cols.planDespacho]) || 0;
      const basePlanInv = parseFloat(row[cols.planInv]) || 0;

      let rRec = baseRec;
      let rDesp = baseDesp;
      let rInv = baseInv;
      let pRec = basePlanRec;
      let pDesp = basePlanDesp;
      let pInv = basePlanInv;

      if (isFilteringDivisions) {
        let sumRec = 0;
        let sumDesp = 0;
        let sumInv = 0;

        selectedDivisions.forEach(code => {
          const vRec = getDivVal(prefix, code, 'recibo', weekKey, null);
          const vDesp = getDivVal(prefix, code, 'despacho', weekKey, null);
          const vInv = getDivVal(prefix, code, 'inventario', weekKey, null);

          const hasDataSource = !!(window.parsedBasesData || window.parsedDivisionData);
          const divShare = DIVISION_SHARE[prefix]?.[code] || 0;

          sumRec += (vRec > 0 || hasDataSource) ? vRec : (baseRec * divShare);
          sumDesp += (vDesp > 0 || hasDataSource) ? vDesp : (baseDesp * divShare);
          sumInv += (vInv > 0 || hasDataSource) ? vInv : (baseInv * divShare);
        });

        rRec = sumRec;
        rDesp = sumDesp;
        rInv = sumInv;
        pRec = basePlanRec * combinedShare;
        pDesp = basePlanDesp * combinedShare;
        pInv = basePlanInv * combinedShare;
      }

      allParsed.push({
        label,
        week: parsed.week,
        year: parsed.year,
        recibo: rRec,
        despacho: rDesp,
        inventario: rInv,
        planRecibo: pRec,
        planDespacho: pDesp,
        planInv: pInv
      });
    });

    if (allParsed.length === 0) return;

    // 2. Determinar año actual (el más reciente con data)
    const currentYear = Math.max(...allParsed.map(r => r.year));
    const prevYear = currentYear - 1;

    // 3. Encontrar última semana con movimientos reales en el año actual
    const currentYearRows = allParsed
      .filter(r => r.year === currentYear)
      .sort((a, b) => a.week - b.week);

    let lastDataWeek = 0;
    for (let i = currentYearRows.length - 1; i >= 0; i--) {
      const r = currentYearRows[i];
      if (r.recibo > 0 || r.despacho > 0 || r.inventario > 0) {
        lastDataWeek = r.week;
        break;
      }
    }
    if (lastDataWeek === 0 && currentYearRows.length > 0) {
      lastDataWeek = currentYearRows[currentYearRows.length - 1].week;
    }

    // Identificar meses con datos reales (cerrados) en el año actual para las pastillas
    const dataMonthsSet = new Set();
    currentYearRows.forEach(r => {
      if (r.week <= lastDataWeek && (r.recibo > 0 || r.despacho > 0 || r.inventario > 0)) {
        const m = getMonthForWeek(r.week, currentYear);
        dataMonthsSet.add(m);
      }
    });
    const dataMonths = Array.from(dataMonthsSet).sort((a, b) => a - b);
    if (dataMonths.length > 0 && availableDataMonths.length === 0) {
      availableDataMonths = dataMonths;
      updateMonthPillsUI();
    }

    // 4. Semanas a graficar (cerradas + proyección del mes o fija)
    const curMonth = getMonthForWeek(lastDataWeek, currentYear);
    let isProjectionActive = includeFuture;
    let baseFilter = filterValue;
    let projectionMode = 'month'; // 'month' (resto del mes) | '4' (4 semanas fijas)

    if (filterValue === 'current_plus_month') {
      baseFilter = 'current';
      isProjectionActive = true;
      projectionMode = 'month';
    } else if (filterValue === '4_plus_month') {
      baseFilter = '4';
      isProjectionActive = true;
      projectionMode = 'month';
    } else if (filterValue === '8_plus_month') {
      baseFilter = '8';
      isProjectionActive = true;
      projectionMode = 'month';
    } else if (filterValue === 'month_current') {
      baseFilter = 'month_current';
      isProjectionActive = true;
      projectionMode = 'month';
    } else if (filterValue === 'current_plus_4') {
      baseFilter = 'current';
      isProjectionActive = true;
      projectionMode = '4';
    } else if (filterValue === '4_plus_4') {
      baseFilter = '4';
      isProjectionActive = true;
      projectionMode = '4';
    } else if (filterValue === '8_plus_4') {
      baseFilter = '8';
      isProjectionActive = true;
      projectionMode = '4';
    }

    let closedWeeks = [];
    let futureWeeks = [];

    // CASO A: Meses específicos seleccionados interactivamente con las pastillas en la vista semanal
    if (selectedWeeklyMonths.size > 0) {
      const targetMonths = selectedWeeklyMonths;
      for (let w = 1; w <= 52; w++) {
        const mW = getMonthForWeek(w, currentYear);
        if (targetMonths.has(mW)) {
          if (w <= lastDataWeek) {
            closedWeeks.push(w);
          } else if (isProjectionActive) {
            futureWeeks.push(w);
          }
        }
      }
    } else if (baseFilter === 'month_current') {
      // CASO B: Ver mes actual completo (cerradas de curMonth + proyecciones del Plan del mismo mes)
      for (let w = 1; w <= 52; w++) {
        if (getMonthForWeek(w, currentYear) === curMonth) {
          if (w <= lastDataWeek) {
            closedWeeks.push(w);
          } else if (isProjectionActive) {
            futureWeeks.push(w);
          }
        }
      }
    } else {
      // CASO C: Rango rodante estándar por número de semanas
      if (baseFilter === 'all') {
        closedWeeks = currentYearRows
          .filter(r => r.recibo > 0 || r.despacho > 0 || r.inventario > 0)
          .map(r => r.week);
      } else if (baseFilter === 'current') {
        closedWeeks = [lastDataWeek];
      } else {
        const n = parseInt(baseFilter, 10) || 8;
        const startWeek = Math.max(1, lastDataWeek - n + 1);
        for (let w = startWeek; w <= lastDataWeek; w++) {
          closedWeeks.push(w);
        }
      }

      if (isProjectionActive) {
        if (projectionMode === 'month') {
          // Proyectadas del mes: agregar semanas futuras que pertenecen al MISMO mes en curso (curMonth)
          for (let w = lastDataWeek + 1; w <= 53; w++) {
            if (getMonthForWeek(w, currentYear) === curMonth) {
              futureWeeks.push(w);
            } else {
              // Si cambia de mes (ej. S45 pasa a Noviembre), nos detenemos para NO invadir el mes siguiente
              break;
            }
          }
        } else {
          // Proyección fija a 4 semanas futuras
          for (let i = 1; i <= 4; i++) {
            const nextW = lastDataWeek + i;
            if (nextW <= 52) {
              futureWeeks.push(nextW);
            }
          }
        }
      }
    }

    const candidateWeeks = [...closedWeeks, ...futureWeeks];
    if (candidateWeeks.length === 0) return;

    // 5. Mapeo de datos por año y semana
    const dataMap = {};
    allParsed.forEach(r => {
      dataMap[`${r.year}-${r.week}`] = r;
    });

    const get = (year, week, field) => {
      const key = `${year}-${week}`;
      return dataMap[key] ? dataMap[key][field] : 0;
    };

    // Registrar semanas candidatas para el selector interactivo (combinando Secos y Frescos)
    candidateWeeks.forEach(w => {
      const hasVal = (
        get(prevYear, w, 'recibo') > 0 ||
        get(prevYear, w, 'despacho') > 0 ||
        get(prevYear, w, 'inventario') > 0 ||
        get(currentYear, w, 'recibo') > 0 ||
        get(currentYear, w, 'despacho') > 0 ||
        get(currentYear, w, 'inventario') > 0 ||
        get(currentYear, w, 'planRecibo') > 0 ||
        get(currentYear, w, 'planDespacho') > 0 ||
        get(currentYear, w, 'planInv') > 0
      );
      const prevMeta = currentCandidateWeeksMeta.get(w);
      currentCandidateWeeksMeta.set(w, {
        monthIdx: getMonthForWeek(w, currentYear),
        hasDataOrPlan: Boolean((prevMeta && prevMeta.hasDataOrPlan) || hasVal),
        isFuture: w > lastDataWeek
      });
    });

    // Aplicar filtro de semanas excluidas por el usuario (ej. S53) en gráficos, KPIs y tablas
    let filteredClosedWeeks = closedWeeks.filter(w => !excludedWeeks.has(w));
    let weekNumbers = candidateWeeks.filter(w => !excludedWeeks.has(w));
    if (weekNumbers.length === 0) {
      filteredClosedWeeks = closedWeeks;
      weekNumbers = candidateWeeks;
    }

    const labels = weekNumbers.map(w => {
      const mIdx = getMonthForWeek(w, currentYear);
      const mShort = MONTH_NAMES_SHORT[mIdx] || '';
      return [`S${w}`, mShort];
    });

    // Para semanas futuras (w > lastDataWeek), el valor real debe ser null
    // para que Chart.js NO dibuje una barra vacía o en cero y solo se trace el PLAN y el año anterior
    const prevRecibo = weekNumbers.map(w => get(prevYear, w, 'recibo'));
    const currRecibo = weekNumbers.map(w => w > lastDataWeek ? null : get(currentYear, w, 'recibo'));
    const planRecibo = weekNumbers.map(w => get(currentYear, w, 'planRecibo'));

    const prevDespacho = weekNumbers.map(w => get(prevYear, w, 'despacho'));
    const currDespacho = weekNumbers.map(w => w > lastDataWeek ? null : get(currentYear, w, 'despacho'));
    const planDespacho = weekNumbers.map(w => get(currentYear, w, 'planDespacho'));

    const prevInventario = weekNumbers.map(w => get(prevYear, w, 'inventario'));
    const currInventario = weekNumbers.map(w => w > lastDataWeek ? null : get(currentYear, w, 'inventario'));
    const planInv = weekNumbers.map(w => get(currentYear, w, 'planInv'));

    // 6. Renderizar KPI Executive Strip (respetando semanas cerradas para no distorsionar promedios)
    renderKPIs(prefix, weekNumbers, currentYear, prevYear, dataMap, lastDataWeek);

    // 7. Renderizar Gráficos con Paleta Vibrante Glass y DataLabels
    // 📦 RECIBO: Indigo / Blue Palette + Cyan Plan
    renderBarChart(`chart${prefix}Recibo`, labels, [
      { label: `Recibo ${prevYear}`, data: prevRecibo, bg: 'rgba(147, 197, 253, 0.75)', border: '#60a5fa' },
      { label: `Recibo ${currentYear}`, data: currRecibo, bg: '#2563eb', border: '#1d4ed8' },
    ], planRecibo.some(v => v > 0) ? { label: 'PLAN RECIBO', data: planRecibo, color: '#0284c7' } : null, showLabels, currentYear);

    // 🚛 DESPACHO: Coral / Flame Orange Palette + Ruby Plan
    renderBarChart(`chart${prefix}Despacho`, labels, [
      { label: `Despacho ${prevYear}`, data: prevDespacho, bg: 'rgba(253, 186, 116, 0.75)', border: '#fb923c' },
      { label: `Despacho ${currentYear}`, data: currDespacho, bg: '#ea580c', border: '#c2410c' },
    ], planDespacho.some(v => v > 0) ? { label: 'PLAN DESPACHO', data: planDespacho, color: '#e11d48' } : null, showLabels, currentYear);

    // 📊 INVENTARIO: Grouped bars — barras agrupadas con espacio suficiente
    renderBarChart(`chart${prefix}Inventario`, labels, [
      { label: `Inventario ${prevYear}`, data: prevInventario, bg: 'rgba(148, 163, 184, 0.65)', border: '#94a3b8' },
      { label: `Inventario ${currentYear}`, data: currInventario, bg: '#059669', border: '#047857' },
    ], planInv.some(v => v > 0) ? { label: 'PLAN INV', data: planInv, color: '#0d9488' } : null, showLabels, currentYear);

    // 8. Tabla Resumen: mostrar únicamente las semanas cerradas reales seleccionadas (hasta las últimas 8).
    const tableWeeks = filteredClosedWeeks.length <= 8 ? filteredClosedWeeks : filteredClosedWeeks.slice(-8);
    renderTable(prefix, tableWeeks, currentYear, prevYear, dataMap, lastDataWeek);

    // 9. Tabla de Movimientos por División (Año Actual) con Flechas de Tendencia
    renderDivisionsTable(prefix, tableWeeks, currentYear, dataMap, lastDataWeek);

    // Guardar contexto activo para exportación de diapositivas
    window._cdContext = window._cdContext || {};
    window._cdContext[prefix] = {
      isMonth: false,
      filterValue,
      baseFilter,
      weekNumbers,
      closedWeeks: filteredClosedWeeks,
      tableWeeks,
      currentYear,
      prevYear,
      dataMap,
      lastDataWeek
    };
  }

  // ══════════════════════════════════════════════
  // KPI EXECUTIVE SUMMARY RENDERER
  // ══════════════════════════════════════════════
  function renderKPIs(prefix, weekNumbers, currentYear, prevYear, dataMap, lastDataWeek) {
    const container = document.getElementById(`kpi${prefix}Container`);
    if (!container) return;

    const calcYoY = (curr, prev) => {
      if (prev === 0) return { pct: '0.0%', isUp: true };
      const diff = ((curr - prev) / prev) * 100;
      return { pct: (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%', isUp: diff >= 0 };
    };
    const fmt = n => Math.round(n).toLocaleString('es-PE');

    let reciboCurr, reciboPrev, despachoCurr, despachoPrev, invCurr, invPrev;
    let kpiLabel, semanaRef;

    const closedWeeks = weekNumbers.filter(w => w <= lastDataWeek);
    const futureWeeksCount = weekNumbers.filter(w => w > lastDataWeek).length;

    let divTag = '';
    if (selectedDivisions.size > 0 && selectedDivisions.size < 12) {
      const sorted = Array.from(selectedDivisions).sort();
      if (sorted.length === 1) {
        divTag = ` [División: ${sorted[0]} · ${DIVISION_NAMES[sorted[0]] || ''}]`;
      } else {
        divTag = ` [${sorted.length} Divisiones: ${sorted.join(', ')}]`;
      }
    }

    if (kpiMode === 'semana') {
      // ── MODO SEMANA ACTUAL: solo la última semana con datos reales ───
      const w = lastDataWeek;
      semanaRef = `S${w}`;
      const c = dataMap[`${currentYear}-${w}`] || {};
      const p = dataMap[`${prevYear}-${w}`] || {};
      reciboCurr = c.recibo || 0;
      reciboPrev = p.recibo || 0;
      despachoCurr = c.despacho || 0;
      despachoPrev = p.despacho || 0;
      invCurr = c.inventario || 0;
      invPrev = p.inventario || 0;
      kpiLabel = `Semana ${w} con datos (${currentYear} vs ${prevYear})${divTag}${futureWeeksCount > 0 ? ` · +${futureWeeksCount} sem. proyectadas en gráficos` : ''}`;
    } else {
      // ── MODO PERÍODO COMPLETO: suma/promedio de semanas cerradas ─────
      let totReciboCurr = 0, totReciboPrev = 0;
      let totDespachoCurr = 0, totDespachoPrev = 0;
      let totInvCurr = 0, totInvPrev = 0, countInv = 0;

      closedWeeks.forEach(w => {
        const c = dataMap[`${currentYear}-${w}`];
        const p = dataMap[`${prevYear}-${w}`];
        if (c) {
          totReciboCurr += c.recibo || 0;
          totDespachoCurr += c.despacho || 0;
          if (c.inventario > 0) { totInvCurr += c.inventario; countInv++; }
        }
        if (p) {
          totReciboPrev += p.recibo || 0;
          totDespachoPrev += p.despacho || 0;
          totInvPrev += p.inventario || 0;
        }
      });

      reciboCurr = totReciboCurr;
      reciboPrev = totReciboPrev;
      despachoCurr = totDespachoCurr;
      despachoPrev = totDespachoPrev;
      invCurr = countInv > 0 ? totInvCurr / countInv : 0;
      invPrev = closedWeeks.length > 0 ? totInvPrev / closedWeeks.length : 0;
      const curM = getMonthForWeek(lastDataWeek, currentYear);
      const curMName = MONTH_NAMES_SHORT[curM] || '';
      const proyNote = futureWeeksCount > 0 ? ` + ${futureWeeksCount} proyectadas (${curMName} · Plan)` : '';
      kpiLabel = `Últimas ${closedWeeks.length} semanas cerradas (${currentYear} vs ${prevYear})${divTag}${proyNote}`;
      semanaRef = null;
    }

    const yoyRecibo = calcYoY(reciboCurr, reciboPrev);
    const yoyDespacho = calcYoY(despachoCurr, despachoPrev);
    const yoyInv = calcYoY(invCurr, invPrev);

    const modeIsWeek = kpiMode === 'semana';
    const invLabel = modeIsWeek ? 'Inventario Final' : 'Stock Inventario (Prom.)';
    const reciboLabel = modeIsWeek ? `Recibo S${lastDataWeek}` : 'Total Entradas (Recibo)';
    const despachoLabel = modeIsWeek ? `Despacho S${lastDataWeek}` : 'Total Salidas (Despacho)';

    container.innerHTML = `
      <div style="grid-column:1/-1; font-size:0.78rem; font-weight:700; color:#64748b; margin-bottom:-6px; padding-left:2px; display:flex; align-items:center; gap:8px;">
        <i class="fa-solid fa-chart-pie" style="color:#2563eb;"></i> ${kpiLabel}
      </div>

      <div class="kpi-card kpi-recibo">
        <div class="kpi-title"><i class="fa-solid fa-boxes-packing text-primary"></i> ${reciboLabel}</div>
        <div class="kpi-value">${fmt(reciboCurr)}</div>
        <div class="kpi-sub">
          <span class="kpi-badge ${yoyRecibo.isUp ? 'badge-up' : 'badge-down'}">
            <i class="fa-solid fa-arrow-${yoyRecibo.isUp ? 'trend-up' : 'trend-down'}"></i> ${yoyRecibo.pct}
          </span>
          <span>vs ${fmt(reciboPrev)} (${prevYear})</span>
        </div>
      </div>

      <div class="kpi-card kpi-despacho">
        <div class="kpi-title"><i class="fa-solid fa-truck-fast" style="color:#ea580c;"></i> ${despachoLabel}</div>
        <div class="kpi-value">${fmt(despachoCurr)}</div>
        <div class="kpi-sub">
          <span class="kpi-badge ${yoyDespacho.isUp ? 'badge-up' : 'badge-down'}">
            <i class="fa-solid fa-arrow-${yoyDespacho.isUp ? 'trend-up' : 'trend-down'}"></i> ${yoyDespacho.pct}
          </span>
          <span>vs ${fmt(despachoPrev)} (${prevYear})</span>
        </div>
      </div>

      <div class="kpi-card kpi-inventario">
        <div class="kpi-title"><i class="fa-solid fa-warehouse" style="color:#059669;"></i> ${invLabel}</div>
        <div class="kpi-value">${fmt(invCurr)}</div>
        <div class="kpi-sub">
          <span class="kpi-badge ${yoyInv.isUp ? 'badge-up' : 'badge-down'}">
            <i class="fa-solid fa-arrow-${yoyInv.isUp ? 'trend-up' : 'trend-down'}"></i> ${yoyInv.pct}
          </span>
          <span>vs ${fmt(invPrev)} (${prevYear})</span>
        </div>
      </div>
    `;
  }

  // ══════════════════════════════════════════════
  // HELPER CALENDAR & MONTH MAPPING (ISO-8601)
  // ══════════════════════════════════════════════
  const MONTH_NAMES_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];
  const MONTH_NAMES_FULL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  function getMonthForWeek(week, year = 2026) {
    const y = parseInt(year, 10) || 2026;
    const w = parseInt(week, 10) || 1;
    // Anclaje en el jueves de la primera semana ISO del año (criterio ISO-8601 estándar)
    const jan4 = new Date(y, 0, 4);
    const dayOfWeek = jan4.getDay() || 7;
    const thursdayOfW1 = new Date(y, 0, 4 + (4 - dayOfWeek));
    const targetDate = new Date(thursdayOfW1.getTime() + (w - 1) * 7 * 86400000);
    return targetDate.getMonth();
  }

  // ══════════════════════════════════════════════
  // CHART BUILDERS WITH DATALABELS & LIQUID THEME
  // ══════════════════════════════════════════════
  function formatNumberBadge(val) {
    if (!val || val === 0) return '';
    if (val >= 1000000) {
      const m = val / 1000000;
      return (m >= 10 ? m.toFixed(1) : m.toFixed(2)) + 'M';
    }
    if (val >= 1000) {
      return Math.round(val / 1000).toLocaleString('es-PE') + 'k';
    }
    return Math.round(val).toLocaleString('es-PE');
  }

  // ── Fuentes responsivas calibradas para que NUNCA se corten los números ──
  const dlFont = {
    barPrev: (ctx) => {
      const w = ctx.chart.width || 800;
      const count = ctx.chart.data?.labels?.length || 12;
      const sz = Math.max(9, Math.min(12, (w / count) * 0.155));
      return { weight: '700', size: sz, family: "'Inter', sans-serif" };
    },
    barCurr: (ctx) => {
      const w = ctx.chart.width || 800;
      const count = ctx.chart.data?.labels?.length || 12;
      const sz = Math.max(9.5, Math.min(12.5, (w / count) * 0.165));
      return { weight: '800', size: sz, family: "'Inter', sans-serif" };
    },
    plan: (ctx) => {
      const w = ctx.chart.width || 800;
      const count = ctx.chart.data?.labels?.length || 12;
      const sz = Math.max(9, Math.min(11.5, (w / count) * 0.145));
      return { weight: '700', size: sz, family: "'Inter', sans-serif" };
    },
    areaPrev: (ctx) => ({
      weight: '700',
      size: 11,
      family: "'Inter', sans-serif"
    }),
    areaCurr: (ctx) => ({
      weight: '800',
      size: 11.5,
      family: "'Inter', sans-serif"
    })
  };

  function shouldShowDataLabel(ctx, userShowLabels) {
    if (!userShowLabels) return false;
    const chartW = ctx.chart.width || 400;
    const labelCount = ctx.chart.data?.labels?.length || 1;
    const pxPerWeek = chartW / labelCount;
    // Si hay menos de 28px de ancho por semana en la pantalla (como 40 semanas en móvil o tablet),
    // ocultamos los rótulos automáticos para que no se empasten ni tapen las barras.
    // El usuario siempre puede tocar cualquier barra para ver el detalle en el tooltip interactivo.
    return pxPerWeek >= 28;
  }

  function getBaseChartOptions(showLabels, currentYear = 2026) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 4, bottom: 6, left: 8, right: 8 }
      },
      plugins: {
        legend: {
          position: 'top',
          align: 'center',
          labels: {
            usePointStyle: true,
            boxWidth: 9,
            padding: 10,
            font: { size: 11.5, weight: '600', family: "'Inter', sans-serif" },
            color: '#334155'
          }
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          titleFont: { size: 12, weight: '700' },
          bodyFont: { size: 11 },
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            title: (items) => {
              if (!items || !items.length) return '';
              const rawLabel = items[0].label;
              const weekLabel = Array.isArray(rawLabel) ? rawLabel[0] : rawLabel;
              const wMatch = String(weekLabel).match(/S(\d+)/i);
              if (wMatch) {
                const w = parseInt(wMatch[1], 10);
                const m = getMonthForWeek(w, currentYear);
                const mName = MONTH_NAMES_FULL[m] || '';
                return `Semana ${w} · ${mName} ${currentYear}`;
              }
              return String(weekLabel);
            },
            label: (ctx) => {
              const label = ctx.dataset.label || '';
              if (ctx.parsed.y === null || ctx.parsed.y === undefined) {
                return `  ${label}: -- (Pendiente / Proyectado)`;
              }
              const val = Math.round(ctx.parsed.y).toLocaleString('es-PE');
              return `  ${label}: ${val} cajas`;
            }
          }
        },
        datalabels: {
          display: (c) => shouldShowDataLabel(c, showLabels),
          clip: false,
          clamp: false
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            maxRotation: 0,
            autoSkip: true,
            font: { weight: '700', size: 10.5, family: "'Inter', sans-serif" },
            color: '#475569'
          }
        },
        y: {
          beginAtZero: true,
          grace: '10%',
          grid: { color: 'rgba(226, 232, 240, 0.6)' },
          ticks: {
            font: { size: 10.5, family: "'Inter', sans-serif" },
            color: '#64748b',
            callback: (v) => formatNumberBadge(v)
          }
        }
      },
      interaction: { mode: 'index', intersect: false }
    };
  }

  function renderBarChart(canvasId, labels, barSeries, planLine, showLabels, currentYear = 2026) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    if (charts[canvasId]) charts[canvasId].destroy();

    // barSeries[0] = Año Anterior (barra clara)
    // barSeries[1] = Año Actual (barra sólida)
    const datasets = [
      {
        type: 'bar',
        label: barSeries[0].label,
        data: barSeries[0].data,
        backgroundColor: barSeries[0].bg,
        borderColor: barSeries[0].border,
        borderWidth: 1.5,
        borderRadius: 6,
        barPercentage: 0.90,
        categoryPercentage: 0.88,
        datalabels: {
          display: (c) => shouldShowDataLabel(c, showLabels),
          clip: false,
          clamp: false,
          anchor: (c) => {
            const val = c.dataset.data[c.dataIndex];
            const yAxis = c.chart.scales.y;
            if (!val || val === 0 || !yAxis) return 'center';
            const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
            return h < 26 ? 'end' : 'center';
          },
          align: (c) => {
            const val = c.dataset.data[c.dataIndex];
            const yAxis = c.chart.scales.y;
            if (!val || val === 0 || !yAxis) return 'center';
            const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
            return h < 26 ? 'top' : 'center';
          },
          offset: (c) => {
            const val = c.dataset.data[c.dataIndex];
            const yAxis = c.chart.scales.y;
            if (!val || val === 0 || !yAxis) return 0;
            const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
            return h < 26 ? 3 : 0;
          },
          color: '#0f172a',
          font: dlFont.barPrev,
          textStrokeColor: 'rgba(255, 255, 255, 0.95)',
          textStrokeWidth: 2,
          backgroundColor: null,
          borderWidth: 0,
          formatter: (v) => (v !== null && v > 0) ? formatNumberBadge(v) : ''
        }
      },
      {
        type: 'bar',
        label: barSeries[1].label,
        data: barSeries[1].data,
        backgroundColor: barSeries[1].bg,
        borderColor: barSeries[1].border,
        borderWidth: 1.5,
        borderRadius: 6,
        barPercentage: 0.90,
        categoryPercentage: 0.88,
        datalabels: {
          display: (c) => shouldShowDataLabel(c, showLabels),
          clip: false,
          clamp: false,
          anchor: (c) => {
            const val = c.dataset.data[c.dataIndex];
            const yAxis = c.chart.scales.y;
            if (!val || val === 0 || !yAxis) return 'center';
            const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
            return h < 26 ? 'end' : 'center';
          },
          align: (c) => {
            const val = c.dataset.data[c.dataIndex];
            const yAxis = c.chart.scales.y;
            if (!val || val === 0 || !yAxis) return 'center';
            const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
            return h < 26 ? 'top' : 'center';
          },
          offset: (c) => {
            const val = c.dataset.data[c.dataIndex];
            const yAxis = c.chart.scales.y;
            if (!val || val === 0 || !yAxis) return 0;
            const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
            return h < 26 ? 3 : 0;
          },
          color: '#ffffff',
          font: dlFont.barCurr,
          textStrokeColor: 'rgba(15, 23, 42, 0.75)',
          textStrokeWidth: 1.5,
          backgroundColor: null,
          borderWidth: 0,
          formatter: (v) => (v !== null && v > 0) ? formatNumberBadge(v) : ''
        }
      }
    ];

    if (planLine) {
      datasets.push({
        type: 'line',
        label: planLine.label,
        data: planLine.data,
        borderColor: planLine.color,
        borderWidth: 2.5,
        borderDash: [6, 4],
        fill: false,
        pointRadius: 3.5,
        pointBackgroundColor: planLine.color,
        tension: 0.25,
        datalabels: {
          display: (c) => shouldShowDataLabel(c, showLabels),
          clip: false,
          clamp: false,
          align: 'top',
          anchor: 'end',
          offset: 5,
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          borderColor: planLine.color,
          borderWidth: 1.2,
          color: planLine.color,
          font: dlFont.plan,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 4, right: 4 },
          formatter: (v) => (v !== null && v > 0) ? `P: ${formatNumberBadge(v)}` : ''
        }
      });
    }

    charts[canvasId] = new Chart(ctx, {
      data: { labels, datasets },
      options: getBaseChartOptions(showLabels, currentYear)
    });
  }

  function renderAreaChart(canvasId, labels, areaSeries, planLine, showLabels, currentYear = 2026) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    if (charts[canvasId]) charts[canvasId].destroy();

    // areaSeries[0] = 2025 (Año Anterior)
    // areaSeries[1] = 2026 (Año Actual)
    const datasets = [
      {
        type: 'line',
        label: areaSeries[0].label,
        data: areaSeries[0].data,
        backgroundColor: areaSeries[0].bg,
        borderColor: areaSeries[0].border,
        borderWidth: 2.5,
        fill: true,
        tension: 0.35,
        pointRadius: 3.5,
        pointBackgroundColor: areaSeries[0].border,
        datalabels: {
          display: (c) => shouldShowDataLabel(c, showLabels),
          // Año anterior: etiqueta debajo del punto
          anchor: 'start',
          align: 'bottom',
          offset: 6,
          color: '#475569',
          font: dlFont.areaPrev,
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          borderColor: areaSeries[0].border,
          borderWidth: 1,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 5, right: 5 },
          formatter: (v) => v > 0 ? formatNumberBadge(v) : ''
        }
      },
      {
        type: 'line',
        label: areaSeries[1].label,
        data: areaSeries[1].data,
        backgroundColor: areaSeries[1].bg,
        borderColor: areaSeries[1].border,
        borderWidth: 2.5,
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointBackgroundColor: areaSeries[1].border,
        datalabels: {
          display: (c) => shouldShowDataLabel(c, showLabels),
          // Año actual: etiqueta arriba del punto con color de la serie
          anchor: 'end',
          align: 'top',
          offset: 6,
          color: areaSeries[1].border,
          font: dlFont.areaCurr,
          backgroundColor: 'rgba(255, 255, 255, 0.9)',
          borderColor: areaSeries[1].border,
          borderWidth: 1.5,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 5, right: 5 },
          formatter: (v) => v > 0 ? formatNumberBadge(v) : ''
        }
      }
    ];

    if (planLine) {
      datasets.push({
        type: 'line',
        label: planLine.label,
        data: planLine.data,
        borderColor: planLine.color,
        borderWidth: 2.5,
        borderDash: [6, 4],
        fill: false,
        pointRadius: 3.5,
        pointBackgroundColor: planLine.color,
        tension: 0.25,
        datalabels: {
          display: (c) => shouldShowDataLabel(c, showLabels),
          align: 'top',
          anchor: 'end',
          offset: 10,
          backgroundColor: 'rgba(255,255,255,0.92)',
          borderColor: planLine.color,
          borderWidth: 1,
          color: planLine.color,
          font: dlFont.plan,
          borderRadius: 3,
          padding: { top: 2, bottom: 2, left: 5, right: 5 },
          formatter: (v) => v > 0 ? `P: ${formatNumberBadge(v)}` : ''
        }
      });
    }

    charts[canvasId] = new Chart(ctx, {
      data: { labels, datasets },
      options: getBaseChartOptions(showLabels, currentYear)
    });
  }

  // ══════════════════════════════════════════════
  // TABLE RENDERER WITH YOY BADGES & PLAN PROJECTION
  // ══════════════════════════════════════════════
  function renderTable(prefix, weekNumbers, currentYear, prevYear, dataMap, lastDataWeek) {
    const container = document.getElementById(`table${prefix}Container`);
    if (!container) return;

    const isFiltering = selectedDivisions.size > 0 && selectedDivisions.size < 12;
    const sortedCodes = Array.from(selectedDivisions).sort();
    const divTableTag = isFiltering
      ? ` · Filtrando ${sortedCodes.length} ${sortedCodes.length === 1 ? 'División' : 'Divisiones'} (${sortedCodes.join(', ')})`
      : '';

    let html = `
      <div class="table-card-header">
        <div class="table-wrapper-title">
          <i class="fa-solid fa-table-list text-primary"></i>
          <span>Detalle Corporativo Semanal (${currentYear} vs ${prevYear}) · Últimas ${weekNumbers.length} Semanas Cerradas${divTableTag}</span>
        </div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <button class="btn-table-copy" data-tp-action="copy-corp-slide" data-prefix="${escapeHtml(prefix)}" title="Copiar diapositiva ejecutiva completa (Título + KPIs + Tabla) para PowerPoint" style="background: linear-gradient(135deg, #1d4ed8, #2563eb); color:#ffffff; border-color:#1e40af; font-weight:700; box-shadow: 0 2px 6px rgba(37,99,235,0.25);">
            <i class="fa-solid fa-file-powerpoint"></i> Copiar Diapositiva (Título + KPIs + Tabla)
          </button>
          <button class="btn-table-copy" data-tp-action="copy-corp-table" data-prefix="${escapeHtml(prefix)}" title="Copiar solo la tabla desde 'Área' como imagen para PowerPoint">
            <i class="fa-solid fa-table"></i> Copiar Solo Tabla (desde Área)
          </button>
          <span class="table-scroll-hint">
            <i class="fa-solid fa-arrows-left-right text-primary"></i> Desliza para ver más semanas
          </span>
        </div>
      </div>
      <div class="table-scroll-wrapper">
        <table class="data-table" id="tableCorporateWeekly_${prefix}">
          <thead>
            <tr>
              <th class="col-sticky">Área</th>
    `;

    weekNumbers.forEach(w => {
      const mIdx = getMonthForWeek(w, currentYear);
      const mShort = MONTH_NAMES_SHORT[mIdx] || '';
      const mFull = MONTH_NAMES_FULL[mIdx] || '';
      html += `
        <th title="Semana ${w} · ${mFull} ${currentYear}">
          <div class="th-week">S${w}</div>
          <div class="th-month">${mShort}</div>
        </th>`;
    });
    html += `<th class="col-promedio">Promedio</th></tr></thead><tbody>`;

    const metrics = [
      { key: 'recibo', planKey: 'planRecibo', label: '📦 RECIBO', color: '#2563eb' },
      { key: 'despacho', planKey: 'planDespacho', label: '🚛 DESPACHO', color: '#ea580c' },
      { key: 'inventario', planKey: 'planInv', label: '📊 INVENTARIO', color: '#059669' }
    ];

    metrics.forEach(m => {
      // 1. Fila Actual (Real) - Promedio Semanal
      html += `<tr><td class="col-sticky" style="color:${m.color}; font-weight:700;" title="${m.label} (Real)">${m.label}</td>`;
      let sumCurr = 0;
      let countCurr = 0;
      weekNumbers.forEach(w => {
        const val = dataMap[`${currentYear}-${w}`] ? dataMap[`${currentYear}-${w}`][m.key] : 0;
        sumCurr += val;
        if (val > 0) countCurr++;
        html += `<td style="font-weight:600;">${Math.round(val).toLocaleString('es-PE')}</td>`;
      });
      const avgCurr = countCurr > 0 ? sumCurr / countCurr : (weekNumbers.length > 0 ? sumCurr / weekNumbers.length : 0);
      html += `<td class="col-promedio" style="font-weight:800; background:#f1f5f9;">${Math.round(avgCurr).toLocaleString('es-PE')}</td></tr>`;

      // 2. Fila Plan (Metas del período cerrado) - Promedio Semanal
      html += `<tr style="color:#0284c7; background:rgba(239, 246, 255, 0.35);"><td class="col-sticky" style="font-weight:600; padding-left: 14px; color:#0284c7; background:#eff6ff;" title="Plan Objetivo ${currentYear}">└ Plan Objetivo</td>`;
      let sumPlan = 0;
      let countPlan = 0;
      weekNumbers.forEach(w => {
        const val = dataMap[`${currentYear}-${w}`] ? dataMap[`${currentYear}-${w}`][m.planKey] : 0;
        sumPlan += val;
        if (val > 0) countPlan++;
        html += `<td>${val > 0 ? Math.round(val).toLocaleString('es-PE') : '--'}</td>`;
      });
      const avgPlan = countPlan > 0 ? sumPlan / countPlan : 0;
      html += `<td class="col-promedio" style="font-weight:700; background:#eff6ff;">${avgPlan > 0 ? Math.round(avgPlan).toLocaleString('es-PE') : '--'}</td></tr>`;

      // 3. Fila Año Anterior (Real) - Promedio Semanal
      html += `<tr style="color:#64748b;"><td class="col-sticky" style="font-weight:600; padding-left: 14px; color:#64748b; background:#f8fafc;" title="Real ${prevYear}">└ Real ${prevYear}</td>`;
      let sumPrev = 0;
      let countPrev = 0;
      weekNumbers.forEach(w => {
        const val = dataMap[`${prevYear}-${w}`] ? dataMap[`${prevYear}-${w}`][m.key] : 0;
        sumPrev += val;
        if (val > 0) countPrev++;
        html += `<td>${val > 0 ? Math.round(val).toLocaleString('es-PE') : '--'}</td>`;
      });
      const avgPrev = countPrev > 0 ? sumPrev / countPrev : 0;
      html += `<td class="col-promedio" style="font-weight:700; background:#f8fafc;">${avgPrev > 0 ? Math.round(avgPrev).toLocaleString('es-PE') : '--'}</td></tr>`;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
  }

  // ══════════════════════════════════════════════
  // TABLA 2: MOVIMIENTOS POR DIVISIÓN (AÑO ACTUAL) CON FLECHAS DE TENDENCIA
  // ══════════════════════════════════════════════
  let divTableProcess = { Secos: 'all', Frescos: 'all' };

  window.setDivTableProcessView = function (prefix, proc) {
    divTableProcess[prefix] = proc;
    renderAll();
  };

  function getDivVal(prefix, code, proc, weekKey, dataMap) {
    // 1. Prioridad 1: Sumatoria exacta transaccional de la hoja BASES (Tabla2)
    const divBases = window.parsedBasesData?.[prefix]?.[code]?.[proc];
    if (divBases && divBases[weekKey] !== undefined && divBases[weekKey] !== null) {
      return parseFloat(divBases[weekKey]) || 0;
    }
    // 2. Prioridad 2: Datos tabulares directos de la hoja DIVISION
    const divExact = window.parsedDivisionData?.[prefix]?.[code]?.[proc];
    if (divExact && divExact[weekKey] !== undefined && divExact[weekKey] !== null) {
      return parseFloat(divExact[weekKey]) || 0;
    }
    // 3. Si no hay datos registrados en BASES ni en DIVISION para esta semana, retornamos 0
    return 0;
  }

  function renderDivisionsTable(prefix, weekNumbers, currentYear, dataMap, lastDataWeek) {
    const container = document.getElementById(`tableDivisions${prefix}Container`);
    if (!container) return;

    const currentView = divTableProcess[prefix] || 'all';
    const isFiltering = selectedDivisions.size > 0 && selectedDivisions.size < 12;

    // Divisiones correspondientes a cada Centro de Distribución
    const defaultDivs = prefix === 'Frescos'
      ? ['J01', 'J03', 'J04', 'J05', 'J06', 'J07']
      : ['J01', 'J02', 'J05', 'J06', 'J07', 'J08', 'J09', 'J10', 'J11', 'J12'];

    let divCodes = [...defaultDivs];
    if (isFiltering) {
      const activeInCd = defaultDivs.filter(c => selectedDivisions.has(c));
      if (activeInCd.length > 0) {
        divCodes = activeInCd;
      }
    }

    // Semanas de comparación de tendencia: última cerrada vs anterior a la cerrada
    const W_last = weekNumbers.length > 0 ? weekNumbers[weekNumbers.length - 1] : lastDataWeek;
    const W_prev = weekNumbers.length > 1 ? weekNumbers[weekNumbers.length - 2] : Math.max(1, W_last - 1);

    const procConfigs = [
      { key: 'recibo', title: 'Recibo (Entradas)', icon: '📦', color: '#2563eb', cardCls: 'division-process-recibo' },
      { key: 'despacho', title: 'Despacho (Salidas)', icon: '🚛', color: '#ea580c', cardCls: 'division-process-despacho' },
      { key: 'inventario', title: 'Inventario (Stock)', icon: '📊', color: '#059669', cardCls: 'division-process-inventario' }
    ];

    const procsToRender = currentView === 'all'
      ? procConfigs
      : procConfigs.filter(p => p.key === currentView);

    let topHeaderHtml = `
      <div class="table-card-header" style="flex-wrap:wrap; gap:12px; margin-bottom:14px;">
        <div class="table-wrapper-title">
          <i class="fa-solid fa-boxes-stacked text-primary"></i>
          <span>Movimiento de Cajas por División · Año ${currentYear} · Últimas ${weekNumbers.length} Semanas Cerradas</span>
          ${isFiltering ? `<span style="font-size:0.75rem; background:#eff6ff; color:#1d4ed8; padding:2px 8px; border-radius:12px; border:1px solid #bfdbfe; font-weight:700;">Filtrando ${divCodes.length} div.</span>` : ''}
        </div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <button class="btn-table-copy" data-tp-action="copy-active-div-table" data-prefix="${escapeHtml(prefix)}" title="Copiar tabla de división como imagen para PowerPoint">
            <i class="fa-solid fa-camera"></i> ${currentView === 'all' ? 'Diapositiva 3 Tablas (16:9)' : 'Copiar Imagen'}
          </button>
          <div class="division-view-pills">
            <button class="division-view-pill ${currentView === 'all' ? 'active' : ''}" data-tp-div-view="all" data-prefix="${escapeHtml(prefix)}">
              <i class="fa-solid fa-table-columns"></i> Todos (3 en 1)
            </button>
            <button class="division-view-pill ${currentView === 'recibo' ? 'active' : ''}" data-tp-div-view="recibo" data-prefix="${escapeHtml(prefix)}">
              📦 Recibo
            </button>
            <button class="division-view-pill ${currentView === 'despacho' ? 'active' : ''}" data-tp-div-view="despacho" data-prefix="${escapeHtml(prefix)}">
              🚛 Despacho
            </button>
            <button class="division-view-pill ${currentView === 'inventario' ? 'active' : ''}" data-tp-div-view="inventario" data-prefix="${escapeHtml(prefix)}">
              📊 Inventario
            </button>
          </div>
          <span class="table-scroll-hint">
            <i class="fa-solid fa-arrows-left-right text-primary"></i> Desliza para ver más semanas
          </span>
        </div>
      </div>
    `;

    let tablesHtml = '';
    if (currentView === 'all') {
      tablesHtml += `<div class="divisions-multi-table-wrap">`;
    }

    procsToRender.forEach(proc => {
      const cardId = `divProcCard_${prefix}_${proc.key}`;
      tablesHtml += `
        <div class="division-process-table-card" id="${cardId}" style="${currentView !== 'all' ? 'width:100%;' : ''}">
          <div class="division-process-header ${proc.cardCls}">
            <div style="display:flex; align-items:center; gap:8px;">
              <span>${proc.icon}</span>
              <span>${proc.title} ${currentYear}</span>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:0.72rem; font-weight:700; opacity:0.85;">
                Cajas / Semana
              </span>
              <button class="btn-chart-copy" data-tp-copy-card="${escapeHtml(cardId)}" data-card-title="${escapeHtml(`${proc.title} ${currentYear}`)}" title="Copiar esta tabla de ${escapeHtml(proc.title)} como imagen para PowerPoint">
                <i class="fa-solid fa-camera"></i> Copiar Imagen
              </button>
            </div>
          </div>
          <div class="table-scroll-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="col-sticky col-division-code">Div.</th>
      `;

      weekNumbers.forEach(w => {
        const mIdx = getMonthForWeek(w, currentYear);
        const mShort = MONTH_NAMES_SHORT[mIdx] || '';
        const isLast = (w === W_last);
        tablesHtml += `
          <th title="Semana ${w}" ${isLast ? 'style="background:#eff6ff;"' : ''}>
            <div class="th-week" ${isLast ? 'style="color:#2563eb;"' : ''}>S${w}</div>
            <div class="th-month">${mShort}</div>
          </th>`;
      });

      tablesHtml += `
                  <th style="min-width:115px; background:#f8fafc;" title="Tendencia comparativa semana ${W_last} vs semana ${W_prev}">
                    <div>Tendencia</div>
                    <div style="font-size:0.68rem; font-weight:700; color:#64748b;">S${W_last} vs S${W_prev}</div>
                  </th>
                </tr>
              </thead>
              <tbody>
      `;

      // Acumuladores de totales por semana
      const weekTotals = {};
      weekNumbers.forEach(w => { weekTotals[w] = 0; });
      let totalAllWeeks = 0;

      divCodes.forEach(code => {
        const fullName = DIVISION_NAMES[code] || '';
        tablesHtml += `<tr>`;
        tablesHtml += `
          <td class="col-sticky col-division-code" title="${code} - ${fullName}">
            ${code}
          </td>
        `;

        let sumDiv = 0;
        let countDiv = 0;

        weekNumbers.forEach(w => {
          const val = getDivVal(prefix, code, proc.key, `${currentYear}-${w}`, dataMap);
          weekTotals[w] += val;
          sumDiv += val;
          if (val > 0) countDiv++;
          const isLastCol = (w === W_last);
          tablesHtml += `<td style="font-weight:600; ${isLastCol ? 'background:rgba(239, 246, 255, 0.4);' : ''}">${val > 0 ? Math.round(val).toLocaleString('es-PE') : '-'}</td>`;
        });

        // Tendencia: Comparación W_last vs W_prev
        const vLast = getDivVal(prefix, code, proc.key, `${currentYear}-${W_last}`, dataMap);
        const vPrev = getDivVal(prefix, code, proc.key, `${currentYear}-${W_prev}`, dataMap);
        const diff = vLast - vPrev;
        let trendHtml = '';

        if (vPrev > 0 && vLast > 0) {
          const pct = ((vLast - vPrev) / vPrev) * 100;
          if (diff >= 0) {
            trendHtml = `
              <span class="trend-arrow trend-up" title="S${W_last} (${Math.round(vLast).toLocaleString('es-PE')}) vs S${W_prev} (${Math.round(vPrev).toLocaleString('es-PE')}): Aumentó +${Math.round(diff).toLocaleString('es-PE')} cajas (+${pct.toFixed(1)}%)">
                <i class="fa-solid fa-arrow-up"></i> ▲ +${pct.toFixed(1)}%
              </span>`;
          } else {
            trendHtml = `
              <span class="trend-arrow trend-down" title="S${W_last} (${Math.round(vLast).toLocaleString('es-PE')}) vs S${W_prev} (${Math.round(vPrev).toLocaleString('es-PE')}): Disminuyó ${Math.round(diff).toLocaleString('es-PE')} cajas (${pct.toFixed(1)}%)">
                <i class="fa-solid fa-arrow-down"></i> ▼ ${pct.toFixed(1)}%
              </span>`;
          }
        } else if (vPrev === 0 && vLast > 0) {
          trendHtml = `<span class="trend-arrow trend-up" title="S${W_last}: Nuevo volumen (+${Math.round(vLast).toLocaleString('es-PE')})">▲ Nuevo</span>`;
        } else {
          trendHtml = `<span style="color:#94a3b8; font-size:0.75rem;">--</span>`;
        }

        const avgDiv = countDiv > 0 ? sumDiv / countDiv : 0;
        totalAllWeeks += sumDiv;

        tablesHtml += `
          <td style="text-align:center;">${trendHtml}</td>
        </tr>`;
      });

      // Fila de Total por Proceso
      const totLast = weekTotals[W_last] || 0;
      const totPrev = weekTotals[W_prev] || 0;
      const totDiff = totLast - totPrev;
      let totTrendHtml = '';

      if (totPrev > 0 && totLast > 0) {
        const totPct = ((totLast - totPrev) / totPrev) * 100;
        if (totDiff >= 0) {
          totTrendHtml = `
            <span class="trend-arrow trend-up" title="Total S${W_last} (${Math.round(totLast).toLocaleString('es-PE')}) vs Total S${W_prev} (${Math.round(totPrev).toLocaleString('es-PE')}): +${Math.round(totDiff).toLocaleString('es-PE')} cajas (+${totPct.toFixed(1)}%)">
              <i class="fa-solid fa-arrow-up"></i> ▲ +${totPct.toFixed(1)}%
            </span>`;
        } else {
          totTrendHtml = `
            <span class="trend-arrow trend-down" title="Total S${W_last} (${Math.round(totLast).toLocaleString('es-PE')}) vs Total S${W_prev} (${Math.round(totPrev).toLocaleString('es-PE')}): ${Math.round(totDiff).toLocaleString('es-PE')} cajas (${totPct.toFixed(1)}%)">
              <i class="fa-solid fa-arrow-down"></i> ▼ ${totPct.toFixed(1)}%
            </span>`;
        }
      } else {
        totTrendHtml = `<span style="color:#94a3b8; font-size:0.75rem;">--</span>`;
      }

      tablesHtml += `
        <tr class="row-total">
          <td class="col-sticky col-division-code" style="font-weight:800; color:#0f172a;">
            Total
          </td>
      `;
      weekNumbers.forEach(w => {
        const isLastCol = (w === W_last);
        const hasData = (weekTotals[w] > 0);
        tablesHtml += `<td style="font-weight:800; ${isLastCol ? 'background:#e0f2fe; color:#0369a1;' : ''}">${hasData ? Math.round(weekTotals[w]).toLocaleString('es-PE') : '--'}</td>`;
      });

      tablesHtml += `
          <td style="text-align:center;">${totTrendHtml}</td>
        </tr>
      `;

      tablesHtml += `
              </tbody>
            </table>
          </div>
        </div>
      `;
    });

    if (currentView === 'all') {
      tablesHtml += `</div>`;
    }

    // Glosario de Divisiones Corporativas a un Costado
    let glossaryHtml = `
      <div class="divisions-glossary-card" id="glossaryCard_${prefix}">
        <div class="glossary-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <i class="fa-solid fa-book-bookmark text-primary"></i>
            <span>Glosario Divisiones</span>
          </div>
          <button class="btn-table-copy" data-tp-copy-glossary="${escapeHtml(prefix)}" title="Copiar Glosario como imagen para PowerPoint" style="padding:4px 9px; font-size:0.75rem;">
            <i class="fa-solid fa-camera"></i> Copiar
          </button>
        </div>
        <div class="glossary-body">
          <table class="glossary-table">
            <thead>
              <tr>
                <th style="width:50px; text-align:center;">Cód.</th>
                <th>Nombre Oficial</th>
              </tr>
            </thead>
            <tbody>
    `;

    defaultDivs.forEach(c => {
      const name = DIVISION_NAMES[c] || '';
      const isSel = selectedDivisions.has(c);
      glossaryHtml += `
        <tr class="${isSel ? 'glossary-row-highlight' : ''}">
          <td style="text-align:center;">
            <span class="div-code-badge" style="font-size:0.75rem; padding:2px 6px;">${c}</span>
          </td>
          <td style="font-weight:600; font-size:0.8rem; color:#1e293b;">
            ${name}
          </td>
        </tr>
      `;
    });

    glossaryHtml += `
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = `
      ${topHeaderHtml}
      <div class="division-section-content">
        <div class="division-tables-main">
          ${tablesHtml}
        </div>
        <div class="division-glossary-sidebar">
          ${glossaryHtml}
        </div>
      </div>
    `;
  }

  // ══════════════════════════════════════════════
  // RENDERIZADOR MENSUAL (SUMA TOTAL DE CAJAS DEL MES)
  // ══════════════════════════════════════════════
  function renderSectionMonth(prefix, data, cols, showLabels) {
    if (!data.rows || data.rows.length === 0) return;

    // Determinar si hay filtro de división activo
    const countDivs = selectedDivisions.size;
    const isFilteringDivisions = countDivs > 0 && countDivs < 12;

    // Banner de división en este tab
    const bannerEl = document.getElementById(`divFilterBanner${prefix}`);
    if (bannerEl) {
      if (isFilteringDivisions) {
        bannerEl.style.display = 'flex';
        const sortedCodes = Array.from(selectedDivisions).sort();
        const pillsHtml = sortedCodes.map(c => `
          <span class="filter-pill-tag">
            <strong>${c}</strong> <span style="opacity:0.9;">${DIVISION_NAMES[c] || ''}</span>
            <i class="fa-solid fa-xmark remove-div-pill" data-code="${c}" title="Deseleccionar ${c}"></i>
          </span>
        `).join('');

        bannerEl.innerHTML = `
          <div class="banner-text" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:6px; font-weight:700;">
              <i class="fa-solid fa-filter text-primary"></i>
              <span>Filtrando ${countDivs} ${countDivs === 1 ? 'división' : 'divisiones'} en CD ${prefix.toUpperCase()} (Mensual):</span>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
              ${pillsHtml}
            </div>
          </div>
          <button class="btn-clear-banner" data-tp-action="clear-div-filter">
            <i class="fa-solid fa-xmark"></i> Quitar filtros (${countDivs})
          </button>
        `;

        bannerEl.querySelectorAll('.remove-div-pill').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            window.toggleDivisionFilter(btn.dataset.code);
          });
        });
      } else {
        bannerEl.style.display = 'none';
        bannerEl.innerHTML = '';
      }
    }

    // Participación acumulada de las divisiones seleccionadas en este CD
    let combinedShare = 1;
    if (isFilteringDivisions) {
      combinedShare = 0;
      selectedDivisions.forEach(code => {
        combinedShare += (DIVISION_SHARE[prefix]?.[code] || 0);
      });
    }

    // 1. Extraer y estructurar datos de semanas
    const allParsed = [];
    data.rows.forEach(row => {
      const label = row[cols.timeCol];
      if (!label) return;
      const parsed = parseWeekLabel(label);
      if (!parsed || isNaN(parsed.week) || isNaN(parsed.year)) return;

      const weekKey = `${parsed.year}-${parsed.week}`;
      const baseRec = parseFloat(row[cols.recibo]) || 0;
      const baseDesp = parseFloat(row[cols.despacho]) || 0;
      const baseInv = parseFloat(row[cols.inventario]) || 0;
      const basePlanRec = parseFloat(row[cols.planRecibo]) || 0;
      const basePlanDesp = parseFloat(row[cols.planDespacho]) || 0;
      const basePlanInv = parseFloat(row[cols.planInv]) || 0;

      let rRec = baseRec;
      let rDesp = baseDesp;
      let rInv = baseInv;
      let pRec = basePlanRec;
      let pDesp = basePlanDesp;
      let pInv = basePlanInv;

      if (isFilteringDivisions) {
        let sumRec = 0;
        let sumDesp = 0;
        let sumInv = 0;

        selectedDivisions.forEach(code => {
          const vRec = getDivVal(prefix, code, 'recibo', weekKey, null);
          const vDesp = getDivVal(prefix, code, 'despacho', weekKey, null);
          const vInv = getDivVal(prefix, code, 'inventario', weekKey, null);

          const hasDataSource = !!(window.parsedBasesData || window.parsedDivisionData);
          const divShare = DIVISION_SHARE[prefix]?.[code] || 0;

          sumRec += (vRec > 0 || hasDataSource) ? vRec : (baseRec * divShare);
          sumDesp += (vDesp > 0 || hasDataSource) ? vDesp : (baseDesp * divShare);
          sumInv += (vInv > 0 || hasDataSource) ? vInv : (baseInv * divShare);
        });

        rRec = sumRec;
        rDesp = sumDesp;
        rInv = sumInv;
        pRec = basePlanRec * combinedShare;
        pDesp = basePlanDesp * combinedShare;
        pInv = basePlanInv * combinedShare;
      }

      allParsed.push({
        label,
        week: parsed.week,
        year: parsed.year,
        recibo: rRec,
        despacho: rDesp,
        inventario: rInv,
        planRecibo: pRec,
        planDespacho: pDesp,
        planInv: pInv
      });
    });

    if (allParsed.length === 0) return;

    // 2. Determinar año actual (el más reciente con data)
    const currentYear = Math.max(...allParsed.map(r => r.year));
    const prevYear = currentYear - 1;

    // 3. Encontrar última semana con movimientos reales en el año actual
    const currentYearRows = allParsed
      .filter(r => r.year === currentYear)
      .sort((a, b) => a.week - b.week);

    let lastDataWeek = 0;
    for (let i = currentYearRows.length - 1; i >= 0; i--) {
      const r = currentYearRows[i];
      if (r.recibo > 0 || r.despacho > 0 || r.inventario > 0) {
        lastDataWeek = r.week;
        break;
      }
    }
    if (lastDataWeek === 0 && currentYearRows.length > 0) {
      lastDataWeek = currentYearRows[currentYearRows.length - 1].week;
    }

    // 4. Identificar meses con datos reales (cerrados) en el año actual
    const dataMonthsSet = new Set();
    currentYearRows.forEach(r => {
      if (r.week <= lastDataWeek && (r.recibo > 0 || r.despacho > 0 || r.inventario > 0)) {
        const m = getMonthForWeek(r.week, currentYear);
        dataMonthsSet.add(m);
      }
    });
    const dataMonths = Array.from(dataMonthsSet).sort((a, b) => a - b);
    if (dataMonths.length > 0) {
      availableDataMonths = dataMonths;
    }
    updateMonthPillsUI();

    // 5. Meses a graficar según selección del usuario
    const monthsToRender = Array.from(selectedMonths).sort((a, b) => a - b);
    if (monthsToRender.length === 0) return;

    // 6. Construir mapa y agregados mensuales exactos (Suma total de cajas del mes)
    const dataMap = {};
    allParsed.forEach(r => {
      dataMap[`${r.year}-${r.week}`] = r;
    });

    const monthDataMap = {};
    for (let m = 0; m < 12; m++) {
      const w2026 = currentYearRows.filter(r => getMonthForWeek(r.week, currentYear) === m && !excludedWeeks.has(r.week));
      const closed2026 = w2026.filter(r => r.week <= lastDataWeek);

      let rec2026 = null;
      let desp2026 = null;
      let inv2026 = null;
      let hasData2026 = closed2026.length > 0;

      if (hasData2026) {
        // Recibo y Despacho: SUMA TOTAL DE CAJAS DEL MES (de semanas cerradas)
        rec2026 = closed2026.reduce((acc, r) => acc + r.recibo, 0);
        desp2026 = closed2026.reduce((acc, r) => acc + r.despacho, 0);

        // Inventario: Stock de cierre del mes (última semana cerrada de este mes)
        const sortedClosed = [...closed2026].sort((a, b) => a.week - b.week);
        inv2026 = sortedClosed[sortedClosed.length - 1].inventario;
      }

      // Metas Plan 2026 (suma total de metas para Recibo y Despacho; meta de cierre para Inventario)
      const planRec = w2026.reduce((acc, r) => acc + r.planRecibo, 0);
      const planDesp = w2026.reduce((acc, r) => acc + r.planDespacho, 0);
      const sortedW2026 = [...w2026].sort((a, b) => a.week - b.week);
      const planInvVal = sortedW2026.length > 0 ? sortedW2026[sortedW2026.length - 1].planInv : 0;

      // Año anterior (2025)
      const w2025 = allParsed.filter(r => r.year === prevYear && getMonthForWeek(r.week, prevYear) === m && !excludedWeeks.has(r.week));
      const rec2025 = w2025.reduce((acc, r) => acc + r.recibo, 0);
      const desp2025 = w2025.reduce((acc, r) => acc + r.despacho, 0);
      const sortedW2025 = [...w2025].sort((a, b) => a.week - b.week);
      const inv2025 = sortedW2025.length > 0 ? sortedW2025[sortedW2025.length - 1].inventario : 0;

      monthDataMap[m] = {
        month: m,
        hasData2026,
        recibo2026: rec2026,
        despacho2026: desp2026,
        inv2026: inv2026,
        planRecibo: planRec,
        planDespacho: planDesp,
        planInv: planInvVal,
        recibo2025: rec2025,
        despacho2025: desp2025,
        inv2025: inv2025,
        weeks2026: w2026.map(r => r.week),
        closedWeeks2026: closed2026.map(r => r.week)
      };
    }

    const labels = monthsToRender.map(m => MONTH_NAMES_SHORT[m]);

    const prevRecibo = monthsToRender.map(m => monthDataMap[m].recibo2025);
    const currRecibo = monthsToRender.map(m => monthDataMap[m].recibo2026);
    const planRecibo = monthsToRender.map(m => monthDataMap[m].planRecibo);

    const prevDespacho = monthsToRender.map(m => monthDataMap[m].despacho2025);
    const currDespacho = monthsToRender.map(m => monthDataMap[m].despacho2026);
    const planDespacho = monthsToRender.map(m => monthDataMap[m].planDespacho);

    const prevInventario = monthsToRender.map(m => monthDataMap[m].inv2025);
    const currInventario = monthsToRender.map(m => monthDataMap[m].inv2026);
    const planInv = monthsToRender.map(m => monthDataMap[m].planInv);

    // 7. Renderizar KPIs Ejecutivos Mensuales
    renderKPIsMonth(prefix, monthsToRender, monthDataMap, currentYear, prevYear, dataMonths);

    // 8. Renderizar Gráficos Mensuales
    renderBarChart(`chart${prefix}Recibo`, labels, [
      { label: `Recibo ${prevYear}`, data: prevRecibo, bg: 'rgba(147, 197, 253, 0.75)', border: '#60a5fa' },
      { label: `Recibo ${currentYear}`, data: currRecibo, bg: '#2563eb', border: '#1d4ed8' },
    ], planRecibo.some(v => v > 0) ? { label: 'PLAN RECIBO', data: planRecibo, color: '#0284c7' } : null, showLabels, currentYear);

    renderBarChart(`chart${prefix}Despacho`, labels, [
      { label: `Despacho ${prevYear}`, data: prevDespacho, bg: 'rgba(253, 186, 116, 0.75)', border: '#fb923c' },
      { label: `Despacho ${currentYear}`, data: currDespacho, bg: '#ea580c', border: '#c2410c' },
    ], planDespacho.some(v => v > 0) ? { label: 'PLAN DESPACHO', data: planDespacho, color: '#e11d48' } : null, showLabels, currentYear);

    renderBarChart(`chart${prefix}Inventario`, labels, [
      { label: `Inventario ${prevYear}`, data: prevInventario, bg: 'rgba(148, 163, 184, 0.65)', border: '#94a3b8' },
      { label: `Inventario ${currentYear}`, data: currInventario, bg: '#059669', border: '#047857' },
    ], planInv.some(v => v > 0) ? { label: 'PLAN INV', data: planInv, color: '#0d9488' } : null, showLabels, currentYear);

    // 9. Tabla Corporativa Mensual
    renderTableMonth(prefix, monthsToRender, monthDataMap, currentYear, prevYear);

    // 10. Tabla de Movimientos de División Mensual
    renderDivisionsTableMonth(prefix, monthsToRender, currentYear, dataMap, dataMonths, lastDataWeek);

    // Guardar contexto activo para exportación de diapositivas
    window._cdContext = window._cdContext || {};
    window._cdContext[prefix] = {
      isMonth: true,
      monthsToRender,
      monthDataMap,
      currentYear,
      prevYear,
      dataMap,
      lastDataWeek,
      dataMonths
    };
  }

  // ══════════════════════════════════════════════
  // KPI EXECUTIVE SUMMARY RENDERER (MENSUAL)
  // ══════════════════════════════════════════════
  function renderKPIsMonth(prefix, monthsToRender, monthDataMap, currentYear, prevYear, dataMonths) {
    const container = document.getElementById(`kpi${prefix}Container`);
    if (!container) return;

    const calcYoY = (curr, prev) => {
      if (!prev || prev === 0) return { pct: '0.0%', isUp: true };
      const diff = ((curr - prev) / prev) * 100;
      return { pct: (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%', isUp: diff >= 0 };
    };
    const fmt = n => Math.round(n).toLocaleString('es-PE');

    let divTag = '';
    if (selectedDivisions.size > 0 && selectedDivisions.size < 12) {
      const sorted = Array.from(selectedDivisions).sort();
      if (sorted.length === 1) {
        divTag = ` [División: ${sorted[0]} · ${DIVISION_NAMES[sorted[0]] || ''}]`;
      } else {
        divTag = ` [${sorted.length} Divisiones: ${sorted.join(', ')}]`;
      }
    }

    const dataMonthsRendered = monthsToRender.filter(m => monthDataMap[m]?.hasData2026);
    const lastM = dataMonths.length > 0 ? dataMonths[dataMonths.length - 1] : (dataMonthsRendered[dataMonthsRendered.length - 1] ?? 0);

    let reciboCurr, reciboPrev, despachoCurr, despachoPrev, invCurr, invPrev;
    let kpiLabel, invLabel, reciboLabel, despachoLabel;

    if (kpiModeMonth === 'mes') {
      // ── MODO ÚLTIMO MES CERRADO ──
      const curData = monthDataMap[lastM] || {};
      reciboCurr = curData.recibo2026 || 0;
      reciboPrev = curData.recibo2025 || 0;
      despachoCurr = curData.despacho2026 || 0;
      despachoPrev = curData.despacho2025 || 0;
      invCurr = curData.inv2026 || 0;
      invPrev = curData.inv2025 || 0;

      reciboLabel = `Recibo ${MONTH_NAMES_SHORT[lastM]}`;
      despachoLabel = `Despacho ${MONTH_NAMES_SHORT[lastM]}`;
      invLabel = `Stock Cierre ${MONTH_NAMES_SHORT[lastM]}`;
      kpiLabel = `Mes de ${MONTH_NAMES_FULL[lastM]} con datos (${currentYear} vs ${prevYear})${divTag}`;
    } else {
      // ── MODO PERÍODO COMPLETO (Suma de los meses seleccionados con datos) ──
      let totReciboCurr = 0, totReciboPrev = 0;
      let totDespachoCurr = 0, totDespachoPrev = 0;
      let lastInvCurr = 0, lastInvPrev = 0;

      dataMonthsRendered.forEach(m => {
        const md = monthDataMap[m];
        if (md) {
          totReciboCurr += md.recibo2026 || 0;
          totReciboPrev += md.recibo2025 || 0;
          totDespachoCurr += md.despacho2026 || 0;
          totDespachoPrev += md.despacho2025 || 0;
          if (md.inv2026 > 0) lastInvCurr = md.inv2026;
          if (md.inv2025 > 0) lastInvPrev = md.inv2025;
        }
      });

      reciboCurr = totReciboCurr;
      reciboPrev = totReciboPrev;
      despachoCurr = totDespachoCurr;
      despachoPrev = totDespachoPrev;
      invCurr = lastInvCurr;
      invPrev = lastInvPrev;

      reciboLabel = 'Total Entradas (Recibo)';
      despachoLabel = 'Total Salidas (Despacho)';
      invLabel = 'Stock Cierre Período';
      kpiLabel = `Período Mensual Seleccionado: ${dataMonthsRendered.length} Mes${dataMonthsRendered.length === 1 ? '' : 'es'} con datos (${currentYear} vs ${prevYear})${divTag}`;
    }

    const yoyRecibo = calcYoY(reciboCurr, reciboPrev);
    const yoyDespacho = calcYoY(despachoCurr, despachoPrev);
    const yoyInv = calcYoY(invCurr, invPrev);

    container.innerHTML = `
      <div style="grid-column:1/-1; font-size:0.78rem; font-weight:700; color:#64748b; margin-bottom:-6px; padding-left:2px; display:flex; align-items:center; gap:8px;">
        <i class="fa-solid fa-chart-pie" style="color:#2563eb;"></i> ${kpiLabel}
      </div>

      <div class="kpi-card kpi-recibo">
        <div class="kpi-title"><i class="fa-solid fa-boxes-packing text-primary"></i> ${reciboLabel}</div>
        <div class="kpi-value">${fmt(reciboCurr)}</div>
        <div class="kpi-sub">
          <span class="kpi-badge ${yoyRecibo.isUp ? 'badge-up' : 'badge-down'}">
            <i class="fa-solid fa-arrow-${yoyRecibo.isUp ? 'trend-up' : 'trend-down'}"></i> ${yoyRecibo.pct}
          </span>
          <span>vs ${fmt(reciboPrev)} (${prevYear})</span>
        </div>
      </div>

      <div class="kpi-card kpi-despacho">
        <div class="kpi-title"><i class="fa-solid fa-truck-fast" style="color:#ea580c;"></i> ${despachoLabel}</div>
        <div class="kpi-value">${fmt(despachoCurr)}</div>
        <div class="kpi-sub">
          <span class="kpi-badge ${yoyDespacho.isUp ? 'badge-up' : 'badge-down'}">
            <i class="fa-solid fa-arrow-${yoyDespacho.isUp ? 'trend-up' : 'trend-down'}"></i> ${yoyDespacho.pct}
          </span>
          <span>vs ${fmt(despachoPrev)} (${prevYear})</span>
        </div>
      </div>

      <div class="kpi-card kpi-inventario">
        <div class="kpi-title"><i class="fa-solid fa-warehouse" style="color:#059669;"></i> ${invLabel}</div>
        <div class="kpi-value">${fmt(invCurr)}</div>
        <div class="kpi-sub">
          <span class="kpi-badge ${yoyInv.isUp ? 'badge-up' : 'badge-down'}">
            <i class="fa-solid fa-arrow-${yoyInv.isUp ? 'trend-up' : 'trend-down'}"></i> ${yoyInv.pct}
          </span>
          <span>vs ${fmt(invPrev)} (${prevYear})</span>
        </div>
      </div>
    `;
  }

  // ══════════════════════════════════════════════
  // TABLA DETALLE CORPORATIVO (MENSUAL)
  // ══════════════════════════════════════════════
  function renderTableMonth(prefix, monthsToRender, monthDataMap, currentYear, prevYear) {
    const container = document.getElementById(`table${prefix}Container`);
    if (!container) return;

    const isFiltering = selectedDivisions.size > 0 && selectedDivisions.size < 12;
    const sortedCodes = Array.from(selectedDivisions).sort();
    const divTableTag = isFiltering
      ? ` · Filtrando ${sortedCodes.length} ${sortedCodes.length === 1 ? 'División' : 'Divisiones'} (${sortedCodes.join(', ')})`
      : '';

    let html = `
      <div class="table-card-header">
        <div class="table-wrapper-title">
          <i class="fa-solid fa-table-list text-primary"></i>
          <span>Detalle Corporativo Mensual (${currentYear} vs ${prevYear}) · ${monthsToRender.length} Meses Seleccionados${divTableTag}</span>
        </div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <button class="btn-table-copy" data-tp-action="copy-corp-slide" data-prefix="${escapeHtml(prefix)}" title="Copiar diapositiva ejecutiva completa (Título + KPIs + Tabla) para PowerPoint" style="background: linear-gradient(135deg, #1d4ed8, #2563eb); color:#ffffff; border-color:#1e40af; font-weight:700; box-shadow: 0 2px 6px rgba(37,99,235,0.25);">
            <i class="fa-solid fa-file-powerpoint"></i> Copiar Diapositiva (Título + KPIs + Tabla)
          </button>
          <button class="btn-table-copy" data-tp-action="copy-corp-table" data-prefix="${escapeHtml(prefix)}" title="Copiar solo la tabla desde 'Área' como imagen para PowerPoint">
            <i class="fa-solid fa-table"></i> Copiar Solo Tabla (desde Área)
          </button>
          <span class="table-scroll-hint">
            <i class="fa-solid fa-arrows-left-right text-primary"></i> Desliza para ver más meses
          </span>
        </div>
      </div>
      <div class="table-scroll-wrapper">
        <table class="data-table" id="tableCorporateWeekly_${prefix}">
          <thead>
            <tr>
              <th class="col-sticky">Área</th>
    `;

    monthsToRender.forEach(m => {
      const mShort = MONTH_NAMES_SHORT[m];
      const mFull = MONTH_NAMES_FULL[m];
      html += `
        <th title="${mFull} ${currentYear}">
          <div class="th-week">${mShort}</div>
          <div class="th-month">${currentYear}</div>
        </th>`;
    });
    html += `<th class="col-promedio">Total Acum.</th></tr></thead><tbody>`;

    const metrics = [
      { keyCurr: 'recibo2026', keyPlan: 'planRecibo', keyPrev: 'recibo2025', isInv: false, label: '📦 RECIBO', color: '#2563eb' },
      { keyCurr: 'despacho2026', keyPlan: 'planDespacho', keyPrev: 'despacho2025', isInv: false, label: '🚛 DESPACHO', color: '#ea580c' },
      { keyCurr: 'inv2026', keyPlan: 'planInv', keyPrev: 'inv2025', isInv: true, label: '📊 INVENTARIO', color: '#059669' }
    ];

    metrics.forEach(m => {
      // 1. Fila Actual (Real)
      html += `<tr><td class="col-sticky" style="color:${m.color}; font-weight:700;" title="${m.label} (Real ${currentYear})">${m.label}</td>`;
      let sumCurr = 0;
      let lastVal = 0;
      monthsToRender.forEach(mIdx => {
        const val = monthDataMap[mIdx] ? monthDataMap[mIdx][m.keyCurr] : null;
        if (val !== null && val > 0) {
          sumCurr += val;
          lastVal = val;
          html += `<td style="font-weight:600;">${Math.round(val).toLocaleString('es-PE')}</td>`;
        } else {
          html += `<td style="color:#94a3b8;">--</td>`;
        }
      });
      const endValCurr = m.isInv ? lastVal : sumCurr;
      html += `<td class="col-promedio" style="font-weight:800; background:#f1f5f9;">${endValCurr > 0 ? Math.round(endValCurr).toLocaleString('es-PE') : '--'}</td></tr>`;

      // 2. Fila Plan Objetivo
      html += `<tr style="color:#0284c7; background:rgba(239, 246, 255, 0.35);"><td class="col-sticky" style="font-weight:600; padding-left: 14px; color:#0284c7; background:#eff6ff;" title="Plan Objetivo ${currentYear}">└ Plan Objetivo</td>`;
      let sumPlan = 0;
      let lastPlan = 0;
      monthsToRender.forEach(mIdx => {
        const val = monthDataMap[mIdx] ? monthDataMap[mIdx][m.keyPlan] : 0;
        if (val > 0) {
          sumPlan += val;
          lastPlan = val;
          html += `<td>${Math.round(val).toLocaleString('es-PE')}</td>`;
        } else {
          html += `<td style="color:#94a3b8;">--</td>`;
        }
      });
      const endValPlan = m.isInv ? lastPlan : sumPlan;
      html += `<td class="col-promedio" style="font-weight:700; background:#eff6ff;">${endValPlan > 0 ? Math.round(endValPlan).toLocaleString('es-PE') : '--'}</td></tr>`;

      // 3. Fila Año Anterior
      html += `<tr style="color:#64748b;"><td class="col-sticky" style="font-weight:600; padding-left: 14px; color:#64748b; background:#f8fafc;" title="Real ${prevYear}">└ Real ${prevYear}</td>`;
      let sumPrev = 0;
      let lastPrev = 0;
      monthsToRender.forEach(mIdx => {
        const val = monthDataMap[mIdx] ? monthDataMap[mIdx][m.keyPrev] : 0;
        if (val > 0) {
          sumPrev += val;
          lastPrev = val;
          html += `<td>${Math.round(val).toLocaleString('es-PE')}</td>`;
        } else {
          html += `<td style="color:#94a3b8;">--</td>`;
        }
      });
      const endValPrev = m.isInv ? lastPrev : sumPrev;
      html += `<td class="col-promedio" style="font-weight:700; background:#f8fafc;">${endValPrev > 0 ? Math.round(endValPrev).toLocaleString('es-PE') : '--'}</td></tr>`;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
  }

  // ══════════════════════════════════════════════
  // TABLA MOVIMIENTOS POR DIVISIÓN (MENSUAL)
  // ══════════════════════════════════════════════
  function renderDivisionsTableMonth(prefix, monthsToRender, currentYear, dataMap, dataMonths, lastDataWeek) {
    const container = document.getElementById(`tableDivisions${prefix}Container`);
    if (!container) return;

    const currentView = divTableProcess[prefix] || 'all';
    const isFiltering = selectedDivisions.size > 0 && selectedDivisions.size < 12;

    const defaultDivs = prefix === 'Frescos'
      ? ['J01', 'J03', 'J04', 'J05', 'J06', 'J07']
      : ['J01', 'J02', 'J05', 'J06', 'J07', 'J08', 'J09', 'J10', 'J11', 'J12'];

    let divCodes = [...defaultDivs];
    if (isFiltering) {
      const activeInCd = defaultDivs.filter(c => selectedDivisions.has(c));
      if (activeInCd.length > 0) {
        divCodes = activeInCd;
      }
    }

    // Meses de comparación para tendencia
    const dataMonthsInRender = monthsToRender.filter(m => dataMonths.includes(m));
    const M_last = dataMonthsInRender.length > 0 ? dataMonthsInRender[dataMonthsInRender.length - 1] : (dataMonths[dataMonths.length - 1] ?? 0);
    const M_prev = dataMonthsInRender.length > 1 ? dataMonthsInRender[dataMonthsInRender.length - 2] : Math.max(0, M_last - 1);

    const procConfigs = [
      { key: 'recibo', title: 'Recibo (Entradas)', icon: '📦', color: '#2563eb', cardCls: 'division-process-recibo', badge: 'Cajas / Mes' },
      { key: 'despacho', title: 'Despacho (Salidas)', icon: '🚛', color: '#ea580c', cardCls: 'division-process-despacho', badge: 'Cajas / Mes' },
      { key: 'inventario', title: 'Inventario (Stock)', icon: '📊', color: '#059669', cardCls: 'division-process-inventario', badge: 'Stock Cierre de Mes' }
    ];

    const procsToRender = currentView === 'all'
      ? procConfigs
      : procConfigs.filter(p => p.key === currentView);

    let topHeaderHtml = `
      <div class="table-card-header" style="flex-wrap:wrap; gap:12px; margin-bottom:14px;">
        <div class="table-wrapper-title">
          <i class="fa-solid fa-boxes-stacked text-primary"></i>
          <span>Movimiento de Cajas por División · Año ${currentYear} · ${monthsToRender.length} Meses Seleccionados</span>
          ${isFiltering ? `<span style="font-size:0.75rem; background:#eff6ff; color:#1d4ed8; padding:2px 8px; border-radius:12px; border:1px solid #bfdbfe; font-weight:700;">Filtrando ${divCodes.length} div.</span>` : ''}
        </div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <button class="btn-table-copy" data-tp-action="copy-active-div-table" data-prefix="${escapeHtml(prefix)}" title="Copiar tabla de división como imagen para PowerPoint">
            <i class="fa-solid fa-camera"></i> ${currentView === 'all' ? 'Diapositiva 3 Tablas (16:9)' : 'Copiar Imagen'}
          </button>
          <div class="division-view-pills">
            <button class="division-view-pill ${currentView === 'all' ? 'active' : ''}" data-tp-div-view="all" data-prefix="${escapeHtml(prefix)}">
              <i class="fa-solid fa-table-columns"></i> Todos (3 en 1)
            </button>
            <button class="division-view-pill ${currentView === 'recibo' ? 'active' : ''}" data-tp-div-view="recibo" data-prefix="${escapeHtml(prefix)}">
              📦 Recibo
            </button>
            <button class="division-view-pill ${currentView === 'despacho' ? 'active' : ''}" data-tp-div-view="despacho" data-prefix="${escapeHtml(prefix)}">
              🚛 Despacho
            </button>
            <button class="division-view-pill ${currentView === 'inventario' ? 'active' : ''}" data-tp-div-view="inventario" data-prefix="${escapeHtml(prefix)}">
              📊 Inventario
            </button>
          </div>
          <span class="table-scroll-hint">
            <i class="fa-solid fa-arrows-left-right text-primary"></i> Desliza para ver más meses
          </span>
        </div>
      </div>
    `;

    let tablesHtml = '';
    if (currentView === 'all') {
      tablesHtml += `<div class="divisions-multi-table-wrap">`;
    }

    procsToRender.forEach(proc => {
      const cardId = `divProcCard_${prefix}_${proc.key}`;
      const isInv = proc.key === 'inventario';
      tablesHtml += `
        <div class="division-process-table-card" id="${cardId}" style="${currentView !== 'all' ? 'width:100%;' : ''}">
          <div class="division-process-header ${proc.cardCls}">
            <div style="display:flex; align-items:center; gap:8px;">
              <span>${proc.icon}</span>
              <span>${proc.title} ${currentYear}</span>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:0.72rem; font-weight:700; opacity:0.85;">
                ${proc.badge}
              </span>
              <button class="btn-chart-copy" data-tp-copy-card="${escapeHtml(cardId)}" data-card-title="${escapeHtml(`${proc.title} ${currentYear}`)}" title="Copiar esta tabla de ${escapeHtml(proc.title)} como imagen para PowerPoint">
                <i class="fa-solid fa-camera"></i> Copiar Imagen
              </button>
            </div>
          </div>
          <div class="table-scroll-wrapper">
            <table class="data-table" id="divProcTable_${prefix}_${proc.key}">
              <thead>
                <tr>
                  <th class="col-sticky col-division-code">Div.</th>
      `;

      monthsToRender.forEach(m => {
        const mShort = MONTH_NAMES_SHORT[m];
        const isLast = (m === M_last);
        tablesHtml += `
          <th title="${MONTH_NAMES_FULL[m]} ${currentYear}" ${isLast ? 'style="background:#eff6ff;"' : ''}>
            <div class="th-week" ${isLast ? 'style="color:#2563eb;"' : ''}>${mShort}</div>
            <div class="th-month">${currentYear}</div>
          </th>`;
      });

      tablesHtml += `
                  <th style="min-width:115px; background:#f8fafc;" title="Varianza comparativa ${MONTH_NAMES_SHORT[M_last]} vs ${MONTH_NAMES_SHORT[M_prev]}">
                    <div>Varianza</div>
                    <div style="font-size:0.68rem; font-weight:700; color:#64748b;">${MONTH_NAMES_SHORT[M_last]} vs ${MONTH_NAMES_SHORT[M_prev]}</div>
                  </th>
                </tr>
              </thead>
              <tbody>
      `;

      // Acumuladores de totales por mes
      const monthTotals = {};
      monthsToRender.forEach(m => { monthTotals[m] = 0; });

      divCodes.forEach(code => {
        const fullName = DIVISION_NAMES[code] || '';
        tablesHtml += `<tr>`;
        tablesHtml += `
          <td class="col-sticky col-division-code" title="${code} - ${fullName}">
            ${code}
          </td>
        `;

        let valLastM = 0;
        let valPrevM = 0;

        monthsToRender.forEach(m => {
          const isDataMonth = dataMonths.includes(m);
          let val = 0;

          if (isDataMonth) {
            // Obtener semanas cerradas del mes m (solo semanas con datos reales <= lastDataWeek)
            const maxW = lastDataWeek || 53;
            const weeksInMonth = [];
            for (let w = 1; w <= maxW; w++) {
              if (getMonthForWeek(w, currentYear) === m) {
                if (dataMap[`${currentYear}-${w}`]) weeksInMonth.push(w);
              }
            }

            if (isInv) {
              // Inventario: stock de cierre (foto del stock) de la última semana cerrada disponible con datos
              for (let i = weeksInMonth.length - 1; i >= 0; i--) {
                const w = weeksInMonth[i];
                const v = getDivVal(prefix, code, 'inventario', `${currentYear}-${w}`, dataMap);
                if (v > 0) {
                  val = v;
                  break;
                }
              }
              if (val === 0 && weeksInMonth.length > 0) {
                const lastW = weeksInMonth[weeksInMonth.length - 1];
                val = getDivVal(prefix, code, 'inventario', `${currentYear}-${lastW}`, dataMap);
              }
            } else {
              // Recibo o Despacho: SUMA TOTAL DE CAJAS DEL MES
              weeksInMonth.forEach(w => {
                val += getDivVal(prefix, code, proc.key, `${currentYear}-${w}`, dataMap);
              });
            }
          }

          monthTotals[m] += val;
          if (m === M_last) valLastM = val;
          if (m === M_prev) valPrevM = val;

          const isLastCol = (m === M_last);
          tablesHtml += `<td style="font-weight:600; ${isLastCol ? 'background:rgba(239, 246, 255, 0.4);' : ''}">${val > 0 ? Math.round(val).toLocaleString('es-PE') : '-'}</td>`;
        });

        // Columna de Tendencia
        let trendHtml = '<span style="color:#94a3b8; font-size:0.75rem;">--</span>';
        if (valPrevM > 0 && valLastM > 0) {
          const diff = ((valLastM - valPrevM) / valPrevM) * 100;
          const isUp = diff >= 0;
          const cls = isUp ? 'trend-pill-up' : 'trend-pill-down';
          const icon = isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down';
          const sign = isUp ? '+' : '';
          trendHtml = `
            <span class="trend-pill ${cls}">
              <i class="fa-solid ${icon}"></i> ${sign}${diff.toFixed(1)}%
            </span>
          `;
        }
        tablesHtml += `<td style="text-align:center; background:#f8fafc;">${trendHtml}</td>`;
        tablesHtml += `</tr>`;
      });

      // Fila de TOTAL
      tablesHtml += `</tbody><tfoot><tr class="row-total">`;
      tablesHtml += `<td class="col-sticky col-division-code" style="font-weight:800; background:#f1f5f9;">Total</td>`;

      let totLastM = 0;
      let totPrevM = 0;

      monthsToRender.forEach(m => {
        const tVal = monthTotals[m];
        if (m === M_last) totLastM = tVal;
        if (m === M_prev) totPrevM = tVal;
        const isLastCol = (m === M_last);
        tablesHtml += `<td style="font-weight:800; ${isLastCol ? 'background:rgba(219, 234, 254, 0.5);' : ''}">${tVal > 0 ? Math.round(tVal).toLocaleString('es-PE') : '-'}</td>`;
      });

      let totTrendHtml = '<span style="color:#94a3b8;">--</span>';
      if (totPrevM > 0 && totLastM > 0) {
        const diff = ((totLastM - totPrevM) / totPrevM) * 100;
        const isUp = diff >= 0;
        const cls = isUp ? 'trend-pill-up' : 'trend-pill-down';
        const icon = isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down';
        const sign = isUp ? '+' : '';
        totTrendHtml = `
          <span class="trend-pill ${cls}" style="font-size:0.75rem; padding:3px 8px;">
            <i class="fa-solid ${icon}"></i> ${sign}${diff.toFixed(1)}%
          </span>
        `;
      }
      tablesHtml += `<td style="text-align:center; background:#f1f5f9;">${totTrendHtml}</td>`;
      tablesHtml += `</tr></tfoot></table></div></div>`;
    });

    if (currentView === 'all') {
      tablesHtml += `</div>`;
    }

    // Glosario lateral
    let glossaryHtml = `
      <div class="divisions-glossary-card" id="glossaryCard_${prefix}">
        <div class="glossary-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <i class="fa-solid fa-book-bookmark text-primary"></i>
            <span>Glosario Divisiones</span>
          </div>
          <button class="btn-table-copy" data-tp-copy-glossary="${escapeHtml(prefix)}" title="Copiar Glosario como imagen para PowerPoint" style="padding:4px 9px; font-size:0.75rem;">
            <i class="fa-solid fa-camera"></i> Copiar
          </button>
        </div>
        <div class="table-scroll-wrapper" style="max-height: 480px; overflow-y: auto;">
          <table class="glossary-table">
            <thead>
              <tr>
                <th style="width:50px; text-align:center;">Cód.</th>
                <th>Nombre Oficial</th>
              </tr>
            </thead>
            <tbody>
    `;

    defaultDivs.forEach(c => {
      const name = DIVISION_NAMES[c] || '';
      const isSel = selectedDivisions.has(c);
      glossaryHtml += `
        <tr class="${isSel ? 'glossary-row-highlight' : ''}">
          <td style="text-align:center;">
            <span class="div-code-badge" style="font-size:0.75rem; padding:2px 6px;">${c}</span>
          </td>
          <td style="font-weight:600; font-size:0.8rem; color:#1e293b;">
            ${name}
          </td>
        </tr>
      `;
    });

    glossaryHtml += `
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = `
      ${topHeaderHtml}
      <div class="division-section-content">
        <div class="division-tables-main">
          ${tablesHtml}
        </div>
        <div class="division-glossary-sidebar">
          ${glossaryHtml}
        </div>
      </div>
    `;
  }

  // ══════════════════════════════════════════════
  // NOTIFICACIONES FLOTANTES (TOAST)
  // ══════════════════════════════════════════════
  function showToast(msg, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icon = type === 'success' ? 'fa-circle-check' : (type === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-info');
    const iconEl = document.createElement('i');
    iconEl.className = `fa-solid ${icon}`;
    const spanEl = document.createElement('span');
    spanEl.textContent = msg;
    toast.appendChild(iconEl);
    toast.appendChild(spanEl);
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  // ══════════════════════════════════════════════
  // LIMPIEZA Y PARSEO ROBUSTO DE NÚMEROS (ES/EN)
  // ══════════════════════════════════════════════
  function cleanNumber(val) {
    if (val === null || val === undefined) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    let str = String(val).trim().replace(/[^\d.,\-]/g, '');
    if (!str) return 0;
    if (str.includes('.') && str.includes(',')) {
      if (str.indexOf('.') < str.indexOf(',')) {
        str = str.replace(/\./g, '').replace(',', '.');
      } else {
        str = str.replace(/,/g, '');
      }
    } else if (str.includes(',')) {
      const parts = str.split(',');
      if (parts.length === 2 && parts[1].length <= 2) {
        str = str.replace(',', '.');
      } else {
        str = str.replace(/,/g, '');
      }
    } else if (str.includes('.')) {
      const parts = str.split('.');
      if (parts.length === 2 && parts[1].length === 3) {
        str = str.replace(/\./g, '');
      } else if (parts.length > 2) {
        str = str.replace(/\./g, '');
      }
    }
    const n = parseFloat(str);
    return isNaN(n) ? 0 : n;
  }

  // ══════════════════════════════════════════════
  // BOTONES PARA COPIAR INFORMACIÓN DE THROUGHPUT (EXCEL / REPORTES)
  // ══════════════════════════════════════════════
  function fallbackClipboardCopy(text, onSuccess, onError) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.top = '0';
      textarea.style.left = '0';
      textarea.style.width = '2em';
      textarea.style.height = '2em';
      textarea.style.padding = '0';
      textarea.style.border = 'none';
      textarea.style.outline = 'none';
      textarea.style.boxShadow = 'none';
      textarea.style.background = 'transparent';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (successful) {
        if (onSuccess) onSuccess();
      } else {
        if (onError) onError();
      }
    } catch (err) {
      if (onError) onError(err);
    }
  }

  window.copyThroughputProcess = function (processKey) {
    const isFrescos = document.getElementById('tab-frescos')?.classList.contains('active');
    const prefix = isFrescos ? 'Frescos' : 'Secos';
    const cdData = isFrescos ? window.dataFrescos : window.dataSecos;

    if (!cdData || !cdData.rows || cdData.rows.length === 0) {
      showToast('No hay datos disponibles para copiar', 'danger');
      return;
    }

    const cols = resolveColumns(cdData.headers, cdData.rows);
    const procNames = {
      recibo: { name: 'RECIBO (ENTRADAS)', col: cols.recibo, planCol: cols.planRecibo, icon: '📦' },
      despacho: { name: 'DESPACHO (SALIDAS)', col: cols.despacho, planCol: cols.planDespacho, icon: '🚛' },
      inventario: { name: 'INVENTARIO (STOCK)', col: cols.inventario, planCol: cols.planInv, icon: '📊' }
    };
    const procInfo = procNames[processKey] || procNames.recibo;

    // Obtener semanas cerradas
    const allParsed = [];
    cdData.rows.forEach(row => {
      const label = row[cols.timeCol];
      if (!label) return;
      const parsed = parseWeekLabel(label);
      if (!parsed || isNaN(parsed.week) || isNaN(parsed.year)) return;
      allParsed.push({
        label,
        week: parsed.week,
        year: parsed.year,
        recibo: parseFloat(row[cols.recibo]) || 0,
        despacho: parseFloat(row[cols.despacho]) || 0,
        inventario: parseFloat(row[cols.inventario]) || 0,
        planRecibo: parseFloat(row[cols.planRecibo]) || 0,
        planDespacho: parseFloat(row[cols.planDespacho]) || 0,
        planInv: parseFloat(row[cols.planInv]) || 0
      });
    });

    const currentYear = Math.max(...allParsed.map(r => r.year));
    const prevYear = currentYear - 1;
    const currentYearRows = allParsed.filter(r => r.year === currentYear).sort((a, b) => a.week - b.week);

    let lastDataWeek = 0;
    for (let i = currentYearRows.length - 1; i >= 0; i--) {
      const r = currentYearRows[i];
      if (r.recibo > 0 || r.despacho > 0 || r.inventario > 0) {
        lastDataWeek = r.week;
        break;
      }
    }
    if (lastDataWeek === 0 && currentYearRows.length > 0) {
      lastDataWeek = currentYearRows[currentYearRows.length - 1].week;
    }

    const closedWeeks = [];
    const startWeek = Math.max(1, lastDataWeek - 7);
    for (let w = startWeek; w <= lastDataWeek; w++) {
      closedWeeks.push(w);
    }
    const tableWeeks = closedWeeks;
    const W_last = tableWeeks.length > 0 ? tableWeeks[tableWeeks.length - 1] : lastDataWeek;
    const W_prev = tableWeeks.length > 1 ? tableWeeks[tableWeeks.length - 2] : Math.max(1, W_last - 1);

    const dataMap = {};
    allParsed.forEach(r => {
      dataMap[`${r.year}-${r.week}`] = r;
    });

    // Construir texto en formato TSV (Tab-Separated Values) compatible 100% con Excel
    let tsv = `THROUGHPUT CD ${prefix.toUpperCase()} - ${procInfo.name}\tAño ${currentYear} vs ${prevYear}\n`;
    tsv += `Filtro: Últimas ${tableWeeks.length} Semanas Cerradas (S${tableWeeks[0]} a S${tableWeeks[tableWeeks.length - 1]})\n\n`;

    // ── SECCIÓN 1: DETALLE CORPORATIVO SEMANAL ──
    tsv += `1. DETALLE CORPORATIVO SEMANAL\n`;
    tsv += `Concepto\t` + tableWeeks.map(w => `S${w}`).join('\t') + `\tPromedio\n`;

    // Real 2026
    let sumReal = 0, countReal = 0;
    const realVals = tableWeeks.map(w => {
      const val = dataMap[`${currentYear}-${w}`] ? dataMap[`${currentYear}-${w}`][processKey] : 0;
      sumReal += val;
      if (val > 0) countReal++;
      return Math.round(val);
    });
    const avgReal = countReal > 0 ? Math.round(sumReal / countReal) : 0;
    tsv += `${procInfo.name} ${currentYear}\t` + realVals.join('\t') + `\t${avgReal}\n`;

    // Plan Objetivo 2026
    const planKey = processKey === 'recibo' ? 'planRecibo' : (processKey === 'despacho' ? 'planDespacho' : 'planInv');
    let sumPlan = 0, countPlan = 0;
    const planVals = tableWeeks.map(w => {
      const val = dataMap[`${currentYear}-${w}`] ? dataMap[`${currentYear}-${w}`][planKey] : 0;
      sumPlan += val;
      if (val > 0) countPlan++;
      return val > 0 ? Math.round(val) : '';
    });
    const avgPlan = countPlan > 0 ? Math.round(sumPlan / countPlan) : '';
    tsv += `Plan Objetivo ${currentYear}\t` + planVals.join('\t') + `\t${avgPlan}\n`;

    // Real 2025
    let sumPrev = 0, countPrev = 0;
    const prevVals = tableWeeks.map(w => {
      const val = dataMap[`${prevYear}-${w}`] ? dataMap[`${prevYear}-${w}`][processKey] : 0;
      sumPrev += val;
      if (val > 0) countPrev++;
      return val > 0 ? Math.round(val) : '';
    });
    const avgPrev = countPrev > 0 ? Math.round(sumPrev / countPrev) : '';
    tsv += `Real ${prevYear}\t` + prevVals.join('\t') + `\t${avgPrev}\n\n`;

    // ── SECCIÓN 2: MOVIMIENTOS POR DIVISIÓN (AÑO ACTUAL) ──
    tsv += `2. MOVIMIENTOS POR DIVISIÓN - ${procInfo.name} ${currentYear}\n`;
    tsv += `División\tNombre Completo\t` + tableWeeks.map(w => `S${w}`).join('\t') + `\tTendencia (S${W_last} vs S${W_prev})\tPromedio\n`;

    const defaultDivs = prefix === 'Frescos'
      ? ['J01', 'J03', 'J04', 'J05', 'J06', 'J07']
      : ['J01', 'J02', 'J05', 'J06', 'J07', 'J08', 'J09', 'J10', 'J11', 'J12'];

    const divWeekTotals = {};
    tableWeeks.forEach(w => { divWeekTotals[w] = 0; });
    let divGrandTotal = 0;

    defaultDivs.forEach(code => {
      const name = DIVISION_NAMES[code] || '';
      let sumDiv = 0, countDiv = 0;
      const vals = tableWeeks.map(w => {
        const v = getDivVal(prefix, code, processKey, `${currentYear}-${w}`, dataMap);
        sumDiv += v;
        divWeekTotals[w] += v;
        if (v > 0) countDiv++;
        return v > 0 ? Math.round(v) : 0;
      });

      const vLast = getDivVal(prefix, code, processKey, `${currentYear}-${W_last}`, dataMap);
      const vPrev = getDivVal(prefix, code, processKey, `${currentYear}-${W_prev}`, dataMap);
      let trendStr = '--';
      if (vPrev > 0) {
        const pct = ((vLast - vPrev) / vPrev) * 100;
        trendStr = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
      }

      const avgDiv = countDiv > 0 ? Math.round(sumDiv / countDiv) : 0;
      divGrandTotal += sumDiv;

      tsv += `${code}\t${name}\t` + vals.join('\t') + `\t${trendStr}\t${avgDiv}\n`;
    });

    // Fila Total Divisiones
    const totLast = divWeekTotals[W_last] || 0;
    const totPrev = divWeekTotals[W_prev] || 0;
    let totTrendStr = '--';
    if (totPrev > 0) {
      const totPct = ((totLast - totPrev) / totPrev) * 100;
      totTrendStr = `${totPct >= 0 ? '+' : ''}${totPct.toFixed(1)}%`;
    }
    const avgGrand = tableWeeks.length > 0 ? Math.round(divGrandTotal / tableWeeks.length) : 0;
    tsv += `TOTAL\tTotal ${procInfo.name}\t` + tableWeeks.map(w => Math.round(divWeekTotals[w] || 0)).join('\t') + `\t${totTrendStr}\t${avgGrand}\n`;

    // Función de éxito para copiar
    const onCopySuccess = () => {
      showToast(`¡Datos de ${procInfo.name} (CD ${prefix.toUpperCase()}) copiados al portapapeles! Listo para pegar en Excel (Ctrl + V).`, 'success', 4000);

      // Feedback visual en botones
      document.querySelectorAll(`.btn-copy-${processKey}, .btn-chart-copy`).forEach(btn => {
        const origHtml = btn.innerHTML;
        btn.innerHTML = `<i class="fa-solid fa-check"></i> ¡Copiado!`;
        btn.style.filter = 'brightness(1.15)';
        setTimeout(() => {
          btn.innerHTML = origHtml;
          btn.style.filter = '';
        }, 1800);
      });
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tsv).then(onCopySuccess).catch(() => {
        fallbackClipboardCopy(tsv, onCopySuccess, () => {
          showToast('No se pudo copiar automáticamente. Por favor inténtalo de nuevo.', 'danger');
        });
      });
    } else {
      fallbackClipboardCopy(tsv, onCopySuccess, () => {
        showToast('No se pudo copiar automáticamente. Por favor inténtalo de nuevo.', 'danger');
      });
    }
  };

  // ══════════════════════════════════════════════
  // COPIAR ELEMENTOS (TABLAS Y GRÁFICOS) COMO IMAGEN PARA POWERPOINT
  // ══════════════════════════════════════════════
  let isCopyingImageInProgress = false;

  function roundRect(ctx, x, y, w, h, r, fill = true, stroke = true) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function ensureHtml2Canvas() {
    return new Promise((resolve, reject) => {
      if (window.html2canvas) return resolve(window.html2canvas);
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
      s.integrity = 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H';
      s.crossOrigin = 'anonymous';
      s.onload = () => resolve(window.html2canvas);
      s.onerror = (e) => reject(new Error('No se pudo cargar la librería html2canvas'));
      document.head.appendChild(s);
    });
  }

  // Escribe un blob de imagen PNG en el portapapeles. BAJO NINGUNA CIRCUNSTANCIA DESCARGA ARCHIVOS.
  async function writeBlobToClipboard(blob, labelName) {
    if (!blob) {
      showToast('Error al generar la imagen', 'danger');
      return;
    }
    try {
      if (window.focus) window.focus();
      if (navigator.clipboard && window.ClipboardItem) {
        const item = new ClipboardItem({ 'image/png': blob });
        await navigator.clipboard.write([item]);
        showToast(`¡Imagen de ${labelName} copiada! Lista para pegar en PowerPoint (Ctrl + V)`, 'success', 4500);
      } else {
        showToast('El portapapeles de imágenes no está disponible en este navegador.', 'danger', 4000);
      }
    } catch (clipErr) {
      console.warn('Error al escribir imagen en el portapapeles:', clipErr);
      if (!document.hasFocus()) {
        showToast('⚠️ La ventana del navegador perdió el foco antes de terminar el copiado. Por seguridad de Windows, mantén la ventana abierta durante 1 segundo al presionar copiar.', 'warning', 6000);
      } else {
        showToast('No se pudo copiar la imagen al portapapeles. Vuelve a intentarlo.', 'danger', 4000);
      }
    }
  }

  // Dibuja una leyenda corporativa ejecutiva en la cabecera de la tarjeta (Canvas 2D nativo)
  function drawSlideHeaderLegend(ctx, chartInstance, centerX, centerY) {
    if (!chartInstance || !chartInstance.data || !chartInstance.data.datasets) return;
    const datasets = chartInstance.data.datasets;
    if (datasets.length === 0) return;

    const items = datasets.map(ds => {
      const isLine = ds.type === 'line';
      return {
        label: ds.label || '',
        color: isLine ? (ds.borderColor || '#0284c7') : (ds.backgroundColor || '#2563eb'),
        isLine: isLine
      };
    }).filter(item => item.label);

    if (items.length === 0) return;

    ctx.save();
    ctx.font = '700 15px Inter, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';

    const itemGap = 32;
    const swatchTextGap = 8;
    const itemWidths = items.map(item => {
      const swatchW = item.isLine ? 22 : 14;
      const textW = ctx.measureText(item.label).width;
      return swatchW + swatchTextGap + textW;
    });

    const totalWidth = itemWidths.reduce((a, b) => a + b, 0) + (itemGap * (items.length - 1));
    let curX = Math.round(centerX - (totalWidth / 2));

    items.forEach((item, idx) => {
      const swatchW = item.isLine ? 22 : 14;

      if (item.isLine) {
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(curX, centerY);
        ctx.lineTo(curX + swatchW, centerY);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(curX + (swatchW / 2), centerY, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = item.color;
        roundRect(ctx, curX, centerY - 6.5, swatchW, 13, 3, true, false);
        ctx.restore();
      }

      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, curX + swatchW + swatchTextGap, centerY);

      curX += itemWidths[idx] + itemGap;
    });

    ctx.restore();
  }

  // 1. Copiar Slide Completo 3 en 1 Panorámico 16:9 (Widescreen 1920x1080) Ultrarrápido (<20ms, sin esperas ni errores de foco)
  // Renderiza un gráfico Chart.js a un canvas estático del tamaño exacto de destino con barras estilizadas, altas y números claros
  function createSlideChartCanvas(srcChart, targetW, targetH, fallbackCanvas, customOptions = {}) {
    if (!srcChart || !srcChart.data) {
      return fallbackCanvas || null;
    }
    try {
      const scale = 2; // Retina 2x
      const canvasW = Math.round(targetW * scale);
      const canvasH = Math.round(targetH * scale);
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = canvasW;
      tempCanvas.height = canvasH;

      const labelCount = srcChart.data?.labels?.length || 12;
      const pxPerCategory = (canvasW - (80 * scale)) / Math.max(1, labelCount);

      // Barras esbeltas y elegantes ("largas"), con proporción armónica vertical (1:4 a 1:5)
      // En 2x: ~100-110px (en 1x: ~50-55px de ancho) frente a más de 450px de altura útil
      const optimalBarThickness = Math.min(110, Math.max(68, Math.floor(pxPerCategory * 0.36)));

      // Fuentes calibradas en escala real 2x (se duplican para que en el slide 1920x1080 sean GRANDES y de alta legibilidad ejecutiva)
      let barFontSize2x = 32;      // 16px en el slide
      let planFontSize2x = 26;     // 13px en el slide
      let xTickFontSize2x = 28;    // 14px en el slide
      let yTickFontSize2x = 24;    // 12px en el slide

      if (labelCount <= 6) {
        barFontSize2x = 38;
        planFontSize2x = 30;
        xTickFontSize2x = 32;
      } else if (labelCount <= 10) {
        barFontSize2x = 34;
        planFontSize2x = 28;
        xTickFontSize2x = 30;
      } else if (labelCount <= 14) {
        barFontSize2x = 32;
        planFontSize2x = 26;
        xTickFontSize2x = 28;
      } else {
        barFontSize2x = 28;
        planFontSize2x = 24;
        xTickFontSize2x = 24;
      }

      const showLegend = customOptions.showLegend === true;

      // Datasets calibrados con proporciones armónicas de altura y barras altas ("largas")
      const slideDatasets = srcChart.data.datasets.map((ds, dsIdx) => {
        const copy = { ...ds };
        const isBar = ds.type === 'bar' || !ds.type;
        const isLine = ds.type === 'line';

        if (isBar) {
          copy.maxBarThickness = optimalBarThickness;
          copy.barPercentage = 0.90;
          copy.categoryPercentage = 0.82;
          copy.borderRadius = 6;

          const isDarkBar = dsIdx === 1 || (ds.label && (ds.label.includes('2026') || ds.label.includes('Actual')));
          copy.datalabels = {
            display: true,
            clip: false,
            clamp: false,
            anchor: (c) => {
              const val = c.dataset.data[c.dataIndex];
              const yAxis = c.chart?.scales?.y;
              if (!val || val === 0 || !yAxis) return 'center';
              const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
              return h < 70 ? 'end' : 'center';
            },
            align: (c) => {
              const val = c.dataset.data[c.dataIndex];
              const yAxis = c.chart?.scales?.y;
              if (!val || val === 0 || !yAxis) return 'center';
              const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
              return h < 70 ? 'top' : 'center';
            },
            offset: (c) => {
              const val = c.dataset.data[c.dataIndex];
              const yAxis = c.chart?.scales?.y;
              if (!val || val === 0 || !yAxis) return 0;
              const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
              return h < 70 ? 6 : 0;
            },
            color: (c) => {
              const val = c.dataset.data[c.dataIndex];
              const yAxis = c.chart?.scales?.y;
              if (!val || val === 0 || !yAxis) return isDarkBar ? '#ffffff' : '#0f172a';
              const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
              if (h < 70) return '#0f172a';
              return isDarkBar ? '#ffffff' : '#0f172a';
            },
            font: {
              weight: '800',
              size: barFontSize2x,
              family: "'Inter', -apple-system, sans-serif"
            },
            textStrokeColor: (c) => {
              const val = c.dataset.data[c.dataIndex];
              const yAxis = c.chart?.scales?.y;
              if (!val || val === 0 || !yAxis) return isDarkBar ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.98)';
              const h = Math.abs(yAxis.getPixelForValue(0) - yAxis.getPixelForValue(val));
              if (h < 70) return 'rgba(255, 255, 255, 0.98)';
              return isDarkBar ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.98)';
            },
            textStrokeWidth: 4.5,
            formatter: (v) => (v !== null && v !== undefined && v > 0) ? formatNumberBadge(v) : ''
          };
        } else if (isLine) {
          copy.borderWidth = 5;
          copy.pointRadius = 7;
          copy.borderDash = [10, 8];
          copy.datalabels = {
            display: true,
            clip: false,
            clamp: false,
            align: 'top',
            anchor: 'end',
            offset: 6,
            backgroundColor: 'rgba(255, 255, 255, 0.98)',
            borderColor: ds.borderColor || '#0284c7',
            borderWidth: 2.2,
            color: ds.borderColor || '#0284c7',
            font: {
              weight: '800',
              size: planFontSize2x,
              family: "'Inter', -apple-system, sans-serif"
            },
            borderRadius: 6,
            padding: { top: 4, bottom: 4, left: 10, right: 10 },
            formatter: (v) => (v !== null && v !== undefined && v > 0) ? `P: ${formatNumberBadge(v)}` : ''
          };
        }
        return copy;
      });

      // Opciones optimizadas: sin leyenda interna de Chart.js para dar el 100% de altura a las barras
      const slideOptions = {
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        layout: {
          padding: { top: 8, bottom: 4, left: 16, right: 16 }
        },
        plugins: {
          datalabels: {
            display: true,
            clip: false,
            clamp: false
          },
          legend: {
            display: showLegend,
            position: 'top',
            align: 'center',
            labels: {
              usePointStyle: true,
              pointStyle: 'rectRounded',
              font: { size: 24, weight: '700', family: "'Inter', -apple-system, sans-serif" },
              padding: 16,
              boxWidth: 18,
              color: '#0f172a'
            }
          },
          tooltip: { enabled: false }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              maxRotation: 0,
              autoSkip: false,
              font: { weight: '700', size: xTickFontSize2x, family: "'Inter', -apple-system, sans-serif" },
              color: '#0f172a',
              padding: 4
            }
          },
          y: {
            beginAtZero: true,
            grace: '5%',
            grid: {
              color: 'rgba(226, 232, 240, 0.7)',
              lineWidth: 1.5
            },
            ticks: {
              font: { size: yTickFontSize2x, weight: '700', family: "'Inter', -apple-system, sans-serif" },
              color: '#64748b',
              padding: 10,
              callback: (v) => formatNumberBadge(v)
            }
          }
        }
      };

      const tempChart = new Chart(tempCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: srcChart.data.labels,
          datasets: slideDatasets
        },
        options: slideOptions
      });

      tempChart.render();

      const staticCanvas = document.createElement('canvas');
      staticCanvas.width = tempCanvas.width;
      staticCanvas.height = tempCanvas.height;
      const sCtx = staticCanvas.getContext('2d');
      sCtx.drawImage(tempCanvas, 0, 0);

      tempChart.destroy();
      return staticCanvas;
    } catch (e) {
      console.warn('Fallback al canvas original para la diapositiva:', e);
      return fallbackCanvas || null;
    }
  }

  // 1. Copiar Slide Completo 3 en 1 Panorámico 16:9 (Widescreen 1920x1080) Ultrarrápido (<20ms, sin estiramientos)
  window.copyTripleChartsSlideImage = async function () {
    if (isCopyingImageInProgress) {
      showToast('Copiado en proceso, por favor espera un momento...', 'info', 1800);
      return;
    }
    const isFrescos = document.getElementById('tab-frescos')?.classList.contains('active');
    const prefix = isFrescos ? 'Frescos' : 'Secos';

    const cRecibo = document.getElementById(`chart${prefix}Recibo`);
    const cDespacho = document.getElementById(`chart${prefix}Despacho`);
    const cInventario = document.getElementById(`chart${prefix}Inventario`);

    if (!cRecibo || !cDespacho || !cInventario) {
      showToast('No se encontraron los gráficos para la diapositiva', 'danger');
      return;
    }

    isCopyingImageInProgress = true;

    try {
      // Dimensiones Widescreen estándar de PowerPoint 16:9 (1920 x 1080 Full HD con escala Retina 2x)
      const W = 1920;
      const H = 1080;
      const scale = 2;
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.round(W * scale);
      offscreen.height = Math.round(H * scale);
      const ctx = offscreen.getContext('2d');
      ctx.scale(scale, scale);

      // 1. Fondo blanco puro
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // 2. Título principal centrado ejecutiva
      const currentYear = window._cdContext?.[prefix]?.currentYear || 2026;
      const isMonth = timeGranularity === 'month';
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 28px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`THROUGHPUT – CD ${prefix.toUpperCase()} ${currentYear}${isMonth ? ' (MENSUAL)' : ''}`, W / 2, 26);

      // 3. Dibujar los 3 bloques apilados aprovechando al máximo la altura ("largo" y estilizado, jamás aplastado)
      const topMargin = 48;
      const bottomMargin = 14;
      const sideMargin = 28;
      const cardWidth = W - (sideMargin * 2); // 1864px de ancho
      const availableHeight = H - topMargin - bottomMargin; // 1018px
      const gap = 8;
      const cardHeight = Math.floor((availableHeight - (gap * 2)) / 3); // 334px de altura por tarjeta

      const sections = [
        { chartId: `chart${prefix}Recibo`, canvas: cRecibo, title: 'Entradas (Recibo)', color: '#2563eb', badge: isMonth ? 'Cajas / Mes' : 'Cajas / Semana' },
        { chartId: `chart${prefix}Despacho`, canvas: cDespacho, title: 'Salidas (Despacho)', color: '#ea580c', badge: isMonth ? 'Cajas / Mes' : 'Cajas / Semana' },
        { chartId: `chart${prefix}Inventario`, canvas: cInventario, title: 'Inventario Activo', color: '#059669', badge: isMonth ? 'Stock Cierre de Mes' : 'Stock en Cajas' }
      ];

      sections.forEach((sec, idx) => {
        const y0 = topMargin + idx * (cardHeight + gap);

        // Tarjeta contenedor con borde suave
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.2;
        roundRect(ctx, sideMargin, y0, cardWidth, cardHeight, 10, true, true);

        // Cabecera de la sección: Título a la izquierda, Leyenda en el centro, Badge a la derecha
        const headerY = y0 + 19;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = sec.color;
        ctx.font = '800 24px Inter, -apple-system, sans-serif';
        ctx.fillText(sec.title, sideMargin + 20, headerY);

        // Leyenda elegante y nítida en el centro de la cabecera (sin colisión con barras ni líneas del gráfico)
        drawSlideHeaderLegend(ctx, charts[sec.chartId], W / 2, headerY);

        // Badge a la derecha (Notable, grande y destacado)
        ctx.textAlign = 'right';
        ctx.fillStyle = '#475569';
        ctx.font = '700 17px Inter, -apple-system, sans-serif';
        ctx.fillText(sec.badge, sideMargin + cardWidth - 20, headerY);

        // Gráfico renderizado nativamente aprovechando el 100% de altura interna (barras altas y esbeltas)
        const chartX = sideMargin + 10;
        const chartY = y0 + 36;
        const chartW = cardWidth - 20;
        const chartH = cardHeight - 42; // 292px de alto (antes 258px), +100px útiles para las barras

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const chartCanvas = createSlideChartCanvas(charts[sec.chartId], chartW, chartH, sec.canvas, { showLegend: false });
        if (chartCanvas) {
          ctx.drawImage(chartCanvas, chartX, chartY, chartW, chartH);
        }
      });

      offscreen.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, `Diapositiva 3 en 1 Panorámica (CD ${prefix.toUpperCase()})`);

        const btnSlide = document.getElementById('btnCopySlideTriple');
        if (btnSlide) {
          const origHtml = btnSlide.innerHTML;
          btnSlide.innerHTML = `<i class="fa-solid fa-check"></i> ¡Diapositiva Copiada!`;
          setTimeout(() => { btnSlide.innerHTML = origHtml; }, 2500);
        }
      }, 'image/png');

    } catch (err) {
      console.error('Error al componer diapositiva 3 en 1:', err);
      showToast('No se pudo generar la diapositiva 3 en 1.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 300);
    }
  };

  // ══════════════════════════════════════════════
  // RENDERIZADORES NATIVOS CANVAS 2D ULTRARRÁPIDOS (<15ms)
  // ══════════════════════════════════════════════

  // Renderiza una tarjeta de división a Canvas 2D nativo (filas delgadas, sin esperas ni html2canvas)
  function renderDivisionCardToCanvas(cardEl, customOptions = {}) {
    if (!cardEl) return null;
    const headerEl = cardEl.querySelector('.division-process-header');
    let titleText = 'Tabla Divisiones';
    if (headerEl) {
      const leftTitleDiv = headerEl.querySelector('div:first-of-type');
      if (leftTitleDiv) {
        titleText = leftTitleDiv.innerText.replace(/\s+/g, ' ').trim();
      } else {
        const titleSpan = headerEl.querySelector('span:first-of-type');
        titleText = titleSpan ? titleSpan.innerText.trim() : 'Tabla Divisiones';
      }
    }

    let headerBg = '#f8fafc';
    let headerTextCol = '#1e293b';
    let headerBorderCol = '#e2e8f0';

    if (headerEl?.classList.contains('division-process-recibo')) {
      headerBg = '#eff6ff'; headerTextCol = '#1e40af'; headerBorderCol = '#bfdbfe';
    } else if (headerEl?.classList.contains('division-process-despacho')) {
      headerBg = '#fff7ed'; headerTextCol = '#9a3412'; headerBorderCol = '#fed7aa';
    } else if (headerEl?.classList.contains('division-process-inventario')) {
      headerBg = '#ecfdf5'; headerTextCol = '#065f46'; headerBorderCol = '#a7f3d0';
    }

    const table = cardEl.querySelector('table');
    if (!table) return null;

    const thEls = Array.from(table.querySelectorAll('thead th'));
    const colCount = thEls.length;
    if (colCount === 0) return null;

    const colHeaders = thEls.map(th => {
      const weekDiv = th.querySelector('.th-week');
      const monthDiv = th.querySelector('.th-month');
      const isLastWeek = th.style.background?.includes('eff6ff') || th.getAttribute('style')?.includes('eff6ff');
      if (weekDiv) {
        return {
          top: weekDiv.innerText.trim(),
          sub: monthDiv ? monthDiv.innerText.trim() : '',
          isLastWeek: !!isLastWeek,
          type: 'week'
        };
      }
      const divs = th.querySelectorAll('div');
      if (divs.length >= 2) {
        return {
          top: divs[0].innerText.trim(),
          sub: divs[1].innerText.trim(),
          isLastWeek: false,
          type: 'trend'
        };
      }
      return {
        top: th.innerText.trim(),
        sub: '',
        isLastWeek: false,
        type: 'code'
      };
    });

    const trEls = Array.from(table.querySelectorAll('tbody tr'));
    const rows = trEls.map(tr => {
      return Array.from(tr.querySelectorAll('td')).map((td, cIdx) => {
        const arrow = td.querySelector('.trend-arrow');
        if (arrow) {
          const isUp = arrow.classList.contains('trend-up');
          return {
            text: arrow.innerText.trim(),
            isTrend: true,
            isUp: isUp,
            type: 'trend'
          };
        }
        return {
          text: td.innerText.trim(),
          isLastWeek: colHeaders[cIdx]?.isLastWeek || false,
          type: cIdx === 0 ? 'code' : 'value'
        };
      });
    });

    const footTrEls = Array.from(table.querySelectorAll('tfoot tr'));
    const footRows = footTrEls.map(tr => {
      return Array.from(tr.querySelectorAll('td')).map((td, cIdx) => {
        const arrow = td.querySelector('.trend-arrow');
        if (arrow) {
          const isUp = arrow.classList.contains('trend-up');
          return {
            text: arrow.innerText.trim(),
            isTrend: true,
            isUp: isUp,
            type: 'trend'
          };
        }
        return {
          text: td.innerText.trim(),
          isLastWeek: colHeaders[cIdx]?.isLastWeek || false,
          type: cIdx === 0 ? 'code' : 'value'
        };
      });
    });

    let col0Width = 50;
    let trendColWidth = 100;
    let weekColWidth = 80;

    if (customOptions.targetWidth) {
      col0Width = customOptions.col0Width || 60;
      trendColWidth = customOptions.trendColWidth || 126;
      const numWeeks = colCount - 2;
      weekColWidth = Math.floor((customOptions.targetWidth - col0Width - trendColWidth) / numWeeks);
    }

    const colWidths = colHeaders.map((h, i) => {
      if (i === 0) return col0Width;
      if (i === colCount - 1) {
        if (customOptions.targetWidth) {
          const sumSoFar = col0Width + (weekColWidth * (colCount - 2));
          return customOptions.targetWidth - sumSoFar;
        }
        return trendColWidth;
      }
      return weekColWidth;
    });

    const totalWidth = customOptions.targetWidth || colWidths.reduce((a, b) => a + b, 0);
    const cardHeaderHeight = customOptions.cardHeaderHeight || 36;
    const theadHeight = customOptions.theadHeight || 34;
    const rowHeight = customOptions.rowHeight || 28; // Fila legible y cómoda
    const footHeight = customOptions.footHeight || 32; // Fila total
    const totalHeight = cardHeaderHeight + theadHeight + (rows.length * rowHeight) + (footRows.length * footHeight) + 2;

    const scale = 2; // Retina 2x para máxima nitidez
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalWidth * scale);
    canvas.height = Math.round(totalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Fondo del card
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    roundRect(ctx, 0.5, 0.5, totalWidth - 1, totalHeight - 1, 8);
    ctx.restore();

    // Cabecera del card
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(totalWidth - 8, 0);
    ctx.quadraticCurveTo(totalWidth, 0, totalWidth, 8);
    ctx.lineTo(totalWidth, cardHeaderHeight);
    ctx.lineTo(0, cardHeaderHeight);
    ctx.lineTo(0, 8);
    ctx.quadraticCurveTo(0, 0, 8, 0);
    ctx.closePath();
    ctx.fillStyle = headerBg;
    ctx.fill();

    ctx.strokeStyle = headerBorderCol;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, cardHeaderHeight);
    ctx.lineTo(totalWidth, cardHeaderHeight);
    ctx.stroke();

    ctx.fillStyle = headerTextCol;
    ctx.font = 'bold 14.5px Inter, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText, 14, cardHeaderHeight / 2);
    ctx.restore();

    // Cabecera de la tabla (thead)
    let currentY = cardHeaderHeight;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, currentY, totalWidth, theadHeight);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, currentY + theadHeight);
    ctx.lineTo(totalWidth, currentY + theadHeight);
    ctx.stroke();

    let curX = 0;
    colHeaders.forEach((h, i) => {
      const w = colWidths[i];
      if (h.isLastWeek) {
        ctx.fillStyle = '#eff6ff';
        ctx.fillRect(curX, currentY, w, theadHeight);
      }

      if (i < colCount - 1) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(curX + w, currentY);
        ctx.lineTo(curX + w, currentY + theadHeight);
        ctx.stroke();
      }

      if (h.type === 'code') {
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 13px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curX + w / 2, currentY + theadHeight / 2);
      } else if (h.type === 'week') {
        ctx.fillStyle = h.isLastWeek ? '#2563eb' : '#0f172a';
        ctx.font = 'bold 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curX + w / 2, currentY + 12);

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.fillText(h.sub, curX + w / 2, currentY + 24);
      } else if (h.type === 'trend') {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curX + w / 2, currentY + 12);

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.fillText(h.sub, curX + w / 2, currentY + 24);
      }
      curX += w;
    });

    currentY += theadHeight;

    // Filas de datos (tbody)
    rows.forEach((row, rIdx) => {
      ctx.fillStyle = (rIdx % 2 === 1) ? '#fafbfc' : '#ffffff';
      ctx.fillRect(0, currentY, totalWidth, rowHeight);

      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, currentY + rowHeight);
      ctx.lineTo(totalWidth, currentY + rowHeight);
      ctx.stroke();

      curX = 0;
      row.forEach((cell, cIdx) => {
        const w = colWidths[cIdx];
        if (cell.isLastWeek) {
          ctx.fillStyle = 'rgba(239, 246, 255, 0.4)';
          ctx.fillRect(curX, currentY, w, rowHeight);
        }

        if (cIdx < colCount - 1) {
          ctx.strokeStyle = '#f1f5f9';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(curX + w, currentY);
          ctx.lineTo(curX + w, currentY + rowHeight);
          ctx.stroke();
        }

        if (cell.type === 'code') {
          ctx.fillStyle = '#1e293b';
          ctx.font = 'bold 13px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cell.text, curX + w / 2, currentY + rowHeight / 2);
        } else if (cell.type === 'value') {
          ctx.fillStyle = cell.isLastWeek ? '#1e3a8a' : '#1e293b';
          ctx.font = cell.isLastWeek ? 'bold 14px Inter, -apple-system, sans-serif' : '600 13.5px Inter, -apple-system, sans-serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(cell.text, curX + w - 7, currentY + rowHeight / 2);
        } else if (cell.type === 'trend') {
          if (cell.text && cell.text !== '--') {
            const pillW = Math.min(w - 6, 84);
            const pillH = 19;
            const pillX = curX + (w - pillW) / 2;
            const pillY = currentY + (rowHeight - pillH) / 2;

            ctx.save();
            ctx.beginPath();
            roundRect(ctx, pillX, pillY, pillW, pillH, 4);
            ctx.fillStyle = cell.isUp ? '#dcfce7' : '#fee2e2';
            ctx.fill();
            ctx.strokeStyle = cell.isUp ? '#bbf7d0' : '#fecaca';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = cell.isUp ? '#15803d' : '#b91c1c';
            ctx.font = 'bold 11px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cell.text, pillX + pillW / 2, pillY + pillH / 2);
            ctx.restore();
          } else {
            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 11px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('--', curX + w / 2, currentY + rowHeight / 2);
          }
        }
        curX += w;
      });

      currentY += rowHeight;
    });

    // Fila de Total (tfoot)
    footRows.forEach(row => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, currentY, totalWidth, footHeight);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, currentY);
      ctx.lineTo(totalWidth, currentY);
      ctx.stroke();

      curX = 0;
      row.forEach((cell, cIdx) => {
        const w = colWidths[cIdx];
        if (cIdx < colCount - 1) {
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(curX + w, currentY);
          ctx.lineTo(curX + w, currentY + footHeight);
          ctx.stroke();
        }

        if (cIdx === 0) {
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 13.5px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Total', curX + w / 2, currentY + footHeight / 2);
        } else if (cell.type === 'value') {
          ctx.fillStyle = cell.isLastWeek ? '#2563eb' : '#0f172a';
          ctx.font = cell.isLastWeek ? '800 14.5px Inter, sans-serif' : '800 14px Inter, sans-serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(cell.text, curX + w - 7, currentY + footHeight / 2);
        } else if (cell.type === 'trend') {
          if (cell.text && cell.text !== '--') {
            const pillW = Math.min(w - 6, 84);
            const pillH = 19;
            const pillX = curX + (w - pillW) / 2;
            const pillY = currentY + (footHeight - pillH) / 2;

            ctx.save();
            ctx.beginPath();
            roundRect(ctx, pillX, pillY, pillW, pillH, 4);
            ctx.fillStyle = cell.isUp ? '#dcfce7' : '#fee2e2';
            ctx.fill();
            ctx.strokeStyle = cell.isUp ? '#bbf7d0' : '#fecaca';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = cell.isUp ? '#15803d' : '#b91c1c';
            ctx.font = 'bold 11px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cell.text, pillX + pillW / 2, pillY + pillH / 2);
            ctx.restore();
          }
        }
        curX += w;
      });

      currentY += footHeight;
    });

    return { canvas, titleText };
  }

  // Renderiza el Glosario de Divisiones a Canvas 2D nativo (<3ms)
  function renderGlossaryToCanvas(glossaryCardEl) {
    if (!glossaryCardEl) return null;
    const table = glossaryCardEl.querySelector('.glossary-table');
    if (!table) return null;

    const rows = Array.from(table.querySelectorAll('tbody tr')).map(tr => {
      const tds = tr.querySelectorAll('td');
      return {
        code: tds[0]?.innerText?.trim() || '',
        name: tds[1]?.innerText?.trim() || ''
      };
    });

    const totalWidth = 280;
    const headerHeight = 32;
    const theadHeight = 26;
    const rowHeight = 20;
    const totalHeight = headerHeight + theadHeight + (rows.length * rowHeight) + 2;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalWidth * scale);
    canvas.height = Math.round(totalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    roundRect(ctx, 0.5, 0.5, totalWidth - 1, totalHeight - 1, 8);

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(totalWidth - 8, 0);
    ctx.quadraticCurveTo(totalWidth, 0, totalWidth, 8);
    ctx.lineTo(totalWidth, headerHeight);
    ctx.lineTo(0, headerHeight);
    ctx.lineTo(0, 8);
    ctx.quadraticCurveTo(0, 0, 8, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, headerHeight); ctx.lineTo(totalWidth, headerHeight); ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Glosario Divisiones', 12, headerHeight / 2);

    let curY = headerHeight;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, curY, totalWidth, theadHeight);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, curY + theadHeight); ctx.lineTo(totalWidth, curY + theadHeight); ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Cód.', 25, curY + theadHeight / 2);

    ctx.textAlign = 'left';
    ctx.fillText('Nombre Oficial', 58, curY + theadHeight / 2);

    curY += theadHeight;

    rows.forEach((r, idx) => {
      ctx.fillStyle = (idx % 2 === 1) ? '#fafbfc' : '#ffffff';
      ctx.fillRect(0, curY, totalWidth, rowHeight);

      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, curY + rowHeight); ctx.lineTo(totalWidth, curY + rowHeight); ctx.stroke();

      const badgeW = 32; const badgeH = 14;
      const badgeX = 25 - badgeW / 2; const badgeY = curY + (rowHeight - badgeH) / 2;
      ctx.fillStyle = '#eff6ff';
      ctx.strokeStyle = '#bfdbfe';
      roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 3);

      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 9.5px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.code, 25, curY + rowHeight / 2);

      ctx.fillStyle = '#1e293b';
      ctx.font = '600 10px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(r.name, 58, curY + rowHeight / 2);

      curY += rowHeight;
    });

    return canvas;
  }

  // Renderiza el Glosario de Divisiones Compacto para Diapositiva Panorámica 16:9 (<4ms)
  function renderSlideGlossaryToCanvas(glossaryCardEl, prefix) {
    let items = [];
    if (glossaryCardEl) {
      const rows = Array.from(glossaryCardEl.querySelectorAll('.glossary-table tbody tr'));
      items = rows.map(tr => {
        const tds = tr.querySelectorAll('td');
        return {
          code: tds[0]?.innerText?.trim() || '',
          name: tds[1]?.innerText?.trim() || ''
        };
      }).filter(i => i.code);
    }

    // Fallback de códigos de división si no se leen del DOM
    if (items.length === 0) {
      const isFrescos = prefix.toLowerCase() === 'frescos';
      const codes = isFrescos
        ? ['J01', 'J03', 'J04', 'J05', 'J06', 'J07']
        : ['J01', 'J02', 'J05', 'J06', 'J07', 'J08', 'J09', 'J10', 'J11', 'J12'];
      items = codes.map(c => ({ code: c, name: DIVISION_NAMES[c] || '' }));
    }

    const isSecos = prefix.toLowerCase() === 'secos';
    const totalWidth = 460; // Glosario amplio, claro y elegante
    const headerHeight = 36;
    const theadHeight = 30;
    const rowHeight = isSecos ? 29 : 34;
    const totalHeight = headerHeight + theadHeight + (items.length * rowHeight) + 2;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalWidth * scale);
    canvas.height = Math.round(totalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Fondo del card
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    roundRect(ctx, 0.5, 0.5, totalWidth - 1, totalHeight - 1, 8);

    // Header del card
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(totalWidth - 8, 0);
    ctx.quadraticCurveTo(totalWidth, 0, totalWidth, 8);
    ctx.lineTo(totalWidth, headerHeight);
    ctx.lineTo(0, headerHeight);
    ctx.lineTo(0, 8);
    ctx.quadraticCurveTo(0, 0, 8, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, headerHeight); ctx.lineTo(totalWidth, headerHeight); ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px Inter, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('📖 Glosario Divisiones (Referencia)', 14, headerHeight / 2);

    // Thead
    let curY = headerHeight;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, curY, totalWidth, theadHeight);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, curY + theadHeight); ctx.lineTo(totalWidth, curY + theadHeight); ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Cód.', 32, curY + theadHeight / 2);

    ctx.textAlign = 'left';
    ctx.fillText('Nombre Oficial', 74, curY + theadHeight / 2);

    curY += theadHeight;

    // Filas
    items.forEach((item, idx) => {
      ctx.fillStyle = (idx % 2 === 1) ? '#fafbfc' : '#ffffff';
      ctx.fillRect(0, curY, totalWidth, rowHeight);

      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, curY + rowHeight); ctx.lineTo(totalWidth, curY + rowHeight); ctx.stroke();

      const badgeW = 40; const badgeH = 21;
      const badgeX = 32 - badgeW / 2; const badgeY = curY + (rowHeight - badgeH) / 2;
      ctx.fillStyle = '#eff6ff';
      ctx.strokeStyle = '#bfdbfe';
      ctx.lineWidth = 1;
      roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);

      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 12.5px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.code, badgeX + badgeW / 2, badgeY + badgeH / 2);

      ctx.fillStyle = '#1e293b';
      ctx.font = '600 13px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.name, 74, curY + rowHeight / 2);

      curY += rowHeight;
    });

    return { canvas, width: totalWidth, height: totalHeight };
  }

  function renderGlossaryDualColumnToCanvas(glossaryCardEl, targetWidth, targetHeight, prefix) {
    const res = renderSlideGlossaryToCanvas(glossaryCardEl, prefix);
    return res.canvas;
  }

  // Renderiza la Tabla Corporativa Semanal a Canvas 2D nativo (<8ms)
  function renderCorporateTableToCanvas(tableEl, prefix) {
    if (!tableEl) return null;
    const thEls = Array.from(tableEl.querySelectorAll('thead th'));
    const colHeaders = thEls.map(th => {
      const wDiv = th.querySelector('.th-week');
      const mDiv = th.querySelector('.th-month');
      if (wDiv) {
        return { top: wDiv.innerText.trim(), sub: mDiv?.innerText.trim() || '', type: 'week' };
      }
      return { top: th.innerText.trim(), sub: '', type: 'text' };
    });

    const trEls = Array.from(tableEl.querySelectorAll('tbody tr'));
    const rows = trEls.map(tr => {
      const tds = Array.from(tr.querySelectorAll('td'));
      const firstTd = tds[0];
      const isPlan = firstTd?.innerText?.includes('Plan Objetivo');
      const isPrev = firstTd?.innerText?.includes('Real 2025');
      const isMain = !isPlan && !isPrev;

      let textColor = '#1e293b';
      if (isPlan) textColor = '#0284c7';
      else if (isPrev) textColor = '#64748b';
      else if (firstTd?.style.color) textColor = firstTd.style.color;

      return {
        isMain, isPlan, isPrev, textColor,
        cells: tds.map(td => td.innerText.trim())
      };
    });

    const col0Width = 200;
    const promColWidth = 130;
    const weekColWidth = 100;
    const numWeeks = colHeaders.length - 2;

    const totalWidth = col0Width + (numWeeks * weekColWidth) + promColWidth;
    const theadHeight = 44;
    const rowHeight = 32;
    const totalHeight = theadHeight + (rows.length * rowHeight) + 2;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalWidth * scale);
    canvas.height = Math.round(totalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    roundRect(ctx, 0.5, 0.5, totalWidth - 1, totalHeight - 1, 8);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, totalWidth, theadHeight);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, theadHeight); ctx.lineTo(totalWidth, theadHeight); ctx.stroke();

    let curX = 0;
    colHeaders.forEach((h, i) => {
      const w = (i === 0) ? col0Width : (i === colHeaders.length - 1 ? promColWidth : weekColWidth);
      if (i < colHeaders.length - 1) {
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(curX + w, 0); ctx.lineTo(curX + w, theadHeight); ctx.stroke();
      }
      if (i === 0) {
        ctx.fillStyle = '#475569'; ctx.font = 'bold 14px Inter, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curX + 16, theadHeight / 2);
      } else if (h.type === 'week') {
        ctx.fillStyle = '#0f172a'; ctx.font = 'bold 14px Inter, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curX + w / 2, 14);
        ctx.fillStyle = '#64748b'; ctx.font = 'bold 10.5px Inter, sans-serif';
        ctx.fillText(h.sub, curX + w / 2, 28);
      } else {
        ctx.fillStyle = '#475569'; ctx.font = 'bold 14px Inter, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curX + w / 2, theadHeight / 2);
      }
      curX += w;
    });

    let curY = theadHeight;
    rows.forEach((r, rIdx) => {
      if (r.isPlan) ctx.fillStyle = 'rgba(239, 246, 255, 0.4)';
      else if (r.isPrev) ctx.fillStyle = '#ffffff';
      else ctx.fillStyle = (rIdx > 0 ? '#fdfefe' : '#ffffff');
      ctx.fillRect(0, curY, totalWidth, rowHeight);

      ctx.strokeStyle = r.isPrev ? '#cbd5e1' : '#f1f5f9';
      ctx.lineWidth = r.isPrev ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(0, curY + rowHeight); ctx.lineTo(totalWidth, curY + rowHeight); ctx.stroke();

      curX = 0;
      r.cells.forEach((val, cIdx) => {
        const w = (cIdx === 0) ? col0Width : (cIdx === r.cells.length - 1 ? promColWidth : weekColWidth);
        if (cIdx < r.cells.length - 1) {
          ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(curX + w, curY); ctx.lineTo(curX + w, curY + rowHeight); ctx.stroke();
        }

        ctx.fillStyle = r.textColor;
        ctx.textBaseline = 'middle';

        if (cIdx === 0) {
          ctx.font = r.isMain ? 'bold 14.5px Inter, sans-serif' : '600 13px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(val, curX + (r.isMain ? 14 : 22), curY + rowHeight / 2);
        } else {
          ctx.font = r.isMain ? 'bold 15px Inter, sans-serif' : '600 13.5px Inter, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(val, curX + w - 10, curY + rowHeight / 2);
        }
        curX += w;
      });

      curY += rowHeight;
    });

    return canvas;
  }

  // Renderiza la Diapositiva Ejecutiva Completa: Título + 2 Filas de KPIs + Tabla Detalle Corporativo a Canvas 2D
  function renderCorporateSlideToCanvas(tableEl, prefix) {
    if (!tableEl) return null;

    // Obtener contexto de datos guardado
    const ctxData = window._cdContext?.[prefix] || {};
    const currentYear = ctxData.currentYear || 2026;
    const prevYear = ctxData.prevYear || 2025;
    const lastDataWeek = ctxData.lastDataWeek || 36;
    const dataMap = ctxData.dataMap || {};
    const tableWeeks = ctxData.tableWeeks || [];

    // Parsear datos de la tabla del DOM
    const thEls = Array.from(tableEl.querySelectorAll('thead th'));
    const colHeaders = thEls.map(th => {
      const wDiv = th.querySelector('.th-week');
      const mDiv = th.querySelector('.th-month');
      if (wDiv) {
        return { top: wDiv.innerText.trim(), sub: mDiv?.innerText.trim() || '', type: 'week' };
      }
      return { top: th.innerText.trim(), sub: '', type: 'text' };
    });

    const trEls = Array.from(tableEl.querySelectorAll('tbody tr'));
    const rows = trEls.map(tr => {
      const tds = Array.from(tr.querySelectorAll('td'));
      const firstTd = tds[0];
      const isPlan = firstTd?.innerText?.includes('Plan Objetivo');
      const isPrev = firstTd?.innerText?.includes('Real 2025');
      const isMain = !isPlan && !isPrev;

      let textColor = '#1e293b';
      if (isPlan) textColor = '#0284c7';
      else if (isPrev) textColor = '#64748b';
      else if (firstTd?.style.color) textColor = firstTd.style.color;

      return {
        isMain, isPlan, isPrev, textColor,
        cells: tds.map(td => td.innerText.trim())
      };
    });

    // Helper cálculo YoY
    const calcYoY = (curr, prev) => {
      if (!prev || prev === 0) return { pct: '0.0%', isUp: true };
      const diff = ((curr - prev) / prev) * 100;
      return {
        pct: (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%',
        isUp: diff >= 0
      };
    };
    const fmt = n => Math.round(n).toLocaleString('es-PE');

    const isMonth = ctxData.isMonth || timeGranularity === 'month';

    let sec1Label = '';
    let kpiCardsRow1 = [];
    let sec2Label = '';
    let kpiCardsRow2 = [];

    if (isMonth) {
      const dataMonths = ctxData.dataMonths || [];
      const monthsToRender = ctxData.monthsToRender || [];
      const monthDataMap = ctxData.monthDataMap || {};
      const renderedDataMonths = monthsToRender.filter(m => monthDataMap[m]?.hasData2026);
      const lastMonthIdx = dataMonths.length > 0
        ? dataMonths[dataMonths.length - 1]
        : (renderedDataMonths.length > 0 ? renderedDataMonths[renderedDataMonths.length - 1] : 0);
      const lastMonthName = MONTH_NAMES_FULL[lastMonthIdx] || 'Mes';
      const lastMonthShort = MONTH_NAMES_SHORT[lastMonthIdx] || 'Mes';

      const mCur = monthDataMap[lastMonthIdx] || {};
      const mReciboCurr = mCur.recibo2026 || 0;
      const mReciboPrev = mCur.recibo2025 || 0;
      const mDespCurr = mCur.despacho2026 || 0;
      const mDespPrev = mCur.despacho2025 || 0;
      const mInvCurr = mCur.inv2026 || 0;
      const mInvPrev = mCur.inv2025 || 0;

      const yoyReciboM = calcYoY(mReciboCurr, mReciboPrev);
      const yoyDespM = calcYoY(mDespCurr, mDespPrev);
      const yoyInvM = calcYoY(mInvCurr, mInvPrev);

      sec1Label = `⚡ ÚLTIMO MES CON DATOS · ${lastMonthName.toUpperCase()} ${currentYear}`;
      kpiCardsRow1 = [
        {
          icon: '📦',
          label: `ENTRADAS (RECIBO) · ${lastMonthShort.toUpperCase()}`,
          val: mReciboCurr,
          prevVal: mReciboPrev,
          yoy: yoyReciboM,
          color: '#2563eb'
        },
        {
          icon: '🚛',
          label: `SALIDAS (DESPACHO) · ${lastMonthShort.toUpperCase()}`,
          val: mDespCurr,
          prevVal: mDespPrev,
          yoy: yoyDespM,
          color: '#ea580c'
        },
        {
          icon: '📊',
          label: `STOCK CIERRE · ${lastMonthShort.toUpperCase()}`,
          val: mInvCurr,
          prevVal: mInvPrev,
          yoy: yoyInvM,
          color: '#059669'
        }
      ];

      let totReciboCurr = 0, totReciboPrev = 0;
      let totDespCurr = 0, totDespPrev = 0;
      let lastInvCurr = 0, lastInvPrev = 0;

      renderedDataMonths.forEach(m => {
        const md = monthDataMap[m];
        if (md) {
          totReciboCurr += md.recibo2026 || 0;
          totReciboPrev += md.recibo2025 || 0;
          totDespCurr += md.despacho2026 || 0;
          totDespPrev += md.despacho2025 || 0;
          if (md.inv2026 > 0) lastInvCurr = md.inv2026;
          if (md.inv2025 > 0) lastInvPrev = md.inv2025;
        }
      });

      const yoyReciboPer = calcYoY(totReciboCurr, totReciboPrev);
      const yoyDespPer = calcYoY(totDespCurr, totDespPrev);
      const yoyInvPer = calcYoY(lastInvCurr, lastInvPrev);

      sec2Label = `📈 TOTAL ACUMULADO Y CIERRE · ${renderedDataMonths.length} MESES SELECCIONADOS`;
      kpiCardsRow2 = [
        {
          icon: '📦',
          label: `TOTAL ENTRADAS (RECIBO) · ACUM. ${renderedDataMonths.length} MESES`,
          val: totReciboCurr,
          prevVal: totReciboPrev,
          yoy: yoyReciboPer,
          color: '#2563eb'
        },
        {
          icon: '🚛',
          label: `TOTAL SALIDAS (DESPACHO) · ACUM. ${renderedDataMonths.length} MESES`,
          val: totDespCurr,
          prevVal: totDespPrev,
          yoy: yoyDespPer,
          color: '#ea580c'
        },
        {
          icon: '📊',
          label: `STOCK CIERRE PERÍODO · ${lastMonthShort.toUpperCase()}`,
          val: lastInvCurr,
          prevVal: lastInvPrev,
          yoy: yoyInvPer,
          color: '#059669'
        }
      ];
    } else {
      // 1. Métricas Semana Actual (última semana cerrada)
      const cWeek = dataMap[`${currentYear}-${lastDataWeek}`] || {};
      const pWeek = dataMap[`${prevYear}-${lastDataWeek}`] || {};
      const reciboSemCurr = cWeek.recibo || 0;
      const reciboSemPrev = pWeek.recibo || 0;
      const despSemCurr = cWeek.despacho || 0;
      const despSemPrev = pWeek.despacho || 0;
      const invSemCurr = cWeek.inventario || 0;
      const invSemPrev = pWeek.inventario || 0;

      const yoyReciboSem = calcYoY(reciboSemCurr, reciboSemPrev);
      const yoyDespSem = calcYoY(despSemCurr, despSemPrev);
      const yoyInvSem = calcYoY(invSemCurr, invSemPrev);

      // 2. Métricas Período Seleccionado (según filtro de semanas: 4, 8, 12, 16 o todas)
      // Refleja las semanas seleccionadas por el usuario en la segunda fila de KPIs, mientras la tabla mantiene sus 8 semanas
      const filterValue = ctxData.filterValue || '8';
      const baseFilter = ctxData.baseFilter || '8';
      const isAllWeeks = baseFilter === 'all' || filterValue === 'all';
      const weeksToSum = (ctxData.closedWeeks && ctxData.closedWeeks.length > 0)
        ? ctxData.closedWeeks
        : (tableWeeks.length > 0 ? tableWeeks : [lastDataWeek]);

      let totReciboCurr = 0, totReciboPrev = 0;
      let totDespCurr = 0, totDespPrev = 0;
      let totInvCurr = 0, totInvPrev = 0, countInv = 0, countInvPrev = 0;

      weeksToSum.forEach(w => {
        const c = dataMap[`${currentYear}-${w}`];
        const p = dataMap[`${prevYear}-${w}`];
        if (c) {
          totReciboCurr += c.recibo || 0;
          totDespCurr += c.despacho || 0;
          if (c.inventario > 0) { totInvCurr += c.inventario; countInv++; }
        }
        if (p) {
          totReciboPrev += p.recibo || 0;
          totDespPrev += p.despacho || 0;
          if (p.inventario > 0) { totInvPrev += p.inventario; countInvPrev++; }
        }
      });

      const avgInvCurr = countInv > 0 ? totInvCurr / countInv : 0;
      const avgInvPrev = countInvPrev > 0 ? totInvPrev / countInvPrev : 0;

      const yoyReciboPer = calcYoY(totReciboCurr, totReciboPrev);
      const yoyDespPer = calcYoY(totDespCurr, totDespPrev);
      const yoyInvPer = calcYoY(avgInvCurr, avgInvPrev);

      sec1Label = `⚡ SEMANA ACTUAL CERRADA · SEMANA ${lastDataWeek}`;
      kpiCardsRow1 = [
        {
          icon: '📦',
          label: `ENTRADAS (RECIBO) · SEMANA ${lastDataWeek}`,
          val: reciboSemCurr,
          prevVal: reciboSemPrev,
          yoy: yoyReciboSem,
          color: '#2563eb'
        },
        {
          icon: '🚛',
          label: `SALIDAS (DESPACHO) · SEMANA ${lastDataWeek}`,
          val: despSemCurr,
          prevVal: despSemPrev,
          yoy: yoyDespSem,
          color: '#ea580c'
        },
        {
          icon: '📊',
          label: `INVENTARIO FINAL · SEMANA ${lastDataWeek}`,
          val: invSemCurr,
          prevVal: invSemPrev,
          yoy: yoyInvSem,
          color: '#059669'
        }
      ];

      sec2Label = `📈 ACUMULADO Y PROMEDIO · ÚLTIMAS ${weeksToSum.length} SEMANAS CERRADAS`;
      if (isAllWeeks) {
        sec2Label = `📈 ACUMULADO Y PROMEDIO · TODAS LAS SEMANAS CERRADAS (${weeksToSum.length} SEM.)`;
      } else if (weeksToSum.length === 1) {
        sec2Label = `📈 ACUMULADO Y PROMEDIO · SEMANA ${weeksToSum[0]} CERRADA`;
      }

      kpiCardsRow2 = [
        {
          icon: '📦',
          label: isAllWeeks ? 'TOTAL ENTRADAS (RECIBO) · AÑO ACUMULADO' : `TOTAL ENTRADAS (RECIBO) · ACUM. ${weeksToSum.length} SEM.`,
          val: totReciboCurr,
          prevVal: totReciboPrev,
          yoy: yoyReciboPer,
          color: '#2563eb'
        },
        {
          icon: '🚛',
          label: isAllWeeks ? 'TOTAL SALIDAS (DESPACHO) · AÑO ACUMULADO' : `TOTAL SALIDAS (DESPACHO) · ACUM. ${weeksToSum.length} SEM.`,
          val: totDespCurr,
          prevVal: totDespPrev,
          yoy: yoyDespPer,
          color: '#ea580c'
        },
        {
          icon: '📊',
          label: isAllWeeks ? 'STOCK INVENTARIO · PROMEDIO ANUAL' : `STOCK INVENTARIO · PROMEDIO (${weeksToSum.length} SEM.)`,
          val: avgInvCurr,
          prevVal: avgInvPrev,
          yoy: yoyInvPer,
          color: '#059669'
        }
      ];
    }

    // Dimensiones de la Diapositiva 16:9 Widescreen (1920x1080)
    const W = 1920;
    const H = 1080;
    const scale = 2; // Retina 2x para máxima calidad de copiado
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Fondo blanco puro
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // ── TÍTULO PRINCIPAL ──
    const titleText = isMonth
      ? `THROUGHPUT (MENSUAL) – CD ${prefix.toUpperCase()} ${currentYear}`
      : `THROUGHPUT – CD ${prefix.toUpperCase()} ${currentYear}`;
    const titleY = 56;
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 36px Inter, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText, W / 2, titleY);

    // ── KPI CARDS (2 Filas de 3 tarjetas) ──
    const kpiMarginX = 80;
    const kpiTotalW = W - (kpiMarginX * 2); // 1760px
    const kpiGapX = 24;
    const kpiCardW = Math.floor((kpiTotalW - (kpiGapX * 2)) / 3); // 570px
    const kpiCardH = 96;

    // ── SECCIÓN 1 ──
    const sec1Y = 100;
    ctx.font = 'bold 13px Inter, -apple-system, sans-serif';
    const banner1W = Math.max(360, Math.round(ctx.measureText(sec1Label).width + 36));
    ctx.fillStyle = '#eff6ff';
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 1;
    roundRect(ctx, kpiMarginX, sec1Y, banner1W, 28, 6);

    ctx.fillStyle = '#1d4ed8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(sec1Label, kpiMarginX + 14, sec1Y + 14);

    const kpiRow1Y = 136;

    // ── SECCIÓN 2 ──
    const sec2Y = 248;
    ctx.font = 'bold 13px Inter, -apple-system, sans-serif';
    const bannerW = Math.max(460, Math.round(ctx.measureText(sec2Label).width + 36));

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    roundRect(ctx, kpiMarginX, sec2Y, bannerW, 28, 6);

    ctx.fillStyle = '#334155';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(sec2Label, kpiMarginX + 14, sec2Y + 14);

    const kpiRow2Y = 284;

    const drawKpiCard = (card, x, y) => {
      // Fondo tarjeta y borde
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, kpiCardW, kpiCardH, 10);

      // Pastilla de color vertical a la izquierda
      ctx.fillStyle = card.color;
      roundRect(ctx, x + 16, y + 14, 4.5, 17, 2);

      // Título KPI
      ctx.fillStyle = card.color;
      ctx.font = 'bold 13px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(card.label, x + 28, y + 22);

      // Valor numérico (claramente grande y legible)
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 34px Inter, sans-serif';
      ctx.fillText(fmt(card.val), x + 18, y + 52);

      // Subtítulo comparativo (Badge YoY + vs anterior)
      const badgeW = 78;
      const badgeH = 22;
      const badgeX = x + 18;
      const badgeY = y + 66;

      ctx.fillStyle = card.yoy.isUp ? '#dcfce7' : '#fee2e2';
      ctx.strokeStyle = card.yoy.isUp ? '#bbf7d0' : '#fecaca';
      ctx.lineWidth = 1;
      roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);

      ctx.fillStyle = card.yoy.isUp ? '#15803d' : '#b91c1c';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const arrowIcon = card.yoy.isUp ? '▲ ' : '▼ ';
      ctx.fillText(arrowIcon + card.yoy.pct, badgeX + badgeW / 2, badgeY + badgeH / 2);

      ctx.fillStyle = '#64748b';
      ctx.font = '600 12.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`vs ${fmt(card.prevVal)} (${prevYear})`, badgeX + badgeW + 10, badgeY + badgeH / 2);
    };

    // Dibujar las 2 filas de KPIs
    kpiCardsRow1.forEach((card, idx) => {
      const x = kpiMarginX + idx * (kpiCardW + kpiGapX);
      drawKpiCard(card, x, kpiRow1Y);
    });

    kpiCardsRow2.forEach((card, idx) => {
      const x = kpiMarginX + idx * (kpiCardW + kpiGapX);
      drawKpiCard(card, x, kpiRow2Y);
    });

    // ── TABLA DETALLE CORPORATIVO SEMANAL (desde Área) ──
    const tableX = kpiMarginX;
    const tableY = 402;
    const tableW = kpiTotalW; // Exactamente el mismo ancho que las tarjetas KPI (1760px)

    const col0W = 240;
    const promColW = 170;
    const numWeekCols = colHeaders.length - 2;
    const weekColW = Math.floor((tableW - col0W - promColW) / numWeekCols);
    const actualTableW = col0W + (weekColW * numWeekCols) + promColW;

    const theadH = 48;
    const rowH = 48;
    const tableH = theadH + (rows.length * rowH) + 2;

    // Borde exterior y fondo de tabla
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    roundRect(ctx, tableX, tableY, actualTableW, tableH, 8);

    // Cabecera de la tabla (thead)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(tableX + 8, tableY);
    ctx.lineTo(tableX + actualTableW - 8, tableY);
    ctx.quadraticCurveTo(tableX + actualTableW, tableY, tableX + actualTableW, tableY + 8);
    ctx.lineTo(tableX + actualTableW, tableY + theadH);
    ctx.lineTo(tableX, tableY + theadH);
    ctx.lineTo(tableX, tableY + 8);
    ctx.quadraticCurveTo(tableX, tableY, tableX + 8, tableY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tableX, tableY + theadH);
    ctx.lineTo(tableX + actualTableW, tableY + theadH);
    ctx.stroke();

    let curColX = tableX;
    colHeaders.forEach((h, i) => {
      const w = (i === 0) ? col0W : (i === colHeaders.length - 1 ? promColW : weekColW);
      if (i < colHeaders.length - 1) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(curColX + w, tableY);
        ctx.lineTo(curColX + w, tableY + theadH);
        ctx.stroke();
      }

      if (i === 0) {
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curColX + 18, tableY + theadH / 2);
      } else if (h.type === 'week') {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curColX + w / 2, tableY + 16);

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 11.5px Inter, sans-serif';
        ctx.fillText(h.sub, curColX + w / 2, tableY + 32);
      } else {
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.top, curColX + w / 2, tableY + theadH / 2);
      }
      curColX += w;
    });

    // Filas de datos (tbody)
    let curRowY = tableY + theadH;
    rows.forEach((r, rIdx) => {
      if (r.isPlan) ctx.fillStyle = 'rgba(239, 246, 255, 0.45)';
      else if (r.isPrev) ctx.fillStyle = '#ffffff';
      else ctx.fillStyle = (rIdx > 0 ? '#fdfefe' : '#ffffff');
      ctx.fillRect(tableX, curRowY, actualTableW, rowH);

      ctx.strokeStyle = r.isPrev ? '#cbd5e1' : '#f1f5f9';
      ctx.lineWidth = r.isPrev ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(tableX, curRowY + rowH);
      ctx.lineTo(tableX + actualTableW, curRowY + rowH);
      ctx.stroke();

      curColX = tableX;
      r.cells.forEach((val, cIdx) => {
        const w = (cIdx === 0) ? col0W : (cIdx === r.cells.length - 1 ? promColW : weekColW);
        if (cIdx < r.cells.length - 1) {
          ctx.strokeStyle = '#f1f5f9';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(curColX + w, curRowY);
          ctx.lineTo(curColX + w, curRowY + rowH);
          ctx.stroke();
        }

        ctx.fillStyle = r.textColor;
        ctx.textBaseline = 'middle';

        if (cIdx === 0) {
          ctx.font = r.isMain ? 'bold 15.5px Inter, sans-serif' : '600 13.5px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(val, curColX + (r.isMain ? 18 : 28), curRowY + rowH / 2);
        } else {
          if (cIdx === r.cells.length - 1) {
            ctx.font = '800 17px Inter, sans-serif';
          } else {
            ctx.font = r.isMain ? 'bold 16.5px Inter, sans-serif' : '600 14.5px Inter, sans-serif';
          }
          ctx.textAlign = 'right';
          ctx.fillText(val, curColX + w - 12, curRowY + rowH / 2);
        }
        curColX += w;
      });

      curRowY += rowH;
    });

    return canvas;
  }

  // 1.5. Copiar Diapositiva Ejecutiva Completa: Título + KPIs + Tabla Corporativa (<15ms)
  window.copyCorporateSummarySlideImage = async function (prefix) {
    if (isCopyingImageInProgress) {
      showToast('Copiado en proceso, por favor espera un momento...', 'info', 1800);
      return;
    }
    const table = document.getElementById(`tableCorporateWeekly_${prefix}`);
    if (!table) {
      showToast('Tabla corporativa no encontrada para copiar', 'danger');
      return;
    }

    isCopyingImageInProgress = true;
    try {
      const canvas = renderCorporateSlideToCanvas(table, prefix);
      if (!canvas) throw new Error('No se pudo renderizar la diapositiva corporativa');

      canvas.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, `Diapositiva Ejecutiva THROUGHPUT CD ${prefix.toUpperCase()}`);
      }, 'image/png');
    } catch (err) {
      console.error('Error al capturar diapositiva corporativa:', err);
      showToast('No se pudo generar la diapositiva ejecutiva. Inténtalo de nuevo.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 200);
    }
  };

  // 2. Copiar Tabla Detalle Corporativo Semanal (<10ms)
  window.copyCorporateTableImage = async function (prefix) {
    if (isCopyingImageInProgress) {
      showToast('Copiado en proceso, por favor espera un momento...', 'info', 1800);
      return;
    }
    const table = document.getElementById(`tableCorporateWeekly_${prefix}`);
    if (!table) {
      showToast('Tabla no encontrada para copiar', 'danger');
      return;
    }

    isCopyingImageInProgress = true;
    try {
      const canvas = renderCorporateTableToCanvas(table, prefix);
      if (!canvas) throw new Error('No se pudo renderizar la tabla');

      canvas.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, `Tabla Detalle Corporativo (${prefix})`);
      }, 'image/png');
    } catch (err) {
      console.error('Error al capturar tabla corporativa:', err);
      showToast('No se pudo generar la imagen de la tabla. Inténtalo de nuevo.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 200);
    }
  };

  // 3. Copiar Tarjeta de Proceso de División Ultrarrápida (<10ms)
  window.copyDivisionProcessCardImage = async function (target, labelTitle) {
    if (isCopyingImageInProgress) {
      showToast('Copiado en proceso, por favor espera un momento...', 'info', 1800);
      return;
    }
    const el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) {
      showToast('Tarjeta de proceso no encontrada', 'danger');
      return;
    }

    isCopyingImageInProgress = true;
    try {
      const res = renderDivisionCardToCanvas(el);
      if (!res || !res.canvas) throw new Error('No se pudo renderizar la tabla');

      res.canvas.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, labelTitle || res.titleText);
      }, 'image/png');
    } catch (err) {
      console.error('Error al capturar tabla de división:', err);
      showToast('No se pudo generar la imagen de la tabla. Inténtalo de nuevo.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 200);
    }
  };

  // 4. Copiar Diapositiva Panorámica 16:9 con las 3 Tablas de Divisiones + Glosario (<20ms, sin estiramientos)
  window.copyTripleDivisionTablesSlideImage = async function (prefix) {
    if (isCopyingImageInProgress) {
      showToast('Copiado en proceso, por favor espera un momento...', 'info', 1800);
      return;
    }

    const cardRecibo = document.getElementById(`divProcCard_${prefix}_recibo`);
    const cardDespacho = document.getElementById(`divProcCard_${prefix}_despacho`);
    const cardInventario = document.getElementById(`divProcCard_${prefix}_inventario`);
    const cardGlossary = document.getElementById(`glossaryCard_${prefix}`);

    if (!cardRecibo || !cardDespacho || !cardInventario) {
      showToast('No se encontraron las tablas para la diapositiva', 'danger');
      return;
    }

    isCopyingImageInProgress = true;
    try {
      const isSecos = prefix.toLowerCase() === 'secos';
      const cardW = 890;
      const rowH = isSecos ? 29 : 34;
      const headerH = isSecos ? 36 : 38;
      const theadH = isSecos ? 34 : 36;
      const footH = isSecos ? 32 : 34;

      const opts = {
        targetWidth: cardW,
        rowHeight: rowH,
        cardHeaderHeight: headerH,
        theadHeight: theadH,
        footHeight: footH
      };

      const resRecibo = renderDivisionCardToCanvas(cardRecibo, opts);
      const resDespacho = renderDivisionCardToCanvas(cardDespacho, opts);
      const resInventario = renderDivisionCardToCanvas(cardInventario, opts);

      const scale = 2; // Retina 2x para máxima calidad de copiado
      const cardH = Math.round(resRecibo.canvas.height / scale);
      const resGlossary = renderSlideGlossaryToCanvas(cardGlossary, prefix);

      const W = 1920;
      const H = 1080;
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.round(W * scale);
      offscreen.height = Math.round(H * scale);
      const ctx = offscreen.getContext('2d');
      ctx.scale(scale, scale);

      // Fondo blanco puro
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // Distribución vertical equilibrada
      const gapX = 30;
      const gapY = isSecos ? 32 : 40;
      const startX = (W - (cardW * 2 + gapX)) / 2; // 55px
      const topY = isSecos ? 125 : 180;
      const bottomY = topY + cardH + gapY;

      // ── TÍTULO PRINCIPAL (THROUGHPUT – CD ...) Y SUBTÍTULO ──
      const currentYear = window._cdContext?.[prefix]?.currentYear || 2026;
      const isMonth = timeGranularity === 'month';
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 34px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isMonth ? `THROUGHPUT (MENSUAL) – CD ${prefix.toUpperCase()} ${currentYear}` : `THROUGHPUT – CD ${prefix.toUpperCase()} ${currentYear}`, W / 2, 48);

      ctx.fillStyle = '#475569';
      ctx.font = '700 20px Inter, -apple-system, sans-serif';
      ctx.fillText(isMonth ? `MOVIMIENTO DE CAJAS POR DIVISIÓN (MENSUAL)` : `MOVIMIENTO DE CAJAS POR DIVISIÓN`, W / 2, 84);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Fila 1: Recibo y Despacho (Mismo ancho de 890px)
      if (resRecibo?.canvas) {
        ctx.drawImage(resRecibo.canvas, startX, topY, cardW, cardH);
      }
      if (resDespacho?.canvas) {
        ctx.drawImage(resDespacho.canvas, startX + cardW + gapX, topY, cardW, cardH);
      }

      // Fila 2: Inventario (izquierda) y Glosario Amplio (derecha, alineado)
      if (resInventario?.canvas) {
        ctx.drawImage(resInventario.canvas, startX, bottomY, cardW, cardH);
      }
      if (resGlossary?.canvas) {
        ctx.drawImage(resGlossary.canvas, startX + cardW + gapX, bottomY, resGlossary.width, resGlossary.height);
      }

      offscreen.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, `Diapositiva 3 Tablas (CD ${prefix.toUpperCase()})`);
      }, 'image/png');

    } catch (err) {
      console.error('Error al componer diapositiva 3 tablas:', err);
      showToast('No se pudo generar la diapositiva de tablas.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 200);
    }
  };

  // 5. Copiar la tabla de división activa según la vista seleccionada
  window.copyActiveDivisionTableImage = function (prefix) {
    const currentView = divTableProcess[prefix] || 'all';
    if (currentView === 'all') {
      window.copyTripleDivisionTablesSlideImage(prefix);
    } else {
      const cardId = `divProcCard_${prefix}_${currentView}`;
      const titles = { recibo: 'Recibo (Entradas)', despacho: 'Despacho (Salidas)', inventario: 'Inventario' };
      const label = `${titles[currentView] || currentView} 2026`;
      window.copyDivisionProcessCardImage(cardId, label);
    }
  };

  // 6. Copiar Glosario de Divisiones como imagen para PowerPoint (<3ms)
  window.copyGlossaryImage = async function (prefix) {
    if (isCopyingImageInProgress) {
      showToast('Copiado en proceso, por favor espera un momento...', 'info', 1800);
      return;
    }
    const glossaryCard = document.getElementById(`glossaryCard_${prefix}`);
    if (!glossaryCard) {
      showToast('Glosario no encontrado para copiar', 'danger');
      return;
    }

    isCopyingImageInProgress = true;
    try {
      const canvas = renderGlossaryToCanvas(glossaryCard);
      if (!canvas) throw new Error('No se pudo renderizar el glosario');

      canvas.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, `Glosario de Divisiones (CD ${prefix.toUpperCase()})`);
      }, 'image/png');
    } catch (err) {
      console.error('Error al capturar glosario:', err);
      showToast('No se pudo generar la imagen del glosario. Inténtalo de nuevo.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 200);
    }
  };

  // 7. Copiar Gráfico individual Throughput (Recibo, Despacho o Inventario) Ultrarrápido (<15ms)
  window.copyThroughputChartImage = async function (processKey) {
    if (isCopyingImageInProgress) {
      showToast('Copiado en proceso, por favor espera un momento...', 'info', 1800);
      return;
    }
    const isFrescos = document.getElementById('tab-frescos')?.classList.contains('active');
    const prefix = isFrescos ? 'Frescos' : 'Secos';

    const canvasIdMap = {
      recibo: `chart${prefix}Recibo`,
      despacho: `chart${prefix}Despacho`,
      inventario: `chart${prefix}Inventario`
    };
    const titleMap = {
      recibo: `Recibo (Entradas) - CD ${prefix.toUpperCase()}`,
      despacho: `Despacho (Salidas) - CD ${prefix.toUpperCase()}`,
      inventario: `Inventario - CD ${prefix.toUpperCase()}`
    };
    const colorMap = {
      recibo: '#2563eb',
      despacho: '#ea580c',
      inventario: '#059669'
    };

    const targetCanvasId = canvasIdMap[processKey] || canvasIdMap.recibo;
    const label = titleMap[processKey] || 'Gráfico Throughput';
    const srcCanvas = document.getElementById(targetCanvasId);
    if (!srcCanvas) {
      showToast('Gráfico no encontrado para copiar', 'danger');
      return;
    }

    isCopyingImageInProgress = true;

    try {
      // Crear canvas panorámico individual (1600 x 720) en Retina 2x
      const W = 1600;
      const H = 720;
      const scale = 2;
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.round(W * scale);
      offscreen.height = Math.round(H * scale);
      const ctx = offscreen.getContext('2d');
      ctx.scale(scale, scale);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // Card con borde suave
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.2;
      roundRect(ctx, 20, 20, W - 40, H - 40, 12, true, true);

      // Cabecera
      const isMonth = timeGranularity === 'month';
      const displayLabel = isMonth ? `${label} (Mensual)` : label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colorMap[processKey] || '#1e293b';
      ctx.font = '800 28px Inter, -apple-system, sans-serif';
      ctx.fillText(displayLabel, 42, 50);

      // Leyenda centrada en la cabecera (sin colisión con barras ni líneas)
      drawSlideHeaderLegend(ctx, charts[targetCanvasId], W / 2, 50);

      // Badge
      ctx.textAlign = 'right';
      ctx.fillStyle = '#475569';
      ctx.font = '800 20px Inter, -apple-system, sans-serif';
      const badgeText = isMonth
        ? (processKey === 'inventario' ? 'Stock Cierre de Mes' : 'Cajas / Mes')
        : (processKey === 'inventario' ? 'Stock en Cajas' : 'Cajas / Semana');
      ctx.fillText(badgeText, W - 42, 50);

      // Dibujar gráfico con suavizado de alta calidad (sin estiramientos)
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const chartCanvas = createSlideChartCanvas(charts[targetCanvasId], W - 60, H - 90, srcCanvas, { showLegend: false });
      if (chartCanvas) {
        ctx.drawImage(chartCanvas, 30, 72, W - 60, H - 90);
      } else {
        ctx.drawImage(srcCanvas, 30, 72, W - 60, H - 90);
      }

      offscreen.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, label);
      }, 'image/png');

    } catch (err) {
      console.error('Error al capturar gráfico individual:', err);
      showToast('No se pudo copiar el gráfico. Inténtalo de nuevo.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 300);
    }
  };

  // 7. Función genérica de respaldo (sin descargas automáticas)
  window.copyElementAsImage = async function (target, labelName) {
    if (isCopyingImageInProgress) return;
    const el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;

    isCopyingImageInProgress = true;
    showToast(`Generando imagen de ${labelName || 'elemento'}...`, 'info', 1600);

    const actionElements = el.querySelectorAll('.btn-table-copy, .btn-chart-copy, .table-scroll-hint');
    actionElements.forEach(btn => btn.setAttribute('data-html2canvas-ignore', 'true'));

    try {
      await ensureHtml2Canvas();
      const canvas = await window.html2canvas(el, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: false,
        logging: false
      });

      actionElements.forEach(btn => btn.removeAttribute('data-html2canvas-ignore'));

      canvas.toBlob(async (blob) => {
        await writeBlobToClipboard(blob, labelName || 'Elemento');
      }, 'image/png');

    } catch (err) {
      actionElements.forEach(btn => btn.removeAttribute('data-html2canvas-ignore'));
      console.error('Error al capturar elemento:', err);
      showToast('No se pudo generar la imagen. Inténtalo de nuevo.', 'danger');
    } finally {
      setTimeout(() => { isCopyingImageInProgress = false; }, 300);
    }
  };
  // ══════════════════════════════════════════════
  // INICIALIZACIÓN DE DATOS Y ESTADO LIMPIO
  // ══════════════════════════════════════════════
  function initThroughputData() {
    // Al cargar la página o refrescar con F5, mantener el dashboard limpio y oculto.
    // Requiere que el usuario ingrese la URL/ID de su Google Sheet o seleccione un archivo desde Google Drive.
    window.dataSecos = null;
    window.dataFrescos = null;
    window.parsedDivisionData = null;
    window.dataDivision = null;
    window.parsedBasesData = null;
    window.dataBases = null;
    selectedWeeklyMonths.clear();

    document.getElementById('dashboardSection')?.classList.add('hidden');
    document.getElementById('connectBox')?.classList.remove('hidden');
    document.getElementById('connectionSuccessInfo')?.classList.add('hidden');
  }

  // Inicializar estado limpio al arrancar
  initThroughputData();
});
