const API_BASE = 'http://127.0.0.1:5000';
let currentEditOriginalName = null;
// Track the single currently edited row for inline edits
let currentInlineRow = null;

/// Helpers for filters
function buildQueryParams(params) {
  const esc = encodeURIComponent;
  return Object.keys(params)
    .filter(k => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .map(k => esc(k) + '=' + esc(params[k]))
    .join('&');
}

///Insert Data + Form Functions
async function newItem() {
  const inputName = document.getElementById('newInput').value.trim();
  const inputDate = document.getElementById('newDate').value; // YYYY-MM-DD
  const inputAmount = document.getElementById('newAmount').value;
  const inputType = document.getElementById('newType').value;
  const inputCategory = document.getElementById('newCategory').value;
  const inputComment = document.getElementById('newComment').value;
  const inputStatus = document.getElementById('newStatus').checked;
  if (!inputName) { showError('Escreva o nome do lançamento!'); return; }
  if (isNaN(inputAmount) || inputAmount === '') { showError('Valor precisa ser número!'); return; }
  const ok = await createTransaction(inputName, inputDate, inputAmount, inputType, inputCategory, inputComment, inputStatus);
  if (ok) {
    clearInputs();
    await applyCurrentFilters();
    alert('Lançamento adicionado!');
  }
}

async function createTransaction(inputName, inputDate, inputAmount, inputType, inputCategory, inputComment, inputStatus) {
  const formData = new FormData();
  formData.append('name', inputName);
  formData.append('t_date', inputDate);
  formData.append('amount', inputAmount);
  formData.append('t_type', inputType);
  formData.append('category', inputCategory);
  formData.append('comment', inputComment);
  formData.append('t_status', inputStatus ? '1' : '0');
  try {
    const response = await fetch(`${API_BASE}/transaction`, { method: 'post', body: formData });
    if (!response.ok) {
      const data = await response.json();
      showError(data.message || 'Erro ao adicionar lançamento.');
      return false;
    }
    return true;
  } catch (error) {
    showError('Erro ao adicionar lançamento.');
    return false;
  }
}

document.getElementById('transactionForm').addEventListener('submit', async function (e) { e.preventDefault(); if (currentEditOriginalName) { await saveEdit(); } else { await newItem(); } });
document.getElementById('cancelEdit').addEventListener('click', function(e){ e.preventDefault(); exitEditMode(); });

function clearInputs() {
  document.getElementById('newInput').value = '';
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  document.getElementById('newDate').value = `${yyyy}-${mm}-${dd}`;
  document.getElementById('newAmount').value = '';
  document.getElementById('newType').value = 'expense';
  document.getElementById('newCategory').value = '';
  document.getElementById('newComment').value = '';
  document.getElementById('newStatus').checked = false;
}


///Table Functions
function renderTransactionRow(name, t_date, amount, t_type, category, comment, t_status) {
  const table = document.getElementById('mainTable');
  const row = table.insertRow();
  row.insertCell().textContent = name;
  row.insertCell().textContent = formatDateBR(t_date);
  row.insertCell().textContent = formatReal(amount);
  const typeCell = row.insertCell();
  typeCell.textContent = mapType(t_type);
  if (t_type === 'income') { typeCell.className = 'cell-income'; } else if (t_type === 'expense') { typeCell.className = 'cell-expense'; }
  row.insertCell().textContent = mapCategory(category);
  row.insertCell().textContent = comment;
  const statusCell = row.insertCell();
  const statusCheckbox = document.createElement('input');
  statusCheckbox.type = 'checkbox';
  statusCheckbox.checked = !!t_status;
  statusCheckbox.className = 'status-checkbox';
  statusCheckbox.title = 'Alterar status';
  statusCheckbox.addEventListener('change', async function() { await updateStatus(name, statusCheckbox.checked); await applyCurrentFilters(); });
  statusCell.appendChild(statusCheckbox);
  insertButton(row.insertCell(), name);
}

async function fetchAndRenderTransactions(filters = {}) {
  showLoading(true);
  const table = document.getElementById('mainTable');
  while (table.rows.length > 1) { table.deleteRow(1); }
  try {
    const qs = buildQueryParams(filters);
    const url = qs ? `${API_BASE}/transactions?${qs}` : `${API_BASE}/transactions`;
    const response = await fetch(url);
    const data = await response.json();
    if (!data.transactions || data.transactions.length === 0) {
      table.style.display = 'none';
    } else {
      table.style.display = '';
      const now = new Date();
      const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - TRANSACTION_TABLE_DAYS);
      const visible = data.transactions.filter(item => { if (!item.t_date) return false; const d = new Date(item.t_date); return d >= cutoff; });
      visible.forEach(item => { renderTransactionRow(item.name, item.t_date, item.amount, item.t_type, item.category, item.comment, item.t_status === '1' || item.t_status === 1 || item.t_status === true); });
    }
  } catch (error) { showError('Erro ao carregar transações.'); }
  showLoading(false);
}

const TRANSACTION_TABLE_DAYS = 90;

///Updating functions
async function updateStatus(name, newStatus) {
  try {
    await fetch(`${API_BASE}/transaction/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, t_status: newStatus ? 1 : 0 }) });
  } catch (error) { showError('Erro ao atualizar status.'); }
}

///Delete functions
document.getElementById('mainTable').addEventListener('click', async function (e) { if (e.target.classList.contains('close')) { const row = e.target.closest('tr'); const nameItem = row.getElementsByTagName('td')[0].textContent; if (confirm('Você tem certeza?')) { await deleteItem(nameItem); await applyCurrentFilters(); alert('Removido!'); } } });

async function deleteItem(item) { try { await fetch(`${API_BASE}/transaction?name=${encodeURIComponent(item)}`, { method: 'delete' }); } catch (error) { showError('Erro ao remover lançamento.'); } }

function insertButton(parent, name) {
  const editBtn = document.createElement('button');
  editBtn.className = 'edit-btn';
  editBtn.type = 'button';
  editBtn.title = 'Editar';
  editBtn.textContent = '\u270E';
  editBtn.addEventListener('click', function(e) { e.preventDefault(); const row = parent.closest('tr'); startInlineEdit(row, name); });
  parent.appendChild(editBtn);
  const span = document.createElement('span');
  span.className = 'close';
  span.textContent = '\u00D7';
  parent.appendChild(span);
}

function startInlineEdit(row, originalName) {
  if (!row) return;
  // Prevent starting a new inline edit if another row is being edited
  if (currentInlineRow && currentInlineRow !== row) {
    showError('Feche a edição atual antes de editar outra linha.');
    return;
  }
  if (row.dataset.editing === '1') return;
  row.dataset.editing = '1';
  currentInlineRow = row;
  // save original texts and classes
  const cells = row.getElementsByTagName('td');
  const original = [];
  const originalClasses = [];
  for (let i = 0; i < cells.length; i++) { 
    original.push(cells[i].innerHTML); 
    originalClasses.push(cells[i].className);
  }
  row._original = original;
  row._originalClasses = originalClasses;

  // cells: 0 name,1 date,2 amount,3 type,4 category,5 comment,6 status,7 actions
  // Name
  const nameCell = cells[0];
  const nameInp = document.createElement('input'); nameInp.type = 'text'; nameInp.value = nameCell.textContent.trim(); nameInp.style.width = '100%';
  nameCell.innerHTML = ''; nameCell.appendChild(nameInp);
  // Date
  const dateCell = cells[1];
  const dateInp = document.createElement('input'); dateInp.type = 'date'; dateInp.value = (new Date(dateCell.textContent.split('/').reverse().join('-'))).toISOString().slice(0,10);
  dateCell.innerHTML = ''; dateCell.appendChild(dateInp);
  // Amount
  const amtCell = cells[2];
  const amtText = amtCell.textContent.replace(/[^0-9,-]/g,'').replace(/\./g,'').replace(',','.');
  const amtInp = document.createElement('input'); amtInp.type = 'number'; amtInp.step = '0.01'; amtInp.value = amtText || '0'; amtInp.style.width='100%';
  amtCell.innerHTML = ''; amtCell.appendChild(amtInp);
  // Type
  const typeCell = cells[3];
  const currentType = typeCell.textContent.trim().toLowerCase().startsWith('entrada') ? 'income' : 'expense';
  const typeSel = document.createElement('select'); ['income','expense'].forEach(v=>{ const o=document.createElement('option'); o.value=v; o.textContent = v==='income'?'Entrada':'Saída'; if (v === currentType) o.selected=true; typeSel.appendChild(o); });
  typeCell.innerHTML=''; typeCell.appendChild(typeSel);
  // Category
  const catCell = cells[4];
  const catSel = document.createElement('select'); categories.forEach(({value,label})=>{ const o=document.createElement('option'); o.value=value; o.textContent=label; if (catCell.textContent.trim()===label) o.selected=true; catSel.appendChild(o); });
  catCell.innerHTML=''; catCell.appendChild(catSel);
  // Comment/Observation
  const commCell = cells[5];
  const commInp = document.createElement('input'); commInp.type='text'; commInp.value = commCell.textContent.trim(); commInp.style.width='100%'; commCell.innerHTML=''; commCell.appendChild(commInp);
  // Status
  const statusCell = cells[6];
  const statusChk = document.createElement('input'); statusChk.type='checkbox'; statusChk.checked = statusCell.querySelector('input') ? statusCell.querySelector('input').checked : false; statusCell.innerHTML=''; statusCell.appendChild(statusChk);

  // Actions -> Save / Cancel
  const actionCell = cells[7];
  actionCell._old = actionCell.innerHTML;
  actionCell.innerHTML = '';
  const saveBtn = document.createElement('button'); saveBtn.type='button'; saveBtn.textContent='Salvar'; saveBtn.className='submit-btn';
  const cancelBtn = document.createElement('button'); cancelBtn.type='button'; cancelBtn.textContent='Cancelar'; cancelBtn.className='submit-btn'; cancelBtn.style.background='#777';
  actionCell.appendChild(saveBtn); actionCell.appendChild(cancelBtn);

  saveBtn.addEventListener('click', async function(e){
    e.preventDefault();
    // build form and send PUT
    const formData = new FormData();
    formData.append('name', nameInp.value.trim());
    formData.append('t_date', dateInp.value);
    formData.append('amount', amtInp.value);
    formData.append('t_type', typeSel.value);
    formData.append('category', catSel.value);
    formData.append('comment', commInp.value);
    formData.append('t_status', statusChk.checked ? '1' : '0');
    try {
      const resp = await fetch(`${API_BASE}/transaction?name=${encodeURIComponent(originalName)}`, { method: 'PUT', body: formData });
      if (!resp.ok) { const d = await resp.json().catch(()=>({})); showError(d.message || 'Erro ao salvar'); return; }
      const updated = await resp.json();
      // update row with returned values
      cells[0].textContent = updated.name || nameInp.value;
      cells[1].textContent = updated.t_date || dateInp.value;
      cells[2].textContent = formatReal(updated.amount || parseFloat(amtInp.value));
      cells[3].textContent = mapType(updated.t_type || typeSel.value);
      cells[3].className = (updated.t_type==='income') ? 'cell-income' : 'cell-expense';
      cells[4].textContent = mapCategory(updated.category || catSel.value);
      cells[5].textContent = updated.comment || commInp.value;
      // status checkbox
      cells[6].innerHTML=''; const newChk = document.createElement('input'); newChk.type='checkbox'; newChk.checked = (updated.t_status==='1' || updated.t_status===1 || updated.t_status===true); newChk.className='status-checkbox'; newChk.addEventListener('change', async function(){ await updateStatus(cells[0].textContent, newChk.checked); await applyCurrentFilters(); }); cells[6].appendChild(newChk);
      // restore action cell
      actionCell.innerHTML = actionCell._old;
      row.dataset.editing = '0';
      if (currentInlineRow === row) currentInlineRow = null;
      // refresh balances after editing
      await applyCurrentFilters();
    } catch (err) { showError('Erro ao salvar alterações'); }
  });

  cancelBtn.addEventListener('click', function(e){ e.preventDefault(); // restore
    const originalClasses = row._originalClasses || [];
    for (let i=0;i<original.length;i++) {
      cells[i].innerHTML = original[i];
      if (originalClasses[i] !== undefined) cells[i].className = originalClasses[i];
    }
    actionCell.innerHTML = actionCell._old;
    row.dataset.editing = '0';
    if (currentInlineRow === row) currentInlineRow = null;
    // reattach status change handler for restored checkbox
    const chk = cells[6].querySelector('input'); if (chk) { chk.addEventListener('change', async function(){ await updateStatus(cells[0].textContent, chk.checked); await applyCurrentFilters(); }); }
  });
}


/// Options Functions
const categories = [ { value: '', label: 'Categoria' }, { value: 'expenses', label: 'Despesas Gerais' }, { value: 'gratuities', label: 'Gratificações' }, { value: 'salaries', label: 'Salários' }, { value: 'withdrawals', label: 'Saque Banco' }, { value: 'cash_exchange', label: 'Troco Caixa' }, { value: 'income', label: 'Venda Caixa' }, { value: 'otherstores', label: 'Outras Lojas' }, { value: 'other', label: 'Outros' } ];
const categoryMap = Object.fromEntries(categories.map(c => [c.value, c.label]));
function mapType(type) { return type === 'income' ? 'Entrada' : 'Saída'; }
function mapCategory(cat) { return categoryMap[cat] || cat; }

document.addEventListener('DOMContentLoaded', function() {
  var categorySelect = document.getElementById('newCategory');
  if (categorySelect) { categorySelect.innerHTML = ''; categories.forEach(({ value, label }) => { const option = document.createElement('option'); option.value = value; option.textContent = label; categorySelect.appendChild(option); }); }
  // populate filter category select
  var filterCategory = document.getElementById('filterCategory');
  if (filterCategory) { filterCategory.innerHTML = ''; categories.forEach(({ value, label }) => { const option = document.createElement('option'); option.value = value; option.textContent = label; filterCategory.appendChild(option); }); }
  // Calendar toggle button
  const toggle = document.getElementById('toggleCalendar');
  const calContainer = document.getElementById('calendarContainer');
  if (toggle && calContainer) {
    toggle.addEventListener('click', async function() {
      if (calContainer.style.display === 'none' || !calContainer.style.display) {
        // show and fetch current month in calendar-only mode
        const today = new Date();
        const y = today.getFullYear();
        const m = today.getMonth() + 1;
        // set calendar-only class on body so CSS hides other sections
        document.body.classList.add('calendar-only');
        calContainer.style.display = '';
        await fetchAndRenderCalendar(y, m);
        // show close button, hide toggle
        const closeBtn = document.getElementById('closeCalendar');
        if (closeBtn) closeBtn.style.display = '';
        toggle.style.display = 'none';
      } else {
        // fallback: hide calendar and remove calendar-only class
        calContainer.style.display = 'none';
        document.body.classList.remove('calendar-only');
      }
    });
    // close button handler
    const closeBtn = document.getElementById('closeCalendar');
    if (closeBtn) {
      closeBtn.addEventListener('click', function() {
        calContainer.style.display = 'none';
        closeBtn.style.display = 'none';
        toggle.style.display = '';
        // remove calendar-only class
        document.body.classList.remove('calendar-only');
        // focus the first stat card for a 'return' feel
        const stat = document.querySelector('.stat-card'); if (stat) stat.scrollIntoView({behavior: 'smooth'});
      });
    }
  }
});

/// Format Functions
function formatDateBR(dateStr) { if (!dateStr) return ''; const [y, m, d] = dateStr.split('-'); if (!y || !m || !d) return dateStr; return `${d}/${m}/${y}`; }
function formatReal(amount) { if (typeof amount === 'string') amount = parseFloat(amount); if (isNaN(amount)) return ''; return amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

/// Extra functions
function showError(msg) { const banner = document.getElementById('errorBanner'); banner.textContent = msg; banner.style.display = 'block'; setTimeout(() => { banner.style.display = 'none'; }, 8000); }
function showLoading(show) { document.getElementById('loadingSpinner').style.display = show ? 'block' : 'none'; }

/// Balance Cards Functions
// Removed duplicate updateStats - using fetchSummary instead for filtered stats

// Summary / Calendar functions
async function fetchSummary(filters = {}) {
  try {
    const qs = buildQueryParams(filters);
    const url = qs ? `${API_BASE}/transactions/summary?${qs}` : `${API_BASE}/transactions/summary`;
    const resp = await fetch(url);
    if (!resp.ok) return;
    const data = await resp.json();
    // update stat cards with filtered totals
    const inc = document.querySelector('.stat-card-income .stat-card-amount');
    const exp = document.querySelector('.stat-card-expense .stat-card-amount');
    const bal = document.querySelector('.stat-card-balance .stat-card-amount');
    if (inc) inc.textContent = formatReal(data.total_income);
    if (exp) exp.textContent = formatReal(data.total_expenses);
    if (bal) bal.textContent = formatReal(data.balance);
  } catch (e) { console.warn('summary error', e); }
}

// Fetch and render the global balance (unfiltered) into the top card
async function fetchGlobalBalance() {
  try {
    const resp = await fetch(`${API_BASE}/transactions/summary`);
    if (!resp.ok) return;
    const data = await resp.json();
    const el = document.getElementById('globalBalanceAmount');
    if (el) el.textContent = formatReal(data.balance);
  } catch (e) { console.warn('global balance error', e); }
}

async function fetchAndRenderCalendar(year, month) { try { const resp = await fetch(`${API_BASE}/calendar/month?year=${year}&month=${month}`); if (!resp.ok) return; const data = await resp.json(); renderCalendar(data); } catch (e) { console.warn('calendar error', e); } }

function renderCalendar(data) {
  const container = document.getElementById('calendarContainer');
  container.innerHTML = '';
  if (!data || !data.days) return;

  // Navigation (prev / month / next)
  const nav = document.createElement('div');
  nav.className = 'calendar-nav';

  const prevBtn = document.createElement('button');
  prevBtn.className = 'calendar-nav-btn';
  prevBtn.textContent = '<';
  nav.appendChild(prevBtn);

  const monthTitle = document.createElement('div');
  monthTitle.className = 'calendar-header';
  monthTitle.textContent = new Date(data.year, data.month - 1, 1).toLocaleString('pt-BR', { month: 'long', year: 'numeric' });
  nav.appendChild(monthTitle);

  const nextBtn = document.createElement('button');
  nextBtn.className = 'calendar-nav-btn';
  nextBtn.textContent = '>';
  nav.appendChild(nextBtn);

  container.appendChild(nav);

  // weekday labels (start on Monday)
  const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const weekdayRow = document.createElement('div');
  weekdayRow.className = 'calendar-weekdays';
  weekdays.forEach(w => { const el = document.createElement('div'); el.className = 'calendar-weekday'; el.textContent = w; weekdayRow.appendChild(el); });
  container.appendChild(weekdayRow);

  const grid = document.createElement('div');
  grid.className = 'calendar-grid';

  function addEmptyCell() {
    const empty = document.createElement('div');
    empty.className = 'cal-day empty';
    grid.appendChild(empty);
  }

  // Leading empty cells (calendar grid starts on Monday)
  // Calculate which day of week the 1st falls on
  const firstDayOfMonth = new Date(data.year, data.month - 1, 1);
  const firstDayIndex = (firstDayOfMonth.getDay() + 6) % 7; // shift so Monday=0
  for (let i = 0; i < firstDayIndex; i++) addEmptyCell();

  // cumulative balance (starts with previous months' balance)
  let cumulative = parseFloat(data.previous_balance || 0);
  data.days.forEach(d => {
    cumulative += (parseFloat(d.total_income || 0) - parseFloat(d.total_expenses || 0));

    const cell = document.createElement('div');
    cell.className = 'cal-day';
    if (d.is_weekend) cell.classList.add('weekend');
    if (d.is_holiday) cell.classList.add('holiday');

    const balanceEl = document.createElement('div'); balanceEl.className = 'cal-day-balance'; balanceEl.textContent = formatReal(cumulative);

    // Day number with inline holiday badge (if any)
    const numContainer = document.createElement('div');
    numContainer.className = 'cal-day-num-container';
    const num = document.createElement('div'); num.className = 'cal-day-num'; num.textContent = d.day;
    numContainer.appendChild(num);
    if (d.is_holiday && d.holidays && d.holidays.length) {
      const hspan = document.createElement('span');
      hspan.className = 'cal-day-holiday-inline';
      const fullName = d.holidays.join(', ');
      hspan.textContent = fullName;
      hspan.title = fullName; // tooltip on hover
      numContainer.appendChild(hspan);
    }

    const amounts = document.createElement('div'); amounts.className = 'cal-day-amounts';
    const inc = document.createElement('div'); inc.className = 'cal-day-inc'; inc.textContent = formatReal(d.total_income);
    const exp = document.createElement('div'); exp.className = 'cal-day-exp'; exp.textContent = formatReal(d.total_expenses);
    amounts.appendChild(inc); amounts.appendChild(exp);

    cell.appendChild(numContainer);
    cell.appendChild(balanceEl);
    cell.appendChild(amounts);
    grid.appendChild(cell);
  });

  // Trailing empty cells to complete last week
  const remainder = grid.children.length % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i++) addEmptyCell();
  }

  container.appendChild(grid);

  // Wire prev/next
  prevBtn.addEventListener('click', function() {
    let y = data.year; let m = data.month;
    m -= 1; if (m < 1) { m = 12; y -= 1; }
    fetchAndRenderCalendar(y, m);
  });
  nextBtn.addEventListener('click', function() {
    let y = data.year; let m = data.month;
    m += 1; if (m > 12) { m = 1; y += 1; }
    fetchAndRenderCalendar(y, m);
  });
}

// Filter wiring
async function applyCurrentFilters() {
  const start = document.getElementById('filterStart').value;
  const end = document.getElementById('filterEnd').value;
  const type = document.getElementById('filterType').value;
  const category = document.getElementById('filterCategory').value;
  const filters = {};
  if (start) filters.start_date = start;
  if (end) filters.end_date = end;
  if (type) filters.t_type = type;
  if (category) filters.category = category;
  await fetchAndRenderTransactions(filters);
  await fetchSummary(filters);
  // if calendar visible, update it (uses start date or today)
  const calContainer = document.getElementById('calendarContainer');
  if (calContainer && calContainer.style.display !== 'none') {
    let ref = start || new Date().toISOString().slice(0,10);
    const [y,m] = ref.split('-');
    fetchAndRenderCalendar(parseInt(y), parseInt(m));
  }
  // refresh global balance (always reflects ALL operations)
  await fetchGlobalBalance();
}

document.getElementById('applyFilters').addEventListener('click', async function(e){ e.preventDefault(); await applyCurrentFilters(); });
document.getElementById('resetFilters').addEventListener('click', async function(e){ e.preventDefault(); document.getElementById('filterStart').value = ''; document.getElementById('filterEnd').value = ''; document.getElementById('filterType').value = ''; document.getElementById('filterCategory').value = ''; await applyCurrentFilters(); });

// Initial population
(async function init() { 
  const today = new Date(); 
  const yyyy = today.getFullYear(); 
  const mm = String(today.getMonth()+1).padStart(2,'0'); 
  const firstDay = `${yyyy}-${mm}-01`;
  const lastDay = new Date(yyyy, today.getMonth() + 1, 0).toISOString().slice(0,10);
  document.getElementById('filterStart').value = firstDay;
  document.getElementById('filterEnd').value = lastDay;
  await applyCurrentFilters(); 
  await fetchGlobalBalance(); 
})();
