// === StudioCreators Finanzplan App ===

const MONTHS = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const YEARS = [2026, 2027, 2028];
const STORAGE_KEY = 'studiocreators_finanzplan';

// --- Data Model ---

function createEmptyScenario(name) {
  return {
    name,
    revenue: [],       // [{ name, monthlyAmount, growthRate, startMonth }]
    personnel: [],     // [{ role, grossSalary, count, startMonth }]
    operating: [],     // [{ category, monthlyAmount, startMonth }]
    investments: [],   // [{ item, amount, month }]
    financing: [],     // [{ source, type, amount, month, interestRate }]
    startCapital: 0,
  };
}

let state = {
  activeScenario: 'base',
  scenarios: {
    base: createEmptyScenario('Base Case'),
    best: createEmptyScenario('Best Case'),
    worst: createEmptyScenario('Worst Case'),
  },
  discussions: {},  // { sectionKey: [{ author, text, timestamp, scenario }] }
  founderNames: [], // saved author names for quick-select
};

// --- Persistence ---

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const loaded = JSON.parse(raw);
      state = { ...state, ...loaded };
      // Ensure all scenarios exist
      for (const key of ['base', 'best', 'worst']) {
        if (!state.scenarios[key]) {
          state.scenarios[key] = createEmptyScenario(key === 'base' ? 'Base Case' : key === 'best' ? 'Best Case' : 'Worst Case');
        }
      }
    } catch (e) {
      console.error('Failed to load state:', e);
    }
  }
}

// --- Current Scenario Helper ---

function cs() {
  return state.scenarios[state.activeScenario];
}

// --- Month Index Helper ---
// Returns 0..35 for month index across 3 years
function monthLabel(i) {
  const year = YEARS[Math.floor(i / 12)];
  const month = MONTHS[i % 12];
  return `${month} ${year}`;
}

function monthOptions() {
  let html = '';
  for (let i = 0; i < 36; i++) {
    html += `<option value="${i}">${monthLabel(i)}</option>`;
  }
  return html;
}

// --- Scenario Switching ---

function switchScenario(key) {
  state.activeScenario = key;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`.tab[data-scenario="${key}"]`).classList.add('active');
  document.getElementById('compareView').classList.add('hidden');
  document.getElementById('planningView').classList.remove('hidden');
  renderAll();
  saveState();
}

// --- Rendering ---

function renderAll() {
  renderRevenue();
  renderPersonnel();
  renderOperating();
  renderInvestments();
  renderFinancing();
  renderCashflow();
  updateDashboard();
  renderAllDiscussions();
}

// --- Revenue ---

function addRevenueStream() {
  cs().revenue.push({ name: '', monthlyAmount: 0, growthRate: 0, startMonth: 0 });
  saveState();
  renderRevenue();
}

function renderRevenue() {
  const container = document.getElementById('revenueStreams');
  const data = cs().revenue;
  if (data.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">Noch keine Umsatzquellen. Klicke "+ Umsatzquelle" um loszulegen.</p>';
    document.getElementById('revenueTotalMonthly').textContent = fmt(0);
    return;
  }

  container.innerHTML = `
    <div class="entry-row revenue" style="font-size:0.75rem;color:var(--text-muted);border-bottom:1px solid var(--border);">
      <span>Bezeichnung</span><span>Monatl. Betrag</span><span>Wachstum %/Monat</span><span>Ab Monat</span><span></span>
    </div>
    ${data.map((r, i) => `
      <div class="entry-row revenue">
        <input type="text" value="${esc(r.name)}" placeholder="z.B. SaaS Abo" onchange="updateRevenue(${i},'name',this.value)">
        <input type="number" value="${r.monthlyAmount}" placeholder="0" onchange="updateRevenue(${i},'monthlyAmount',+this.value)">
        <input type="number" value="${r.growthRate}" step="0.5" placeholder="0" onchange="updateRevenue(${i},'growthRate',+this.value)">
        <select onchange="updateRevenue(${i},'startMonth',+this.value)">${monthOptions().replace(`value="${r.startMonth}"`, `value="${r.startMonth}" selected`)}</select>
        <button class="btn btn-danger" onclick="removeRevenue(${i})">&#x2715;</button>
      </div>
    `).join('')}
  `;

  // Monthly total (first active month)
  const total = data.reduce((sum, r) => sum + r.monthlyAmount, 0);
  document.getElementById('revenueTotalMonthly').textContent = fmt(total);
  recalculate();
}

function updateRevenue(i, field, value) {
  cs().revenue[i][field] = value;
  saveState();
  renderRevenue();
}

function removeRevenue(i) {
  cs().revenue.splice(i, 1);
  saveState();
  renderRevenue();
}

// --- Personnel ---

function addPersonnel() {
  cs().personnel.push({ role: '', grossSalary: 0, count: 1, startMonth: 0 });
  saveState();
  renderPersonnel();
}

function renderPersonnel() {
  const container = document.getElementById('personnelList');
  const data = cs().personnel;
  if (data.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">Noch keine Positionen angelegt.</p>';
    document.getElementById('personnelTotal').textContent = fmt(0);
    return;
  }

  container.innerHTML = `
    <div class="entry-row personnel" style="font-size:0.75rem;color:var(--text-muted);border-bottom:1px solid var(--border);">
      <span>Rolle / Position</span><span>Bruttogehalt</span><span>Anzahl</span><span>Ab Monat</span><span></span>
    </div>
    ${data.map((p, i) => `
      <div class="entry-row personnel">
        <input type="text" value="${esc(p.role)}" placeholder="z.B. Entwickler" onchange="updatePersonnel(${i},'role',this.value)">
        <input type="number" value="${p.grossSalary}" placeholder="0" onchange="updatePersonnel(${i},'grossSalary',+this.value)">
        <input type="number" value="${p.count}" min="1" onchange="updatePersonnel(${i},'count',+this.value)">
        <select onchange="updatePersonnel(${i},'startMonth',+this.value)">${monthOptions().replace(`value="${p.startMonth}"`, `value="${p.startMonth}" selected`)}</select>
        <button class="btn btn-danger" onclick="removePersonnel(${i})">&#x2715;</button>
      </div>
    `).join('')}
  `;

  const total = data.reduce((sum, p) => sum + p.grossSalary * p.count * 1.2, 0); // ~20% Sozialabgaben
  document.getElementById('personnelTotal').textContent = fmt(total) + ' (inkl. ~20% AG-Anteil)';
  recalculate();
}

function updatePersonnel(i, field, value) {
  cs().personnel[i][field] = value;
  saveState();
  renderPersonnel();
}

function removePersonnel(i) {
  cs().personnel.splice(i, 1);
  saveState();
  renderPersonnel();
}

// --- Operating Costs ---

function addOperatingCost() {
  cs().operating.push({ category: '', monthlyAmount: 0, startMonth: 0 });
  saveState();
  renderOperating();
}

function renderOperating() {
  const container = document.getElementById('operatingList');
  const data = cs().operating;
  if (data.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">Noch keine Betriebskosten angelegt.</p>';
    document.getElementById('operatingTotal').textContent = fmt(0);
    return;
  }

  container.innerHTML = `
    <div class="entry-row operating" style="font-size:0.75rem;color:var(--text-muted);border-bottom:1px solid var(--border);">
      <span>Kategorie</span><span>Monatl. Betrag</span><span>Ab Monat</span><span></span>
    </div>
    ${data.map((o, i) => `
      <div class="entry-row operating">
        <input type="text" value="${esc(o.category)}" placeholder="z.B. Miete, Software" onchange="updateOperating(${i},'category',this.value)">
        <input type="number" value="${o.monthlyAmount}" placeholder="0" onchange="updateOperating(${i},'monthlyAmount',+this.value)">
        <select onchange="updateOperating(${i},'startMonth',+this.value)">${monthOptions().replace(`value="${o.startMonth}"`, `value="${o.startMonth}" selected`)}</select>
        <button class="btn btn-danger" onclick="removeOperating(${i})">&#x2715;</button>
      </div>
    `).join('')}
  `;

  const total = data.reduce((sum, o) => sum + o.monthlyAmount, 0);
  document.getElementById('operatingTotal').textContent = fmt(total);
  recalculate();
}

function updateOperating(i, field, value) {
  cs().operating[i][field] = value;
  saveState();
  renderOperating();
}

function removeOperating(i) {
  cs().operating.splice(i, 1);
  saveState();
  renderOperating();
}

// --- Investments ---

function addInvestment() {
  cs().investments.push({ item: '', amount: 0, month: 0 });
  saveState();
  renderInvestments();
}

function renderInvestments() {
  const container = document.getElementById('investmentList');
  const data = cs().investments;
  if (data.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">Noch keine Investitionen geplant.</p>';
    document.getElementById('investmentTotal').textContent = fmt(0);
    return;
  }

  container.innerHTML = `
    <div class="entry-row investment" style="font-size:0.75rem;color:var(--text-muted);border-bottom:1px solid var(--border);">
      <span>Bezeichnung</span><span>Betrag</span><span>Monat</span><span></span>
    </div>
    ${data.map((inv, i) => `
      <div class="entry-row investment">
        <input type="text" value="${esc(inv.item)}" placeholder="z.B. Kamera-Equipment" onchange="updateInvestment(${i},'item',this.value)">
        <input type="number" value="${inv.amount}" placeholder="0" onchange="updateInvestment(${i},'amount',+this.value)">
        <select onchange="updateInvestment(${i},'month',+this.value)">${monthOptions().replace(`value="${inv.month}"`, `value="${inv.month}" selected`)}</select>
        <button class="btn btn-danger" onclick="removeInvestment(${i})">&#x2715;</button>
      </div>
    `).join('')}
  `;

  const total = data.reduce((sum, inv) => sum + inv.amount, 0);
  document.getElementById('investmentTotal').textContent = fmt(total);
  recalculate();
}

function updateInvestment(i, field, value) {
  cs().investments[i][field] = value;
  saveState();
  renderInvestments();
}

function removeInvestment(i) {
  cs().investments.splice(i, 1);
  saveState();
  renderInvestments();
}

// --- Financing ---

function addFinancingSource() {
  cs().financing.push({ source: '', type: 'equity', amount: 0, month: 0, interestRate: 0 });
  saveState();
  renderFinancing();
}

function renderFinancing() {
  const container = document.getElementById('financingList');
  const data = cs().financing;
  if (data.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">Noch keine Finanzierungsquellen.</p>';
    document.getElementById('financingTotal').textContent = fmt(0);
    return;
  }

  container.innerHTML = `
    <div class="entry-row financing" style="font-size:0.75rem;color:var(--text-muted);border-bottom:1px solid var(--border);">
      <span>Quelle</span><span>Typ</span><span>Betrag</span><span>Monat</span><span></span>
    </div>
    ${data.map((f, i) => `
      <div class="entry-row financing">
        <input type="text" value="${esc(f.source)}" placeholder="z.B. KfW Gründerkredit" onchange="updateFinancing(${i},'source',this.value)">
        <select onchange="updateFinancing(${i},'type',this.value)">
          <option value="equity" ${f.type === 'equity' ? 'selected' : ''}>Eigenkapital</option>
          <option value="loan" ${f.type === 'loan' ? 'selected' : ''}>Darlehen</option>
          <option value="grant" ${f.type === 'grant' ? 'selected' : ''}>Förderung</option>
          <option value="investor" ${f.type === 'investor' ? 'selected' : ''}>Investor</option>
        </select>
        <input type="number" value="${f.amount}" placeholder="0" onchange="updateFinancing(${i},'amount',+this.value)">
        <select onchange="updateFinancing(${i},'month',+this.value)">${monthOptions().replace(`value="${f.month}"`, `value="${f.month}" selected`)}</select>
        <button class="btn btn-danger" onclick="removeFinancing(${i})">&#x2715;</button>
      </div>
    `).join('')}
  `;

  const total = data.reduce((sum, f) => sum + f.amount, 0);
  document.getElementById('financingTotal').textContent = fmt(total);
  recalculate();
}

function updateFinancing(i, field, value) {
  cs().financing[i][field] = value;
  saveState();
  renderFinancing();
}

function removeFinancing(i) {
  cs().financing.splice(i, 1);
  saveState();
  renderFinancing();
}

// --- Cashflow Calculation ---

function calcMonthlyData(scenario) {
  const s = state.scenarios[scenario];
  const months = new Array(36).fill(null).map(() => ({
    revenue: 0, personnel: 0, operating: 0, investment: 0, financing: 0
  }));

  // Revenue with growth
  for (const r of s.revenue) {
    for (let m = r.startMonth; m < 36; m++) {
      const monthsActive = m - r.startMonth;
      const growth = Math.pow(1 + r.growthRate / 100, monthsActive);
      months[m].revenue += r.monthlyAmount * growth;
    }
  }

  // Personnel (with ~20% employer contributions)
  for (const p of s.personnel) {
    for (let m = p.startMonth; m < 36; m++) {
      months[m].personnel += p.grossSalary * p.count * 1.2;
    }
  }

  // Operating costs
  for (const o of s.operating) {
    for (let m = o.startMonth; m < 36; m++) {
      months[m].operating += o.monthlyAmount;
    }
  }

  // Investments (one-time)
  for (const inv of s.investments) {
    months[inv.month].investment += inv.amount;
  }

  // Financing inflows
  for (const f of s.financing) {
    months[f.month].financing += f.amount;
  }

  return months;
}

function renderCashflow() {
  const data = calcMonthlyData(state.activeScenario);
  const startCap = parseFloat(document.getElementById('startCapital').value) || 0;
  cs().startCapital = startCap;

  const table = document.getElementById('cashflowTable');
  const yearlyMonths = [
    { label: 'Jahr 1 (monatl.)', range: [0, 12] },
    { label: 'Jahr 2 (quartalsweise)', range: [12, 24], quarterly: true },
    { label: 'Jahr 3 (quartalsweise)', range: [24, 36], quarterly: true },
  ];

  // Build header
  let headerHTML = '<tr><th>Position</th>';
  for (const yr of yearlyMonths) {
    if (yr.quarterly) {
      for (let q = 0; q < 4; q++) {
        const mStart = yr.range[0] + q * 3;
        headerHTML += `<th${q === 0 ? ' class="year-separator"' : ''}>${MONTHS[mStart % 12]}-${MONTHS[(mStart + 2) % 12]} ${YEARS[Math.floor(mStart / 12)]}</th>`;
      }
    } else {
      for (let m = yr.range[0]; m < yr.range[1]; m++) {
        headerHTML += `<th${m === yr.range[0] && m > 0 ? ' class="year-separator"' : ''}>${MONTHS[m % 12]}</th>`;
      }
    }
  }
  headerHTML += '<th>Gesamt</th></tr>';
  table.querySelector('thead').innerHTML = headerHTML;

  // Rows
  const rows = [
    { label: 'Einnahmen', key: 'revenue', positive: true },
    { label: 'Personalkosten', key: 'personnel', positive: false },
    { label: 'Betriebskosten', key: 'operating', positive: false },
    { label: 'Investitionen', key: 'investment', positive: false },
    { label: 'Finanzierung', key: 'financing', positive: true },
    { label: 'Cashflow (netto)', key: 'net', computed: true },
    { label: 'Kontostand', key: 'balance', computed: true },
  ];

  let bodyHTML = '';
  for (const row of rows) {
    const isTotal = row.key === 'net' || row.key === 'balance';
    bodyHTML += `<tr${isTotal ? ' class="total-row"' : ''}><td>${row.label}</td>`;

    let running = startCap;
    let grandTotal = 0;

    for (const yr of yearlyMonths) {
      if (yr.quarterly) {
        for (let q = 0; q < 4; q++) {
          const mStart = yr.range[0] + q * 3;
          let val = 0;
          for (let m = mStart; m < mStart + 3; m++) {
            if (row.key === 'net') {
              val += data[m].revenue + data[m].financing - data[m].personnel - data[m].operating - data[m].investment;
            } else if (row.key === 'balance') {
              const net = data[m].revenue + data[m].financing - data[m].personnel - data[m].operating - data[m].investment;
              running += net;
              val = running; // last value in quarter
            } else {
              val += data[m][row.key];
            }
          }
          if (row.key !== 'balance') grandTotal += val;
          else grandTotal = running;
          const cls = row.key === 'balance' ? (val >= 0 ? 'positive' : 'negative') :
                      row.key === 'net' ? (val >= 0 ? 'positive' : 'negative') : '';
          bodyHTML += `<td${q === 0 ? ' class="year-separator ' + cls + '"' : (cls ? ' class="' + cls + '"' : '')}>${fmt(Math.round(val))}</td>`;
        }
      } else {
        for (let m = yr.range[0]; m < yr.range[1]; m++) {
          let val;
          if (row.key === 'net') {
            val = data[m].revenue + data[m].financing - data[m].personnel - data[m].operating - data[m].investment;
            grandTotal += val;
          } else if (row.key === 'balance') {
            const net = data[m].revenue + data[m].financing - data[m].personnel - data[m].operating - data[m].investment;
            running += net;
            val = running;
            grandTotal = running;
          } else {
            val = data[m][row.key];
            grandTotal += val;
          }
          const cls = (row.key === 'balance' || row.key === 'net') ? (val >= 0 ? 'positive' : 'negative') : '';
          bodyHTML += `<td${m === yr.range[0] && m > 0 ? ' class="year-separator ' + cls + '"' : (cls ? ' class="' + cls + '"' : '')}>${fmt(Math.round(val))}</td>`;
        }
      }
    }

    const totalCls = (row.key === 'balance' || row.key === 'net') ? (grandTotal >= 0 ? 'positive' : 'negative') : '';
    bodyHTML += `<td${totalCls ? ' class="' + totalCls + '"' : ''}>${fmt(Math.round(grandTotal))}</td></tr>`;
  }

  table.querySelector('tbody').innerHTML = bodyHTML;
  saveState();
}

// --- Dashboard KPIs ---

function updateDashboard() {
  const data = calcMonthlyData(state.activeScenario);
  const startCap = cs().startCapital || 0;

  let totalRevenue = 0, totalCosts = 0, totalFinancing = 0;
  let minBalance = startCap;
  let running = startCap;
  let breakevenMonth = null;
  let cumulativeProfit = 0;

  for (let m = 0; m < 36; m++) {
    totalRevenue += data[m].revenue;
    const costs = data[m].personnel + data[m].operating + data[m].investment;
    totalCosts += costs;
    totalFinancing += data[m].financing;

    const net = data[m].revenue + data[m].financing - costs;
    running += net;
    if (running < minBalance) minBalance = running;

    cumulativeProfit += data[m].revenue - data[m].personnel - data[m].operating;
    if (breakevenMonth === null && cumulativeProfit > 0) {
      breakevenMonth = m;
    }
  }

  document.getElementById('kpiRevenue').textContent = fmt(Math.round(totalRevenue));
  document.getElementById('kpiRevenue').className = 'kpi-value';

  document.getElementById('kpiCosts').textContent = fmt(Math.round(totalCosts));
  document.getElementById('kpiCosts').className = 'kpi-value negative';

  const profit = totalRevenue - totalCosts;
  document.getElementById('kpiProfit').textContent = fmt(Math.round(profit));
  document.getElementById('kpiProfit').className = 'kpi-value ' + (profit >= 0 ? '' : 'negative');

  const capitalNeed = minBalance < 0 ? Math.abs(minBalance) : 0;
  document.getElementById('kpiCapital').textContent = fmt(Math.round(capitalNeed));
  document.getElementById('kpiCapital').className = 'kpi-value ' + (capitalNeed > 0 ? 'negative' : '');

  document.getElementById('kpiBreakeven').textContent = breakevenMonth !== null ? monthLabel(breakevenMonth) : '—';

  document.getElementById('kpiMinCash').textContent = fmt(Math.round(minBalance));
  document.getElementById('kpiMinCash').className = 'kpi-value ' + (minBalance >= 0 ? '' : 'negative');
}

function recalculate() {
  renderCashflow();
  updateDashboard();
}

// --- Scenario Comparison ---

let compareVisible = false;

function toggleCompare() {
  compareVisible = !compareVisible;
  document.getElementById('compareView').classList.toggle('hidden', !compareVisible);
  document.getElementById('planningView').classList.toggle('hidden', compareVisible);

  if (compareVisible) renderCompare();
}

function renderCompare() {
  const scenarios = ['base', 'best', 'worst'];
  const labels = { base: 'Base Case', best: 'Best Case', worst: 'Worst Case' };
  const classes = { base: 'scenario-base', best: 'scenario-best', worst: 'scenario-worst' };

  // Calculate yearly totals for each scenario
  const yearlyData = {};
  for (const sc of scenarios) {
    const data = calcMonthlyData(sc);
    yearlyData[sc] = YEARS.map((_, yi) => {
      let rev = 0, pers = 0, ops = 0, inv = 0, fin = 0;
      for (let m = yi * 12; m < (yi + 1) * 12; m++) {
        rev += data[m].revenue;
        pers += data[m].personnel;
        ops += data[m].operating;
        inv += data[m].investment;
        fin += data[m].financing;
      }
      return { rev, pers, ops, inv, fin, net: rev - pers - ops - inv };
    });
  }

  const rowDefs = [
    { label: 'Umsatz', key: 'rev' },
    { label: 'Personalkosten', key: 'pers' },
    { label: 'Betriebskosten', key: 'ops' },
    { label: 'Investitionen', key: 'inv' },
    { label: 'Finanzierung', key: 'fin' },
    { label: 'Ergebnis', key: 'net' },
  ];

  let html = '';
  for (let yi = 0; yi < 3; yi++) {
    html += `<h3 style="margin:1.5rem 0 0.75rem;">Jahr ${yi + 1} (${YEARS[yi]})</h3>`;
    html += '<table class="compare-table"><thead><tr><th>Position</th>';
    for (const sc of scenarios) {
      html += `<th class="${classes[sc]}">${labels[sc]}</th>`;
    }
    html += '</tr></thead><tbody>';
    for (const row of rowDefs) {
      html += '<tr><td>' + row.label + '</td>';
      for (const sc of scenarios) {
        const val = yearlyData[sc][yi][row.key];
        html += `<td class="${classes[sc]}">${fmt(Math.round(val))}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
  }

  document.getElementById('compareContent').innerHTML = html;
}

// --- Discussion System ---

let currentDiscussionSection = null;

function toggleDiscussion(section) {
  const panel = document.getElementById(section + 'Discussion');
  panel.classList.toggle('hidden');
  if (!panel.classList.contains('hidden')) {
    renderDiscussion(section);
  }
}

function renderDiscussion(section) {
  const key = `${section}_${state.activeScenario}`;
  const entries = state.discussions[key] || [];
  const panel = document.getElementById(section + 'Discussion');

  let html = '';
  if (entries.length === 0) {
    html += '<p style="color:var(--text-muted);font-size:0.85rem;">Noch keine Kommentare. Startet die Diskussion!</p>';
  } else {
    for (const e of entries) {
      html += `
        <div class="discussion-entry">
          <div class="discussion-meta">
            <span class="discussion-author">${esc(e.author)}</span>
            <span class="discussion-time">${new Date(e.timestamp).toLocaleString('de-DE')}</span>
          </div>
          <div class="discussion-text">${esc(e.text)}</div>
        </div>
      `;
    }
  }

  html += `<button class="discussion-add-btn" onclick="openDiscussionModal('${section}')">+ Kommentar hinzufügen</button>`;
  panel.innerHTML = html;

  // Update badge
  const badge = document.getElementById(section + 'Badge');
  if (badge) badge.textContent = entries.length;
}

function renderAllDiscussions() {
  for (const section of ['revenue', 'personnel', 'operating', 'investment', 'cashflow', 'financing']) {
    const key = `${section}_${state.activeScenario}`;
    const entries = state.discussions[key] || [];
    const badge = document.getElementById(section + 'Badge');
    if (badge) badge.textContent = entries.length;
  }
}

function openDiscussionModal(section) {
  currentDiscussionSection = section;
  const modal = document.getElementById('discussionModal');
  modal.classList.remove('hidden');

  // Pre-fill last used author
  const authorInput = document.getElementById('discussionAuthor');
  if (state.founderNames.length > 0 && !authorInput.value) {
    authorInput.value = state.founderNames[state.founderNames.length - 1];
  }
  document.getElementById('discussionText').value = '';
  document.getElementById('discussionText').focus();
}

function closeDiscussionModal() {
  document.getElementById('discussionModal').classList.add('hidden');
  currentDiscussionSection = null;
}

function submitDiscussion() {
  const author = document.getElementById('discussionAuthor').value.trim();
  const text = document.getElementById('discussionText').value.trim();
  if (!author || !text) return;

  const key = `${currentDiscussionSection}_${state.activeScenario}`;
  if (!state.discussions[key]) state.discussions[key] = [];
  state.discussions[key].push({ author, text, timestamp: Date.now() });

  // Remember author name
  if (!state.founderNames.includes(author)) {
    state.founderNames.push(author);
  }

  saveState();
  closeDiscussionModal();
  renderDiscussion(currentDiscussionSection);
}

// --- Export / Import ---

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `studiocreators-finanzplan-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      state = { ...state, ...imported };
      saveState();
      renderAll();
    } catch (err) {
      alert('Fehler beim Import: ' + err.message);
    }
  };
  reader.readAsText(file);
}

// --- Utilities ---

function fmt(n) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
}

function esc(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Init ---

document.addEventListener('DOMContentLoaded', () => {
  loadState();
  // Restore start capital input
  document.getElementById('startCapital').value = cs().startCapital || 0;
  renderAll();
});
