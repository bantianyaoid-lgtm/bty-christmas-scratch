/* BanTianYao Christmas Scratch & Win 2026 frontend */
'use strict';

const appRoot = document.getElementById('app');
const toastRoot = document.getElementById('toast-region');
const state = { token: sessionStorage.getItem('bty_staff_token') || '', user: null, dashboard: null, activeTab: 'overview', generatedCard: null, redeemCard: null };

async function api(action, data = {}) {
  let response;
  try {
    response = await fetch('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action, ...data })
    });
  } catch (e) {
    throw new Error('Tidak dapat menghubungi server. Periksa koneksi internet.');
  }
  let result;
  try { result = await response.json(); }
  catch (e) { throw new Error('Respons backend tidak valid. Periksa URL deployment Apps Script.'); }
  if (!response.ok || !result.ok) throw new Error(result.error || 'Permintaan gagal.');
  return result;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function rupiah(value) { return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0)); }
function showToast(message, type = '') {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = message;
  if (type === 'error') el.style.background = '#8d302f';
  if (type === 'success') el.style.background = '#216446';
  toastRoot.appendChild(el); setTimeout(() => el.remove(), 3600);
}
function setLoading(message = 'Memuat...') { appRoot.innerHTML = `<section class="loading-panel panel"><div class="spinner"></div><p>${escapeHtml(message)}</p></section>`; }
function statusBadge(status) { return `<span class="status ${escapeHtml(status)}">${escapeHtml(status)}</span>`; }
function dateRangeShort() { return '20–31 Desember 2026'; }

async function init() {
  document.getElementById('staff-entry').addEventListener('click', () => openAdmin());
  const params = new URLSearchParams(location.search);
  const cardToken = params.get('card');
  if (cardToken) return renderCustomer(cardToken);
  if (params.get('admin') === '1') return openAdmin(true);
  return renderHome();
}

async function renderHome() {
  setLoading('Menyiapkan campaign...');
  let config = null;
  try { config = await api('publicConfig'); } catch (e) { /* Show landing page even while backend is being configured. */ }
  const campaignText = config && config.campaignName ? config.campaignName : 'BTY Christmas Scratch & Win 2026';
  const min = config ? rupiah(config.minimumTransaction) : 'Rp500.000';
  const start = config && config.startDate ? '20 Desember 2026' : '20 Desember 2026';
  appRoot.innerHTML = `
    <section class="hero">
      <div class="hero-kicker">A SEASON OF SURPRISES</div>
      <h1>Christmas<br><em>Scratch & Win.</em></h1>
      <p>${escapeHtml(campaignText)} hadir untuk merayakan Natal bersama Anda. Nikmati kejutan hadiah setiap kali transaksi memenuhi syarat promo.</p>
      <div class="hero-cta"><button class="btn btn-gold" id="home-staff">Staff Dashboard <span>↗</span></button><span class="hero-note">Scan QR dari kasir untuk membuka kartu digital Anda.</span></div>
      <div class="hero-decoration"><div class="gift-box"><span class="gift-bow"></span></div></div>
    </section>
    <section class="info-row">
      <article class="info-card panel"><span class="eyebrow">HOW TO JOIN</span><strong>Spend ${escapeHtml(min)}</strong><span>Lakukan transaksi minimum sesuai ketentuan promo di outlet yang berpartisipasi.</span></article>
      <article class="info-card panel"><span class="eyebrow">YOUR SURPRISE</span><strong>1 Scratch Card</strong><span>Setiap transaksi eligible mendapatkan satu kartu digital. Semua kartu berhadiah.</span></article>
      <article class="info-card panel"><span class="eyebrow">CAMPAIGN PERIOD</span><strong>${escapeHtml(start)} – 31 Des</strong><span>Berlaku selama periode campaign dan persediaan hadiah masih tersedia.</span></article>
    </section>`;
  document.getElementById('home-staff').addEventListener('click', () => openAdmin());
}

async function renderCustomer(token) {
  setLoading('Memuat kartu Natal Anda...');
  let card;
  try { card = await api('getCard', { token }); }
  catch (e) {
    appRoot.innerHTML = `<section class="panel login-card"><div class="eyebrow">BTY CHRISTMAS 2026</div><h1>Kartu tidak ditemukan</h1><p class="muted">${escapeHtml(e.message)}</p><a class="btn" href="/">Kembali</a></section>`;
    return;
  }
  appRoot.innerHTML = `
    <div class="customer-wrap">
      <section class="customer-hero">
        <div class="customer-brand">BANTIANYAO GRILLED FISH</div>
        <h1>Christmas<br><span>Scratch & Win</span></h1>
        <p>A little Christmas surprise awaits you.<br>Gosok kartu dan temukan hadiah spesial Anda.</p>
      </section>
      <section class="scratch-card">
        <div class="scratch-head"><div><div class="eyebrow">YOUR LUCKY CARD</div><strong>${escapeHtml(card.cardId)}</strong></div><span class="mini-pill">NO ZONK · ALL CARDS WIN</span></div>
        <div class="scratch-area" id="scratch-area">
          <div class="prize-under" id="prize-under"><div class="prize-icon">🎁</div><strong>Christmas Surprise</strong><p>Gosok lapisan di atas untuk membuka hadiah Anda</p></div>
          <canvas class="scratch-canvas" id="scratch-canvas" aria-label="Gosok bagian ini untuk membuka hadiah"></canvas>
          <div class="scratch-prompt" id="scratch-prompt">✦ GOSOK DI SINI ✦</div>
        </div>
        <div class="scratch-foot"><small>Gunakan jari atau mouse untuk menggosok permukaan kartu.</small><span class="mini-pill" id="scratch-progress">READY TO SCRATCH</span></div>
        <div id="prize-result" class="hidden"></div>
        <p class="muted" style="text-align:center;margin:17px 0 0">Tunjukkan kode hadiah kepada kasir BanTianYao untuk klaim.</p>
      </section>
    </div>`;

  if (card.status === 'REVEALED' || card.status === 'REDEEMED') {
    displayPrize(card.prize, card.cardId, card.status);
  } else {
    setupScratch(token, card.cardId);
  }
}

function prizeIcon(prize) {
  const id = prize && prize.id;
  if (id === 'MUG') return '☕';
  if (id === 'DISCOUNT_50K') return '🎟️';
  if (id === 'YOGURT') return '🍨';
  if (id === 'BEVERAGE') return '🥤';
  return '🎁';
}

function displayPrize(prize, cardId, status) {
  const canvas = document.getElementById('scratch-canvas');
  const prompt = document.getElementById('scratch-prompt');
  const progress = document.getElementById('scratch-progress');
  if (canvas) canvas.classList.add('hidden');
  if (prompt) prompt.classList.add('hidden');
  if (progress) progress.textContent = status === 'REDEEMED' ? 'ALREADY REDEEMED' : 'CARD REVEALED';
  const target = document.getElementById('prize-result');
  if (!target || !prize) return;
  const desc = prize.description || 'Tunjukkan kode ini kepada kasir untuk klaim hadiah.';
  target.classList.remove('hidden');
  target.innerHTML = `
    <div class="prize-result">
      <div class="eyebrow">CONGRATULATIONS · YOU WON</div>
      <div class="prize-icon">${prizeIcon(prize)}</div>
      <h2>${escapeHtml(prize.name)}</h2>
      <p class="muted">${escapeHtml(desc)}</p>
      <div class="code-box"><small>YOUR REDEMPTION CODE</small><strong>${escapeHtml(cardId)}</strong></div>
      <div class="status-line">${status === 'REDEEMED' ? '✓ HADIAH SUDAH DIKLAIM' : '✓ HADIAH TERSIMPAN · TUNJUKKAN KE KASIR'}</div>
    </div>`;
}

function setupScratch(token, cardId) {
  const canvas = document.getElementById('scratch-canvas');
  const area = document.getElementById('scratch-area');
  if (!canvas || !area) return;
  const rect = area.getBoundingClientRect();
  const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(dpr, dpr);
  const w = rect.width, h = rect.height;
  const gradient = ctx.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, '#b9b8b4'); gradient.addColorStop(.26, '#f4f1e9'); gradient.addColorStop(.52, '#a9a9a5'); gradient.addColorStop(.78, '#e7e2d7'); gradient.addColorStop(1, '#aaa9a5');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.rotate(-.16); ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(76,65,58,.42)'; ctx.font = '800 12px DM Sans';
  for (let y = -h; y <= h; y += 38) {
    for (let x = -w; x <= w; x += 190) ctx.fillText('✦  BTY CHRISTMAS  ✦', x, y);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1;
  for (let y = 5; y < h; y += 8) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

  let drawing = false, last = null, revealed = false, checking = false;
  function point(event) { const r = canvas.getBoundingClientRect(); return { x: event.clientX - r.left, y: event.clientY - r.top }; }
  function down(event) {
    if (revealed || checking) return;
    drawing = true; last = point(event); canvas.setPointerCapture(event.pointerId);
    ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(last.x, last.y, 25, 0, Math.PI * 2); ctx.fill();
  }
  function move(event) {
    if (!drawing || revealed || checking) return;
    const p = point(event); ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 50; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p;
  }
  async function up() {
    if (!drawing || revealed || checking) return;
    drawing = false; last = null;
    const amount = scratchedRatio(ctx, canvas);
    document.getElementById('scratch-progress').textContent = Math.min(99, Math.round(amount * 100)) + '% SCRATCHED';
    if (amount >= .43) {
      checking = true;
      document.getElementById('scratch-progress').textContent = 'OPENING...';
      try {
        const result = await api('revealCard', { token });
        revealed = true;
        displayPrize(result.prize, cardId, result.status);
        canvas.style.transition = 'opacity .45s ease'; canvas.style.opacity = '0';
        setTimeout(() => canvas.classList.add('hidden'), 470);
      } catch (e) { checking = false; showToast(e.message, 'error'); }
    }
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
}

function scratchedRatio(ctx, canvas) {
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const stride = 32; let transparent = 0, total = 0;
  for (let i = 3; i < data.length; i += stride) { total++; if (data[i] < 80) transparent++; }
  return total ? transparent / total : 0;
}

async function openAdmin(forceLogin = false) {
  const url = new URL(location.href); url.search = '?admin=1'; history.replaceState({}, '', url);
  if (!forceLogin && state.token) {
    try {
      const result = await api('dashboard', { token: state.token });
      state.dashboard = result; state.user = result.user;
      if (state.user.mustChangePassword) return renderChangePassword(true);
      return renderAdminShell();
    } catch (e) {
      state.token = ''; state.user = null; sessionStorage.removeItem('bty_staff_token');
    }
  }
  renderLogin();
}

function renderLogin() {
  appRoot.innerHTML = `
    <section class="login-card panel">
      <div class="eyebrow">INTERNAL ACCESS · BTY CHRISTMAS 2026</div>
      <h1>Staff Dashboard</h1>
      <p class="muted">Login menggunakan akun staff BanTianYao yang sudah didaftarkan oleh Super Admin.</p>
      <form class="form" id="login-form">
        <div class="field"><label for="login-username">USERNAME</label><input id="login-username" autocomplete="username" required placeholder="Masukkan username"></div>
        <div class="field"><label for="login-password">PASSWORD</label><input id="login-password" type="password" autocomplete="current-password" required placeholder="Masukkan password"></div>
        <button class="btn" type="submit">Login ke Dashboard <span>→</span></button>
        <button class="btn btn-outline" id="back-home" type="button">Kembali ke halaman utama</button>
        <div id="login-message"></div>
      </form>
    </section>`;
  document.getElementById('back-home').addEventListener('click', () => { history.replaceState({}, '', '/'); renderHome(); });
  document.getElementById('login-form').addEventListener('submit', async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const result = await api('login', { username: document.getElementById('login-username').value, password: document.getElementById('login-password').value });
      state.token = result.token; state.user = result.user; sessionStorage.setItem('bty_staff_token', result.token);
      if (state.user.mustChangePassword) return renderChangePassword(true);
      await refreshDashboard(); renderAdminShell();
    } catch (err) { document.getElementById('login-message').innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`; }
    finally { button.disabled = false; }
  });
}

async function refreshDashboard() {
  const result = await api('dashboard', { token: state.token }); state.dashboard = result; state.user = result.user;
}

function renderChangePassword(firstLogin = false) {
  appRoot.innerHTML = `
    <section class="login-card panel">
      <div class="eyebrow">ACCOUNT SECURITY</div><h1>${firstLogin ? 'Ganti Password Awal' : 'Change Password'}</h1>
      <p class="muted">${firstLogin ? 'Untuk keamanan, password sementara harus diganti sebelum dashboard dapat digunakan.' : 'Gunakan password baru minimal 10 karakter.'}</p>
      <form class="form" id="password-form">
        <div class="field"><label>PASSWORD LAMA</label><input id="old-password" type="password" required autocomplete="current-password"></div>
        <div class="field"><label>PASSWORD BARU</label><input id="new-password" type="password" minlength="10" required autocomplete="new-password"></div>
        <div class="field"><label>ULANGI PASSWORD BARU</label><input id="confirm-password" type="password" minlength="10" required autocomplete="new-password"></div>
        <button class="btn" type="submit">Simpan Password</button><div id="password-message"></div>
      </form>
    </section>`;
  document.getElementById('password-form').addEventListener('submit', async e => {
    e.preventDefault(); const oldPassword = document.getElementById('old-password').value; const newPassword = document.getElementById('new-password').value; const confirm = document.getElementById('confirm-password').value;
    if (newPassword !== confirm) return document.getElementById('password-message').innerHTML = '<div class="alert error">Konfirmasi password tidak sama.</div>';
    const button = e.currentTarget.querySelector('button'); button.disabled = true;
    try { await api('changePassword', { token: state.token, oldPassword, newPassword }); await refreshDashboard(); renderAdminShell(); showToast('Password berhasil diganti.', 'success'); }
    catch (err) { document.getElementById('password-message').innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`; }
    finally { button.disabled = false; }
  });
}

function renderAdminShell() {
  const d = state.dashboard; const user = state.user;
  const roleName = user.role === 'SUPER_ADMIN' ? 'Super Admin' : user.role === 'OUTLET_MANAGER' ? 'Outlet Manager' : 'Cashier';
  const nav = [ ['overview','Overview','▦'], ['issue','Generate Card','＋'], ['redeem','Redeem Prize','✓'], ['inventory','Prize Inventory','◫'] ];
  if (user.role === 'SUPER_ADMIN') nav.push(['staff','Staff Accounts','♙']);
  appRoot.innerHTML = `
    <div class="dashboard">
      <aside class="sidebar panel">
        <div class="side-user"><div class="avatar">${escapeHtml((user.displayName || user.username).slice(0,1).toUpperCase())}</div><div><strong>${escapeHtml(user.displayName)}</strong><small>${escapeHtml(roleName)} · ${escapeHtml(user.outletId || 'All Outlets')}</small></div></div>
        <nav class="nav-list">${nav.map(([id,label,icon]) => `<button class="nav-btn ${state.activeTab === id ? 'active' : ''}" data-tab="${id}">${icon} &nbsp;${label}</button>`).join('')}</nav>
        <div class="side-bottom"><button class="nav-btn" id="change-password">⚙ &nbsp;Change Password</button><button class="nav-btn" id="logout">↪ &nbsp;Logout</button></div>
      </aside>
      <section class="dashboard-main" id="dashboard-content"></section>
    </div>`;
  document.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => { state.activeTab = btn.dataset.tab; renderAdminShell(); }));
  document.getElementById('change-password').addEventListener('click', () => renderChangePassword(false));
  document.getElementById('logout').addEventListener('click', async () => { try { await api('logout', { token: state.token }); } catch (e) {} state.token=''; state.user=null; state.dashboard=null; sessionStorage.removeItem('bty_staff_token'); history.replaceState({}, '', '/?admin=1'); renderLogin(); });
  renderAdminTab();
}

function renderAdminTab() {
  const target = document.getElementById('dashboard-content');
  if (state.activeTab === 'issue') return renderIssueTab(target);
  if (state.activeTab === 'redeem') return renderRedeemTab(target);
  if (state.activeTab === 'inventory') return renderInventoryTab(target);
  if (state.activeTab === 'staff') return renderStaffTab(target);
  return renderOverviewTab(target);
}

function dashHeader(title, subtitle, action = '') {
  return `<div class="dash-head"><div><div class="admin-tag">BTY CHRISTMAS CAMPAIGN</div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
}

function renderOverviewTab(target) {
  const d = state.dashboard, s = d.stats;
  target.innerHTML = `${dashHeader('Campaign Overview', `${escapeHtml(d.settings.campaignName)} · ${escapeHtml(dateRangeShort())}`, `<button class="btn btn-small btn-outline" id="refresh-dash">↻ Refresh</button>`)}
    <div class="stats-grid">
      <div class="stat-card panel"><small>TOTAL CARDS ISSUED</small><strong>${s.totalCards}</strong></div>
      <div class="stat-card panel"><small>REDEEMED</small><strong>${s.redeemed}</strong></div>
      <div class="stat-card panel"><small>PENDING CLAIM</small><strong>${s.pending}</strong></div>
      <div class="stat-card panel"><small>AVAILABLE PRIZES</small><strong>${s.availablePrizes}</strong></div>
    </div>
    <div class="content-card panel"><h2>Campaign Status</h2><p class="muted">Minimum transaksi ${rupiah(d.settings.minimumTransaction)} · Status ${escapeHtml(d.settings.status)}</p><div class="alert">Pastikan stok hadiah di setiap outlet sudah dimasukkan sebelum membuat kartu. Hadiah akan dialokasikan saat kasir menekan Generate Card.</div></div>
    <div class="content-card panel"><h2>Recent Scratch Cards</h2><p class="muted">Aktivitas penerbitan kartu terbaru dari outlet yang dapat Anda akses.</p>${renderCardsTable(d.recentCards.slice(0,12))}</div>`;
  document.getElementById('refresh-dash').addEventListener('click', async () => { try { await refreshDashboard(); renderAdminShell(); showToast('Dashboard diperbarui.','success'); } catch(e) { showToast(e.message,'error'); } });
}

function renderCardsTable(cards) {
  if (!cards.length) return '<div class="empty-state">Belum ada kartu yang diterbitkan.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>Card ID</th><th>Outlet</th><th>Receipt</th><th>Prize</th><th>Status</th><th>Created</th></tr></thead><tbody>${cards.map(c => `<tr><td><strong>${escapeHtml(c.cardId)}</strong></td><td>${escapeHtml(c.outletName)}</td><td>${escapeHtml(c.receiptNumber)}</td><td>${escapeHtml(c.prizeName)}</td><td>${statusBadge(c.status)}</td><td>${escapeHtml(c.createdAt)}</td></tr>`).join('')}</tbody></table></div>`;
}

function outletOptions(selected = '') {
  return state.dashboard.outlets.map(o => `<option value="${escapeHtml(o.id)}" ${selected === o.id ? 'selected' : ''}>${escapeHtml(o.name)}</option>`).join('');
}
function renderIssueTab(target) {
  const d = state.dashboard, user = state.user;
  const outletField = user.role === 'SUPER_ADMIN' ? `<div class="field"><label>OUTLET</label><select id="issue-outlet" required>${outletOptions(d.outlets[0]?.id || '')}</select></div>` : `<div class="field"><label>OUTLET</label><input value="${escapeHtml(d.outlets[0]?.name || user.outletId)}" disabled></div>`;
  target.innerHTML = `${dashHeader('Generate Scratch Card', 'Buat satu kartu untuk setiap transaksi yang memenuhi syarat.')}
    <div class="content-card panel"><h2>Transaction Details</h2><p class="muted">Masukkan data dari struk POS sebelum pembayaran akhir diselesaikan.</p>
      <form class="form" id="issue-form">
        ${outletField}
        <div class="form-grid"><div class="field"><label>RECEIPT NUMBER</label><input id="issue-receipt" required maxlength="80" placeholder="Contoh: PIK-001258"></div><div class="field"><label>ELIGIBLE TRANSACTION AMOUNT (RP)</label><input id="issue-amount" type="number" min="500000" step="1000" required placeholder="500000"></div></div>
        <div class="alert">Minimum transaksi ${rupiah(d.settings.minimumTransaction)}. Satu nomor struk hanya dapat digunakan satu kali. Nominal yang dimasukkan adalah subtotal eligible sebelum potongan Scratch & Win.</div>
        <button class="btn" type="submit">Generate Digital Scratch Card →</button><div id="issue-message"></div>
      </form>
    </div><div class="content-card panel ${state.generatedCard ? '' : 'hidden'}" id="generated-panel"></div>`;
  document.getElementById('issue-form').addEventListener('submit', async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector('button[type="submit"]'); button.disabled = true;
    const payload = { token: state.token, receiptNumber: document.getElementById('issue-receipt').value, amount: document.getElementById('issue-amount').value };
    if (user.role === 'SUPER_ADMIN') payload.outletId = document.getElementById('issue-outlet').value;
    try {
      const result = await api('issueCard', payload); state.generatedCard = result;
      renderGeneratedCard(); await refreshDashboard(); showToast('Scratch card berhasil dibuat.','success');
    } catch (err) { document.getElementById('issue-message').innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`; }
    finally { button.disabled = false; }
  });
  if (state.generatedCard) renderGeneratedCard();
}

function renderGeneratedCard() {
  const panel = document.getElementById('generated-panel'); if (!panel || !state.generatedCard) return;
  const c = state.generatedCard; const url = `${location.origin}/?card=${encodeURIComponent(c.token)}`;
  panel.classList.remove('hidden');
  panel.innerHTML = `<h2>Scratch Card Created</h2><p class="muted">Berikan QR Code berikut kepada customer untuk membuka kartu digital.</p>
    <div class="qr-row"><div class="qr-panel" id="qr-code"></div><div><div class="eyebrow">CARD ID</div><strong style="font:700 18px 'Playfair Display';color:var(--wine)">${escapeHtml(c.cardId)}</strong><p class="muted">${escapeHtml(c.outletName)} · Receipt ${escapeHtml(c.receiptNumber)}</p><p class="link-copy" id="card-link">${escapeHtml(url)}</p><button class="btn btn-small btn-outline" id="copy-card-link">Copy Link</button> <button class="btn btn-small" id="print-qr">Print QR</button></div></div>
    <div class="alert" style="margin-top:15px">Hadiah sudah ditentukan dan diamankan oleh sistem. Customer akan melihat hadiahnya setelah menggosok kartu.</div>`;
  const qrBox = document.getElementById('qr-code');
  if (window.QRCode) new QRCode(qrBox, { text: url, width: 128, height: 128, colorDark: '#3b1720', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
  else qrBox.innerHTML = '<small>QR library tidak tersedia. Gunakan link kartu.</small>';
  document.getElementById('copy-card-link').addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); showToast('Link kartu disalin.','success'); } catch(e) { showToast('Copy tidak tersedia. Salin link secara manual.','error'); } });
  document.getElementById('print-qr').addEventListener('click', () => window.print());
}

function renderRedeemTab(target) {
  target.innerHTML = `${dashHeader('Redeem Prize', 'Periksa kode kartu sebelum memberikan hadiah atau menerapkan potongan.')}
    <div class="content-card panel"><h2>Find Scratch Card</h2><p class="muted">Masukkan Card ID yang tampil di layar customer, contoh BTY-XMAS-XXXXXXXXXXXX.</p>
      <form class="form" id="lookup-form"><div class="field"><label>CARD ID / QR TOKEN</label><input id="lookup-code" required placeholder="BTY-XMAS-XXXXXXXXXXXX atau scan QR"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Check Card</button><button class="btn btn-outline" id="open-qr-scan" type="button">Scan QR via Camera</button></div><div id="lookup-message"></div><div id="qr-reader" class="hidden" style="width:min(100%,360px);margin-top:12px"></div></form>
      <div id="redeem-preview"></div>
    </div>`;
  document.getElementById('lookup-form').addEventListener('submit', async e => {
    e.preventDefault(); await lookupRedeemCard();
  });
  document.getElementById('open-qr-scan').addEventListener('click', startQrScanner);
}

async function lookupRedeemCard() {
  const button = document.querySelector('#lookup-form button[type="submit"]'); if (button) button.disabled = true;
  try { const result = await api('lookupCard', { token: state.token, cardId: document.getElementById('lookup-code').value.trim() }); state.redeemCard = result.card; renderRedeemPreview(); document.getElementById('lookup-message').innerHTML = ''; }
  catch(err) { document.getElementById('lookup-message').innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`; document.getElementById('redeem-preview').innerHTML = ''; }
  finally { if (button) button.disabled = false; }
}

async function startQrScanner() {
  const box = document.getElementById('qr-reader');
  if (!window.Html5Qrcode) return showToast('QR scanner belum tersedia. Masukkan Card ID secara manual.', 'error');
  box.classList.remove('hidden');
  const scanner = new Html5Qrcode('qr-reader');
  try {
    await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } }, async decodedText => {
      try { await scanner.stop(); } catch (e) {}
      box.classList.add('hidden');
      let code = decodedText.trim();
      try { const url = new URL(code); code = url.searchParams.get('card') || code; } catch (e) {}
      document.getElementById('lookup-code').value = code;
      showToast('QR terbaca. Memeriksa kartu...');
      await lookupRedeemCard();
    }, () => {});
  } catch (e) { box.classList.add('hidden'); showToast('Kamera tidak dapat dibuka. Periksa izin kamera browser.', 'error'); }
}

function renderRedeemPreview() {
  const c = state.redeemCard, box = document.getElementById('redeem-preview'); if (!c || !box) return;
  const isDiscount = c.prize.type === 'DISCOUNT';
  if (c.status !== 'REVEALED') {
    box.innerHTML = `<div class="result-box"><strong>${escapeHtml(c.prize.name)}</strong><p class="muted">${escapeHtml(c.cardId)} · ${escapeHtml(c.status)}</p><div class="alert ${c.status === 'REDEEMED' ? 'success' : 'error'}">${c.status === 'REDEEMED' ? 'Hadiah ini sudah pernah di-redeem.' : 'Kartu belum siap untuk redemption atau sudah dibatalkan.'}</div></div>`; return;
  }
  box.innerHTML = `<div class="result-box"><div class="eyebrow">CARD VERIFIED</div><strong>${escapeHtml(c.prize.name)}</strong><p class="muted">${escapeHtml(c.cardId)} · ${escapeHtml(c.outletName)} · Struk ${escapeHtml(c.receiptNumber)} · ${rupiah(c.amount)}</p>
    <div class="alert ${isDiscount ? '' : 'success'}">${isDiscount ? 'PENTING: Terapkan potongan Rp50.000 pada transaksi yang sama sebelum menekan Confirm Redemption.' : 'Pastikan hadiah fisik sudah diberikan kepada customer sebelum menekan Confirm Redemption.'}</div>
    <form class="form" id="confirm-redeem-form" style="margin-top:14px">
      ${isDiscount ? '<label class="checkbox-line"><input type="checkbox" id="discount-applied" required><span>Saya sudah menerapkan potongan Rp50.000 pada transaksi yang sama.</span></label>' : ''}
      <div class="field"><label>NOTES (OPTIONAL)</label><input id="redeem-notes" maxlength="250" placeholder="Catatan kasir"></div>
      <button class="btn" type="submit">Confirm Redemption</button><div id="redeem-result"></div>
    </form></div>`;
  document.getElementById('confirm-redeem-form').addEventListener('submit', async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector('button'); button.disabled = true;
    try { const discountApplied = isDiscount ? document.getElementById('discount-applied').checked : false;
      const result = await api('redeemCard', { token: state.token, cardId: c.cardId, notes: document.getElementById('redeem-notes').value, discountApplied }); document.getElementById('redeem-result').innerHTML = `<div class="alert success">${escapeHtml(result.message)} · ${escapeHtml(result.prizeName)}</div>`; showToast('Redemption berhasil.','success'); await refreshDashboard(); }
    catch(err) { document.getElementById('redeem-result').innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`; }
    finally { button.disabled = false; }
  });
}

function renderInventoryTab(target) {
  const d = state.dashboard, user = state.user;
  const rows = d.inventory;
  const outletField = user.role === 'SUPER_ADMIN' ? `<div class="field"><label>OUTLET</label><select id="stock-outlet">${outletOptions(d.outlets[0]?.id || '')}</select></div>` : `<div class="field"><label>OUTLET</label><input value="${escapeHtml(d.outlets[0]?.name || user.outletId)}" disabled></div>`;
  const prizeOptions = d.prizes.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
  const canAdd = user.role === 'SUPER_ADMIN' || user.role === 'OUTLET_MANAGER';
  target.innerHTML = `${dashHeader('Prize Inventory', 'Kelola kuota hadiah sebelum dan selama campaign.')}
    ${canAdd ? `<div class="content-card panel"><h2>Add Prize Stock</h2><p class="muted">Jumlah yang ditambahkan akan tersedia untuk penerbitan kartu baru.</p><form class="form" id="stock-form">${outletField}<div class="form-grid"><div class="field"><label>PRIZE</label><select id="stock-prize">${prizeOptions}</select></div><div class="field"><label>ADD QUANTITY</label><input id="stock-quantity" type="number" min="1" max="100000" step="1" required placeholder="Contoh: 25"></div></div><button class="btn" type="submit">Add Stock</button><div id="stock-message"></div></form></div>` : ''}
    <div class="content-card panel"><h2>Inventory Summary</h2><p class="muted">Available = masih dapat dialokasikan · Allocated = sudah diberikan ke kartu · Redeemed = sudah diklaim.</p><div class="table-wrap"><table><thead><tr><th>Outlet</th><th>Prize</th><th>Available</th><th>Allocated</th><th>Redeemed</th><th>Voided</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHtml(r.outletName)}</td><td>${escapeHtml(r.prizeName)}</td><td><strong>${r.available}</strong></td><td>${r.allocated}</td><td>${r.redeemed}</td><td>${r.voided}</td></tr>`).join('')}</tbody></table></div></div>`;
  if (canAdd) document.getElementById('stock-form').addEventListener('submit', async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector('button'); button.disabled = true;
    const payload = { token: state.token, prizeId: document.getElementById('stock-prize').value, quantity: document.getElementById('stock-quantity').value };
    if (user.role === 'SUPER_ADMIN') payload.outletId = document.getElementById('stock-outlet').value;
    try { await api('addInventory', payload); await refreshDashboard(); renderAdminShell(); showToast('Stok hadiah ditambahkan.','success'); }
    catch(err) { document.getElementById('stock-message').innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`; }
    finally { button.disabled = false; }
  });
}

async function renderStaffTab(target) {
  target.innerHTML = `${dashHeader('Staff Accounts', 'Buat akun outlet manager dan cashier.')}
    <div class="content-card panel"><h2>Create Staff Account</h2><form class="form" id="staff-form">
      <div class="form-grid"><div class="field"><label>USERNAME</label><input id="staff-username" minlength="3" maxlength="40" pattern="[a-z0-9._-]+" required placeholder="cashier.pik"></div><div class="field"><label>DISPLAY NAME</label><input id="staff-name" required placeholder="Nama staff"></div></div>
      <div class="form-grid"><div class="field"><label>ROLE</label><select id="staff-role"><option value="CASHIER">Cashier</option><option value="OUTLET_MANAGER">Outlet Manager</option></select></div><div class="field"><label>OUTLET</label><select id="staff-outlet">${outletOptions(state.dashboard.outlets[0]?.id || '')}</select></div></div>
      <div class="field"><label>TEMPORARY PASSWORD</label><input id="staff-password" type="password" minlength="10" required placeholder="Minimal 10 karakter"></div>
      <button class="btn" type="submit">Create Staff</button><div id="staff-message"></div>
    </form></div><div class="content-card panel"><h2>Registered Staff</h2><div id="staff-table" class="muted">Memuat akun staff...</div></div>`;
  document.getElementById('staff-form').addEventListener('submit', async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector('button'); button.disabled = true;
    try { await api('createStaff', { token: state.token, username: document.getElementById('staff-username').value, displayName: document.getElementById('staff-name').value, role: document.getElementById('staff-role').value, outletId: document.getElementById('staff-outlet').value, password: document.getElementById('staff-password').value }); showToast('Akun staff berhasil dibuat.','success'); e.currentTarget.reset(); await loadStaff(); }
    catch(err) { document.getElementById('staff-message').innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`; }
    finally { button.disabled = false; }
  });
  await loadStaff();
}

async function loadStaff() {
  const box = document.getElementById('staff-table'); if (!box) return;
  try {
    const result = await api('listStaff', { token: state.token });
    box.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Outlet</th><th>Status</th></tr></thead><tbody>${result.staff.map(s => `<tr><td>${escapeHtml(s.username)}</td><td>${escapeHtml(s.displayName)}</td><td>${escapeHtml(s.role)}</td><td>${escapeHtml(s.outletId || 'All')}</td><td>${s.active ? 'Active' : 'Inactive'}</td></tr>`).join('')}</tbody></table></div>`;
  } catch(e) { box.textContent = e.message; }
}

init();
