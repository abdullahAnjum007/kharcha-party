export const adminPageHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>kharcha.party — admin</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #11100F; color: #F8F4EC; }
  header { padding: 20px 24px; border-bottom: 1px solid #3A3632; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  h1 { font-size: 20px; margin: 0; }
  h1 span { color: #A8A19A; font-weight: 400; font-size: 13px; display: block; margin-top: 2px; }
  main { padding: 20px 24px; max-width: 1100px; margin: 0 auto; }
  .toolbar { display: flex; gap: 10px; align-items: center; margin-bottom: 14px; flex-wrap: wrap; }
  button { font: inherit; cursor: pointer; border: none; border-radius: 10px; padding: 9px 16px; font-weight: 700; font-size: 13px; }
  .btn-primary { background: #D6F36A; color: #11100F; }
  .btn-danger { background: #FF6B6B; color: #11100F; }
  .btn-ghost { background: #1D1B19; color: #F8F4EC; border: 1px solid #3A3632; }
  .btn-ghost:hover { background: #282522; }
  .stat { background: #1D1B19; border: 1px solid #3A3632; border-radius: 12px; padding: 10px 14px; font-size: 13px; color: #A8A19A; }
  .stat b { color: #F8F4EC; font-size: 16px; }
  table { width: 100%; border-collapse: collapse; background: #1D1B19; border-radius: 14px; overflow: hidden; border: 1px solid #3A3632; }
  th, td { text-align: left; padding: 10px 12px; font-size: 13px; border-bottom: 1px solid #3A3632; }
  th { color: #A8A19A; font-size: 10px; letter-spacing: 0.6px; text-transform: uppercase; background: #282522; }
  tr:last-child td { border-bottom: none; }
  tr.group-row:hover { background: #282522; cursor: pointer; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 800; }
  .badge-active { background: rgba(214,243,106,0.15); color: #D6F36A; }
  .badge-settled { background: rgba(168,161,154,0.15); color: #A8A19A; }
  .muted { color: #A8A19A; }
  .code { font-family: ui-monospace, monospace; color: #D6F36A; }
  .empty { padding: 40px; text-align: center; color: #A8A19A; }
  .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: none; align-items: center; justify-content: center; padding: 20px; z-index: 10; }
  .overlay.open { display: flex; }
  .panel { background: #1D1B19; border: 1px solid #3A3632; border-radius: 16px; padding: 22px; width: 100%; max-width: 640px; max-height: 85vh; overflow-y: auto; }
  .panel h2 { margin: 0 0 4px; font-size: 18px; }
  .panel .close { position: sticky; top: 0; float: right; }
  .section-title { color: #A8A19A; font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; margin: 18px 0 8px; }
  .member-row, .expense-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #282522; font-size: 13px; }
  .member-row:last-child, .expense-row:last-child { border-bottom: none; }
  input[type=checkbox] { width: 16px; height: 16px; accent-color: #D6F36A; }
  .loading { padding: 30px; text-align: center; color: #A8A19A; }
</style>
</head>
<body>
<header>
  <h1>kharcha.party <span>Admin — groups, members &amp; expenses in the dev database</span></h1>
  <div class="toolbar">
    <div class="stat" id="stats">loading…</div>
    <button class="btn-ghost" onclick="loadGroups()">↻ Refresh</button>
    <button class="btn-danger" id="bulkDeleteBtn" onclick="bulkDelete()" disabled>Delete selected</button>
  </div>
</header>
<main>
  <table id="table">
    <thead>
      <tr>
        <th style="width:28px"><input type="checkbox" id="selectAll" onchange="toggleAll(this)" /></th>
        <th>Group</th>
        <th>Code</th>
        <th>Status</th>
        <th>Leader</th>
        <th>Members</th>
        <th>Expenses</th>
        <th>Created</th>
        <th></th>
      </tr>
    </thead>
    <tbody id="rows"><tr><td colspan="9" class="loading">Loading groups…</td></tr></tbody>
  </table>
</main>

<div class="overlay" id="overlay">
  <div class="panel">
    <button class="btn-ghost close" onclick="closePanel()">Close</button>
    <div id="panelContent"><div class="loading">Loading…</div></div>
  </div>
</div>

<script>
let groups = [];
const selected = new Set();

function fmtDate(iso) {
  return new Date(iso).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
}
function fmtMoney(n) {
  return 'Rs. ' + Number(n || 0).toLocaleString('en-PK');
}

async function loadGroups() {
  document.getElementById('rows').innerHTML = '<tr><td colspan="9" class="loading">Loading groups…</td></tr>';
  const res = await fetch('/api/v1/admin/groups');
  const body = await res.json();
  groups = body.data.groups;
  selected.clear();
  renderRows();
  renderStats();
}

function renderStats() {
  const totalMembers = groups.reduce((sum, g) => sum + g.memberCount, 0);
  const totalExpenses = groups.reduce((sum, g) => sum + g.expenseCount, 0);
  document.getElementById('stats').innerHTML =
    '<b>' + groups.length + '</b> groups · <b>' + totalMembers + '</b> members · <b>' + totalExpenses + '</b> expenses';
}

function renderRows() {
  const tbody = document.getElementById('rows');
  if (!groups.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty">No groups in the database. Clean slate ✨</td></tr>';
    return;
  }
  tbody.innerHTML = groups.map((g) => \`
    <tr class="group-row" data-id="\${g.id}">
      <td onclick="event.stopPropagation()"><input type="checkbox" class="row-check" data-id="\${g.id}" onchange="toggleOne(this)" /></td>
      <td onclick="openGroup('\${g.id}')">\${escapeHtml(g.name)}</td>
      <td onclick="openGroup('\${g.id}')"><span class="code">\${g.code}</span></td>
      <td onclick="openGroup('\${g.id}')"><span class="badge \${g.status === 'ACTIVE' ? 'badge-active' : 'badge-settled'}">\${g.status}</span></td>
      <td onclick="openGroup('\${g.id}')">\${g.leaderName ? escapeHtml(g.leaderName) : '<span class="muted">—</span>'}</td>
      <td onclick="openGroup('\${g.id}')">\${g.memberCount}</td>
      <td onclick="openGroup('\${g.id}')">\${g.expenseCount}</td>
      <td onclick="openGroup('\${g.id}')" class="muted">\${fmtDate(g.createdAt)}</td>
      <td onclick="event.stopPropagation()"><button class="btn-ghost" onclick="deleteOne('\${g.id}')">Delete</button></td>
    </tr>
  \`).join('');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function toggleAll(checkbox) {
  document.querySelectorAll('.row-check').forEach((el) => { el.checked = checkbox.checked; });
  selected.clear();
  if (checkbox.checked) groups.forEach((g) => selected.add(g.id));
  updateBulkButton();
}
function toggleOne(checkbox) {
  if (checkbox.checked) selected.add(checkbox.dataset.id); else selected.delete(checkbox.dataset.id);
  updateBulkButton();
}
function updateBulkButton() {
  const btn = document.getElementById('bulkDeleteBtn');
  btn.disabled = selected.size === 0;
  btn.textContent = selected.size ? \`Delete selected (\${selected.size})\` : 'Delete selected';
}

async function deleteOne(id) {
  const group = groups.find((g) => g.id === id);
  if (!confirm(\`Delete "\${group ? group.name : id}" and everything in it (members, expenses, votes)? This can't be undone.\`)) return;
  await fetch('/api/v1/admin/groups/' + id, { method: 'DELETE' });
  await loadGroups();
}

async function bulkDelete() {
  if (!selected.size) return;
  if (!confirm(\`Delete \${selected.size} group(s) and everything in them? This can't be undone.\`)) return;
  await fetch('/api/v1/admin/groups/bulk-delete', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ groupIds: Array.from(selected) }),
  });
  await loadGroups();
}

async function openGroup(id) {
  document.getElementById('overlay').classList.add('open');
  document.getElementById('panelContent').innerHTML = '<div class="loading">Loading…</div>';
  const res = await fetch('/api/v1/admin/groups/' + id);
  const body = await res.json();
  const { group, members, expenses } = body.data;
  document.getElementById('panelContent').innerHTML = \`
    <h2>\${escapeHtml(group.name)}</h2>
    <div class="muted">Code <span class="code">\${group.code}</span> · \${group.status} · Budget: \${group.budgetMode} / \${group.budgetStatus}\${group.individualBudget ? ' · ' + fmtMoney(group.individualBudget) + ' per person' : ''}</div>

    <div class="section-title">Members (\${members.length})</div>
    \${members.map((m) => \`
      <div class="member-row">
        <span>\${escapeHtml(m.name)} \${m.isLeader ? '👑' : ''}</span>
        <span class="muted">\${m.joined ? 'joined ' + fmtDate(m.joinedAt) : 'not joined yet'}</span>
      </div>
    \`).join('') || '<div class="muted">No members.</div>'}

    <div class="section-title">Expenses (\${expenses.length})</div>
    \${expenses.map((e) => \`
      <div class="expense-row">
        <span>\${escapeHtml(e.title)} <span class="muted">· \${e.category}</span></span>
        <span>\${fmtMoney(e.amount)} <span class="muted">(\${e.status})</span></span>
      </div>
    \`).join('') || '<div class="muted">No expenses.</div>'}
  \`;
}

function closePanel() {
  document.getElementById('overlay').classList.remove('open');
}
document.getElementById('overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') closePanel(); });

loadGroups();
</script>
</body>
</html>
`;
