/**
 * BanTianYao Christmas Digital Scratch & Win 2026
 * Backend: Google Apps Script + Google Sheets
 * Timezone: Asia/Jakarta
 *
 * IMPORTANT
 * 1. Bind this script to a new Google Spreadsheet.
 * 2. Run setupProject() once and authorize it.
 * 3. Copy the one-time admin password from the execution log.
 * 4. Deploy as Web App: Execute as Me, access Anyone.
 * 5. Put the deployed /exec URL in Cloudflare Pages env GAS_WEB_APP_URL.
 */

const APP = {
  TIMEZONE: 'Asia/Jakarta',
  SESSION_SECONDS: 21600,
  SHEETS: {
    SETTINGS: 'Settings',
    OUTLETS: 'Outlets',
    STAFF: 'Staff',
    PRIZES: 'Prizes',
    INVENTORY: 'Prize Inventory',
    TRANSACTIONS: 'Transactions',
    CARDS: 'Scratch Cards',
    REDEMPTIONS: 'Redemption Logs',
    AUDIT: 'Audit Logs'
  },
  HEADERS: {
    'Settings': ['key', 'value'],
    'Outlets': ['outlet_id', 'outlet_name', 'active'],
    'Staff': ['username', 'display_name', 'role', 'outlet_id', 'salt', 'password_hash', 'active', 'must_change_password', 'created_at'],
    'Prizes': ['prize_id', 'prize_name', 'prize_type', 'prize_value', 'description', 'active'],
    'Prize Inventory': ['inventory_id', 'outlet_id', 'prize_id', 'available_qty', 'allocated_qty', 'redeemed_qty', 'voided_qty', 'updated_at'],
    'Transactions': ['transaction_id', 'outlet_id', 'receipt_number', 'amount', 'cashier_username', 'card_id', 'created_at', 'status'],
    'Scratch Cards': ['card_id', 'token', 'outlet_id', 'receipt_number', 'amount', 'prize_id', 'status', 'created_by', 'created_at', 'revealed_at', 'redeemed_at', 'redeemed_by', 'void_reason'],
    'Redemption Logs': ['log_id', 'card_id', 'outlet_id', 'prize_id', 'redeemed_by', 'redeemed_at', 'notes'],
    'Audit Logs': ['log_id', 'timestamp', 'username', 'action', 'details']
  }
};

function doGet() {
  return json_({ ok: true, service: 'BTY Christmas Scratch & Win API', message: 'Send POST requests through the Cloudflare Pages API proxy.' });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const result = route_(payload || {});
    return json_(result);
  } catch (err) {
    return json_({ ok: false, error: safeError_(err) });
  }
}

function setupProject() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Buka Apps Script melalui Extensions > Apps Script dari Google Spreadsheet.');
  ss.setSpreadsheetTimeZone(APP.TIMEZONE);
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());

  Object.keys(APP.HEADERS).forEach(function(name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    const headers = APP.HEADERS[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#7b202c').setFontColor('#ffffff');
    } else {
      const current = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0];
      if (String(current[0]) !== headers[0]) throw new Error('Header sheet ' + name + ' tidak sesuai. Gunakan spreadsheet baru untuk setup pertama.');
    }
  });

  seedSettings_();
  seedOutlets_();
  seedPrizes_();
  seedInventory_();
  const admin = seedAdmin_();
  SpreadsheetApp.flush();

  Logger.log('SETUP BERHASIL. Username admin: admin');
  if (admin.created) Logger.log('PASSWORD ADMIN SEMENTARA (WAJIB DIGANTI SAAT LOGIN PERTAMA): ' + admin.password);
  Logger.log('Selanjutnya deploy sebagai Web App, Execute as Me, access Anyone.');
  return 'Setup selesai. Periksa Execution log untuk password admin sementara.';
}

function route_(p) {
  const action = String(p.action || '');
  switch (action) {
    case 'publicConfig': return publicConfig_();
    case 'login': return login_(p);
    case 'getCard': return getCard_(p);
    case 'revealCard': return revealCard_(p);
    case 'changePassword': return changePassword_(p);
    case 'logout': return logout_(p);
    case 'dashboard': return dashboard_(p);
    case 'issueCard': return issueCard_(p);
    case 'lookupCard': return lookupCard_(p);
    case 'redeemCard': return redeemCard_(p);
    case 'addInventory': return addInventory_(p);
    case 'createStaff': return createStaff_(p);
    case 'listStaff': return listStaff_(p);
    case 'voidCard': return voidCard_(p);
    default: throw new Error('Aksi tidak dikenali.');
  }
}

// -----------------------------------------------------------------------------
// Initial data
// -----------------------------------------------------------------------------

function seedSettings_() {
  const defaults = [
    ['campaign_name', 'BTY Christmas Scratch & Win 2026'],
    ['start_datetime', '2026-12-20T00:00:00+07:00'],
    ['end_datetime', '2026-12-31T23:59:59+07:00'],
    ['minimum_transaction', '500000'],
    ['campaign_status', 'ACTIVE'],
    ['timezone', APP.TIMEZONE]
  ];
  const sheet = sheet_(APP.SHEETS.SETTINGS);
  const existing = readObjects_(sheet).map(function(r) { return String(r.key); });
  defaults.forEach(function(row) {
    if (existing.indexOf(row[0]) === -1) sheet.appendRow(row);
  });
}

function seedOutlets_() {
  const sheet = sheet_(APP.SHEETS.OUTLETS);
  if (sheet.getLastRow() > 1) return;
  sheet.getRange(2, 1, 3, 3).setValues([
    ['PIK', 'BanTianYao PIK', true],
    ['EMPORIUM', 'BanTianYao Emporium Pluit Mall', true],
    ['LIVING_WORLD', 'BanTianYao Living World Alam Sutera', true]
  ]);
}

function seedPrizes_() {
  const sheet = sheet_(APP.SHEETS.PRIZES);
  if (sheet.getLastRow() > 1) return;
  sheet.getRange(2, 1, 4, 6).setValues([
    ['MUG', 'BTY Exclusive Mug', 'PHYSICAL', 0, 'Satu mug eksklusif BanTianYao.', true],
    ['DISCOUNT_50K', 'Discount Rp50.000', 'DISCOUNT', 50000, 'Potongan langsung pada transaksi yang sama.', true],
    ['YOGURT', 'Free Yogurt', 'PHYSICAL', 0, 'Gratis satu porsi yogurt.', true],
    ['BEVERAGE', 'Free Beverage', 'PHYSICAL', 0, 'Gratis satu minuman dari daftar promo yang ditentukan manajemen.', true]
  ]);
}

function seedInventory_() {
  const sheet = sheet_(APP.SHEETS.INVENTORY);
  if (sheet.getLastRow() > 1) return;
  const outlets = readObjects_(sheet_(APP.SHEETS.OUTLETS));
  const prizes = readObjects_(sheet_(APP.SHEETS.PRIZES));
  const rows = [];
  outlets.forEach(function(o) {
    prizes.forEach(function(pr) {
      rows.push([Utilities.getUuid(), o.outlet_id, pr.prize_id, 0, 0, 0, 0, new Date()]);
    });
  });
  if (rows.length) sheet.getRange(2, 1, rows.length, 8).setValues(rows);
}

function seedAdmin_() {
  const sheet = sheet_(APP.SHEETS.STAFF);
  const rows = readObjects_(sheet);
  if (rows.some(function(r) { return String(r.username).toLowerCase() === 'admin'; })) return { created: false };
  const password = Utilities.getUuid().replace(/-/g, '').slice(0, 12) + '!Aa9';
  const salt = Utilities.getUuid();
  sheet.appendRow(['admin', 'BTY Super Admin', 'SUPER_ADMIN', '', salt, hashPassword_(salt, password), true, true, new Date()]);
  return { created: true, password: password };
}

// -----------------------------------------------------------------------------
// Public customer API
// -----------------------------------------------------------------------------

function publicConfig_() {
  const s = settings_();
  const now = new Date();
  const starts = new Date(s.start_datetime);
  const ends = new Date(s.end_datetime);
  const active = String(s.campaign_status).toUpperCase() === 'ACTIVE' && now >= starts && now <= ends;
  return {
    ok: true,
    campaignName: s.campaign_name,
    startDate: s.start_datetime,
    endDate: s.end_datetime,
    minimumTransaction: Number(s.minimum_transaction || 500000),
    campaignOpen: active
  };
}

function getCard_(p) {
  const token = clean_(p.token, 120);
  if (!token) throw new Error('Kode kartu tidak ditemukan.');
  const card = findObject_(sheet_(APP.SHEETS.CARDS), 'token', token);
  if (!card || String(card.status) === 'VOIDED') throw new Error('Kartu tidak ditemukan atau sudah dibatalkan.');
  const result = {
    ok: true,
    cardId: card.card_id,
    status: card.status,
    outletName: outletName_(card.outlet_id),
    campaignName: settings_().campaign_name
  };
  if (card.status === 'REVEALED' || card.status === 'REDEEMED') {
    const prize = prizeById_(card.prize_id);
    result.prize = publicPrize_(prize);
  }
  return result;
}

function revealCard_(p) {
  const token = clean_(p.token, 120);
  if (!token) throw new Error('Kode kartu tidak valid.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = sheet_(APP.SHEETS.CARDS);
    const found = findRowObject_(sheet, 'token', token);
    if (!found || found.object.status === 'VOIDED') throw new Error('Kartu tidak ditemukan atau sudah dibatalkan.');
    const card = found.object;
    if (card.status === 'ISSUED') {
      const campaign = settings_();
      if (new Date() > new Date(campaign.end_datetime)) throw new Error('Periode promo sudah berakhir.');
      setCell_(sheet, found.row, 'status', 'REVEALED');
      setCell_(sheet, found.row, 'revealed_at', new Date());
      audit_('CUSTOMER', 'REVEAL_CARD', card.card_id);
    } else if (card.status !== 'REVEALED' && card.status !== 'REDEEMED') {
      throw new Error('Status kartu tidak memungkinkan untuk digosok.');
    }
    const prize = prizeById_(card.prize_id);
    return { ok: true, cardId: card.card_id, status: card.status === 'REDEEMED' ? 'REDEEMED' : 'REVEALED', prize: publicPrize_(prize) };
  } finally {
    lock.releaseLock();
  }
}

// -----------------------------------------------------------------------------
// Authentication and staff
// -----------------------------------------------------------------------------

function login_(p) {
  const username = clean_(p.username, 60).toLowerCase();
  const password = String(p.password || '');
  if (!username || !password) throw new Error('Username dan password wajib diisi.');
  const cache = CacheService.getScriptCache();
  const failKey = 'login_fail_' + username;
  const failures = Number(cache.get(failKey) || 0);
  if (failures >= 7) throw new Error('Terlalu banyak percobaan login. Coba lagi dalam 10 menit.');

  const staff = findObject_(sheet_(APP.SHEETS.STAFF), 'username', username);
  if (!staff || !truthy_(staff.active) || hashPassword_(String(staff.salt), password) !== String(staff.password_hash)) {
    cache.put(failKey, String(failures + 1), 600);
    throw new Error('Username atau password salah.');
  }
  cache.remove(failKey);
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const safeUser = safeStaff_(staff);
  cache.put('session_' + token, JSON.stringify(safeUser), APP.SESSION_SECONDS);
  audit_(username, 'LOGIN', 'Staff login');
  return { ok: true, token: token, user: safeUser };
}

function changePassword_(p) {
  const user = auth_(p);
  const oldPassword = String(p.oldPassword || '');
  const newPassword = String(p.newPassword || '');
  if (newPassword.length < 10) throw new Error('Password baru minimal 10 karakter.');
  const sheet = sheet_(APP.SHEETS.STAFF);
  const found = findRowObject_(sheet, 'username', user.username);
  if (!found || hashPassword_(String(found.object.salt), oldPassword) !== String(found.object.password_hash)) throw new Error('Password lama tidak sesuai.');
  const salt = Utilities.getUuid();
  setCell_(sheet, found.row, 'salt', salt);
  setCell_(sheet, found.row, 'password_hash', hashPassword_(salt, newPassword));
  setCell_(sheet, found.row, 'must_change_password', false);
  const updatedUser = safeStaff_(Object.assign({}, found.object, { salt: salt, password_hash: hashPassword_(salt, newPassword), must_change_password: false }));
  CacheService.getScriptCache().put('session_' + String(p.token), JSON.stringify(updatedUser), APP.SESSION_SECONDS);
  audit_(user.username, 'CHANGE_PASSWORD', 'Password updated');
  return { ok: true, message: 'Password berhasil diperbarui.' };
}

function logout_(p) {
  const token = String(p.token || '');
  if (token) CacheService.getScriptCache().remove('session_' + token);
  return { ok: true };
}

function createStaff_(p) {
  const actor = auth_(p);
  requireRole_(actor, ['SUPER_ADMIN']);
  const username = clean_(p.username, 40).toLowerCase();
  const displayName = clean_(p.displayName, 80);
  const password = String(p.password || '');
  const role = String(p.role || '').toUpperCase();
  const outletId = String(p.outletId || '');
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error('Username harus 3–40 karakter: huruf kecil, angka, titik, _ atau -.');
  if (!displayName) throw new Error('Nama staff wajib diisi.');
  if (password.length < 10) throw new Error('Password minimal 10 karakter.');
  if (['OUTLET_MANAGER', 'CASHIER'].indexOf(role) === -1) throw new Error('Role tidak valid.');
  if (!outletById_(outletId)) throw new Error('Outlet tidak ditemukan.');
  if (findObject_(sheet_(APP.SHEETS.STAFF), 'username', username)) throw new Error('Username sudah digunakan.');
  const salt = Utilities.getUuid();
  sheet_(APP.SHEETS.STAFF).appendRow([username, displayName, role, outletId, salt, hashPassword_(salt, password), true, false, new Date()]);
  audit_(actor.username, 'CREATE_STAFF', username + ' / ' + role + ' / ' + outletId);
  return { ok: true, message: 'Akun staff berhasil dibuat.' };
}

function listStaff_(p) {
  const actor = auth_(p);
  requireRole_(actor, ['SUPER_ADMIN']);
  const rows = readObjects_(sheet_(APP.SHEETS.STAFF)).map(function(r) {
    return { username: r.username, displayName: r.display_name, role: r.role, outletId: r.outlet_id, active: truthy_(r.active), createdAt: dateText_(r.created_at) };
  });
  return { ok: true, staff: rows };
}

// -----------------------------------------------------------------------------
// Cashier and admin operations
// -----------------------------------------------------------------------------

function dashboard_(p) {
  const user = auth_(p);
  const allOutlets = readObjects_(sheet_(APP.SHEETS.OUTLETS)).filter(function(o) { return truthy_(o.active); });
  const outlets = user.role === 'SUPER_ADMIN' ? allOutlets : allOutlets.filter(function(o) { return o.outlet_id === user.outletId; });
  const outletIds = outlets.map(function(o) { return String(o.outlet_id); });
  const cards = readObjects_(sheet_(APP.SHEETS.CARDS)).filter(function(c) { return outletIds.indexOf(String(c.outlet_id)) !== -1; });
  const transactions = readObjects_(sheet_(APP.SHEETS.TRANSACTIONS)).filter(function(t) { return outletIds.indexOf(String(t.outlet_id)) !== -1; });
  const inventory = readObjects_(sheet_(APP.SHEETS.INVENTORY)).filter(function(i) { return outletIds.indexOf(String(i.outlet_id)) !== -1; }).map(function(i) {
    const pr = prizeById_(i.prize_id);
    return {
      inventoryId: i.inventory_id,
      outletId: i.outlet_id,
      outletName: outletName_(i.outlet_id),
      prizeId: i.prize_id,
      prizeName: pr ? pr.prize_name : i.prize_id,
      available: Number(i.available_qty || 0),
      allocated: Number(i.allocated_qty || 0),
      redeemed: Number(i.redeemed_qty || 0),
      voided: Number(i.voided_qty || 0)
    };
  });
  const recentCards = cards.slice(-100).reverse().map(function(c) {
    const pr = prizeById_(c.prize_id);
    return { cardId: c.card_id, outletName: outletName_(c.outlet_id), receiptNumber: c.receipt_number, amount: Number(c.amount), prizeName: pr ? pr.prize_name : c.prize_id, status: c.status, createdAt: dateText_(c.created_at) };
  });
  const totalCards = cards.filter(function(c) { return c.status !== 'VOIDED'; }).length;
  const redeemed = cards.filter(function(c) { return c.status === 'REDEEMED'; }).length;
  const availablePrizes = inventory.reduce(function(sum, i) { return sum + i.available; }, 0);
  const s = settings_();
  return {
    ok: true,
    user: user,
    settings: { campaignName: s.campaign_name, minimumTransaction: Number(s.minimum_transaction), status: s.campaign_status, startDate: s.start_datetime, endDate: s.end_datetime },
    outlets: outlets.map(function(o) { return { id: o.outlet_id, name: o.outlet_name }; }),
    prizes: readObjects_(sheet_(APP.SHEETS.PRIZES)).filter(function(pr) { return truthy_(pr.active); }).map(function(pr) { return publicPrize_(pr); }),
    stats: { totalCards: totalCards, redeemed: redeemed, availablePrizes: availablePrizes, pending: cards.filter(function(c) { return c.status === 'ISSUED' || c.status === 'REVEALED'; }).length, transactions: transactions.length },
    inventory: inventory,
    recentCards: recentCards
  };
}

function issueCard_(p) {
  const user = auth_(p);
  if (['SUPER_ADMIN', 'OUTLET_MANAGER', 'CASHIER'].indexOf(user.role) === -1) throw new Error('Akses ditolak.');
  const outletId = user.role === 'SUPER_ADMIN' ? String(p.outletId || '') : user.outletId;
  if (!outletById_(outletId)) throw new Error('Pilih outlet yang valid.');
  const receipt = clean_(p.receiptNumber, 80);
  const amount = Math.floor(Number(p.amount));
  if (!receipt) throw new Error('Nomor struk wajib diisi.');
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Nominal transaksi tidak valid.');

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const s = settings_();
    const now = new Date();
    const campaignMode = String(s.campaign_status).toUpperCase();
    const testMode = campaignMode === 'TEST';
    if (testMode && user.role !== 'SUPER_ADMIN') throw new Error('Mode TEST hanya mengizinkan Super Admin membuat kartu.');
    if (!testMode && (campaignMode !== 'ACTIVE' || now < new Date(s.start_datetime) || now > new Date(s.end_datetime))) throw new Error('Campaign belum dimulai, sudah berakhir, atau sedang dinonaktifkan.');
    if (amount < Number(s.minimum_transaction || 500000)) throw new Error('Transaksi belum memenuhi minimum Rp' + Number(s.minimum_transaction || 500000).toLocaleString('id-ID') + '.');

    const transactionsSheet = sheet_(APP.SHEETS.TRANSACTIONS);
    const transactions = readObjects_(transactionsSheet);
    const duplicate = transactions.some(function(t) { return String(t.outlet_id) === outletId && String(t.receipt_number).toLowerCase() === receipt.toLowerCase() && String(t.status) !== 'VOIDED'; });
    if (duplicate) throw new Error('Nomor struk ini sudah pernah digunakan untuk promo.');

    const inventorySheet = sheet_(APP.SHEETS.INVENTORY);
    const inventoryRows = readObjectsWithRows_(inventorySheet);
    const eligible = inventoryRows.filter(function(x) { return String(x.object.outlet_id) === outletId && Number(x.object.available_qty) > 0; });
    const totalAvailable = eligible.reduce(function(sum, x) { return sum + Number(x.object.available_qty); }, 0);
    if (totalAvailable <= 0) throw new Error('Stok hadiah outlet ini sudah habis. Penerbitan kartu dihentikan.');

    let pick = Math.floor(Math.random() * totalAvailable);
    let chosen = eligible[0];
    for (let i = 0; i < eligible.length; i++) {
      pick -= Number(eligible[i].object.available_qty);
      if (pick < 0) { chosen = eligible[i]; break; }
    }

    const prize = prizeById_(chosen.object.prize_id);
    if (!prize || !truthy_(prize.active)) throw new Error('Hadiah tidak aktif. Hubungi admin.');
    const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    const cardId = 'BTY-XMAS-' + token.slice(0, 12).toUpperCase();
    const transactionId = Utilities.getUuid();
    const createdAt = new Date();

    // Reserve one prize before returning the card. The ScriptLock prevents overselling.
    setCell_(inventorySheet, chosen.row, 'available_qty', Number(chosen.object.available_qty) - 1);
    setCell_(inventorySheet, chosen.row, 'allocated_qty', Number(chosen.object.allocated_qty || 0) + 1);
    setCell_(inventorySheet, chosen.row, 'updated_at', createdAt);
    sheet_(APP.SHEETS.CARDS).appendRow([cardId, token, outletId, receipt, amount, prize.prize_id, 'ISSUED', user.username, createdAt, '', '', '', '']);
    transactionsSheet.appendRow([transactionId, outletId, receipt, amount, user.username, cardId, createdAt, 'ISSUED']);
    audit_(user.username, 'ISSUE_CARD', cardId + ' / ' + outletId + ' / ' + receipt + ' / ' + prize.prize_id);
    return { ok: true, cardId: cardId, token: token, outletName: outletName_(outletId), receiptNumber: receipt, amount: amount, message: 'Kartu berhasil dibuat.' };
  } finally {
    lock.releaseLock();
  }
}

function lookupCard_(p) {
  const user = auth_(p);
  const cardCode = clean_(p.cardId, 120);
  if (!cardCode) throw new Error('Masukkan kode kartu.');
  const cardsSheet = sheet_(APP.SHEETS.CARDS);
  let found = findRowObject_(cardsSheet, 'card_id', cardCode);
  if (!found) found = findRowObject_(cardsSheet, 'token', cardCode);
  if (!found) throw new Error('Kartu tidak ditemukan.');
  const c = found.object;
  assertOutletAccess_(user, c.outlet_id);
  const prize = prizeById_(c.prize_id);
  return { ok: true, card: { cardId: c.card_id, outletName: outletName_(c.outlet_id), receiptNumber: c.receipt_number, amount: Number(c.amount), prize: publicPrize_(prize), status: c.status, createdAt: dateText_(c.created_at), revealedAt: dateText_(c.revealed_at) } };
}

function redeemCard_(p) {
  const user = auth_(p);
  const cardCode = clean_(p.cardId, 120);
  const notes = clean_(p.notes, 250);
  if (!cardCode) throw new Error('Masukkan kode kartu.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cardsSheet = sheet_(APP.SHEETS.CARDS);
    let found = findRowObject_(cardsSheet, 'card_id', cardCode);
    if (!found) found = findRowObject_(cardsSheet, 'token', cardCode);
    if (!found) throw new Error('Kartu tidak ditemukan.');
    const c = found.object;
    assertOutletAccess_(user, c.outlet_id);
    if (c.status === 'REDEEMED') throw new Error('Hadiah kartu ini sudah pernah di-redeem.');
    if (c.status !== 'REVEALED') throw new Error('Customer harus menggosok kartu terlebih dahulu sebelum hadiah di-redeem.');

    const campaign = settings_();
    if (new Date() > new Date(campaign.end_datetime)) throw new Error('Periode klaim hadiah sudah berakhir.');
    const prize = prizeById_(c.prize_id);
    if (prize && String(prize.prize_type) === 'DISCOUNT' && p.discountApplied !== true) throw new Error('Konfirmasi bahwa diskon sudah diterapkan pada transaksi yang sama wajib dilakukan.');
    const invSheet = sheet_(APP.SHEETS.INVENTORY);
    const inv = readObjectsWithRows_(invSheet).find(function(x) { return String(x.object.outlet_id) === String(c.outlet_id) && String(x.object.prize_id) === String(c.prize_id); });
    if (!inv || Number(inv.object.allocated_qty) <= 0) throw new Error('Catatan stok hadiah tidak sesuai. Hubungi super admin.');
    const now = new Date();
    setCell_(invSheet, inv.row, 'allocated_qty', Number(inv.object.allocated_qty) - 1);
    setCell_(invSheet, inv.row, 'redeemed_qty', Number(inv.object.redeemed_qty || 0) + 1);
    setCell_(invSheet, inv.row, 'updated_at', now);
    setCell_(cardsSheet, found.row, 'status', 'REDEEMED');
    setCell_(cardsSheet, found.row, 'redeemed_at', now);
    setCell_(cardsSheet, found.row, 'redeemed_by', user.username);
    sheet_(APP.SHEETS.REDEMPTIONS).appendRow([Utilities.getUuid(), c.card_id, c.outlet_id, c.prize_id, user.username, now, notes]);
    const txSheet = sheet_(APP.SHEETS.TRANSACTIONS);
    const tx = findRowObject_(txSheet, 'card_id', c.card_id);
    if (tx) setCell_(txSheet, tx.row, 'status', 'REDEEMED');
    audit_(user.username, 'REDEEM_CARD', c.card_id + ' / ' + (prize ? prize.prize_name : c.prize_id));
    return { ok: true, message: 'Redemption berhasil dicatat.', cardId: c.card_id, prizeName: prize ? prize.prize_name : c.prize_id };
  } finally {
    lock.releaseLock();
  }
}

function addInventory_(p) {
  const user = auth_(p);
  requireRole_(user, ['SUPER_ADMIN', 'OUTLET_MANAGER']);
  const outletId = user.role === 'SUPER_ADMIN' ? String(p.outletId || '') : user.outletId;
  const prizeId = String(p.prizeId || '');
  const quantity = Math.floor(Number(p.quantity));
  if (!outletById_(outletId)) throw new Error('Outlet tidak valid.');
  if (!prizeById_(prizeId)) throw new Error('Hadiah tidak valid.');
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) throw new Error('Jumlah stok harus berupa angka positif.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = sheet_(APP.SHEETS.INVENTORY);
    const inv = readObjectsWithRows_(sh).find(function(x) { return String(x.object.outlet_id) === outletId && String(x.object.prize_id) === prizeId; });
    if (!inv) throw new Error('Baris inventory tidak ditemukan. Jalankan setupProject().');
    setCell_(sh, inv.row, 'available_qty', Number(inv.object.available_qty || 0) + quantity);
    setCell_(sh, inv.row, 'updated_at', new Date());
    audit_(user.username, 'ADD_INVENTORY', outletId + ' / ' + prizeId + ' / +' + quantity);
    return { ok: true, message: 'Stok berhasil ditambahkan.' };
  } finally {
    lock.releaseLock();
  }
}

function voidCard_(p) {
  const user = auth_(p);
  requireRole_(user, ['SUPER_ADMIN', 'OUTLET_MANAGER']);
  const cardCode = clean_(p.cardId, 120);
  const reason = clean_(p.reason, 250);
  if (!cardCode || !reason) throw new Error('Kode kartu dan alasan pembatalan wajib diisi.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = sheet_(APP.SHEETS.CARDS);
    const found = findRowObject_(sh, 'card_id', cardCode);
    if (!found) throw new Error('Kartu tidak ditemukan.');
    const c = found.object;
    assertOutletAccess_(user, c.outlet_id);
    if (c.status === 'REDEEMED' || c.status === 'VOIDED') throw new Error('Kartu yang sudah di-redeem atau dibatalkan tidak dapat dibatalkan lagi.');
    const invSheet = sheet_(APP.SHEETS.INVENTORY);
    const inv = readObjectsWithRows_(invSheet).find(function(x) { return String(x.object.outlet_id) === String(c.outlet_id) && String(x.object.prize_id) === String(c.prize_id); });
    if (!inv || Number(inv.object.allocated_qty) <= 0) throw new Error('Catatan inventory tidak sesuai.');
    setCell_(invSheet, inv.row, 'allocated_qty', Number(inv.object.allocated_qty) - 1);
    if (c.status === 'ISSUED') {
      setCell_(invSheet, inv.row, 'available_qty', Number(inv.object.available_qty || 0) + 1);
    } else {
      setCell_(invSheet, inv.row, 'voided_qty', Number(inv.object.voided_qty || 0) + 1);
    }
    setCell_(invSheet, inv.row, 'updated_at', new Date());
    setCell_(sh, found.row, 'status', 'VOIDED');
    setCell_(sh, found.row, 'void_reason', reason);
    const txSheet = sheet_(APP.SHEETS.TRANSACTIONS);
    const tx = findRowObject_(txSheet, 'card_id', c.card_id);
    if (tx) setCell_(txSheet, tx.row, 'status', 'VOIDED');
    audit_(user.username, 'VOID_CARD', cardCode + ' / ' + reason);
    return { ok: true, message: 'Kartu berhasil dibatalkan.' };
  } finally {
    lock.releaseLock();
  }
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function spreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error('Spreadsheet belum terhubung. Jalankan setupProject() dari Apps Script yang terikat ke Google Spreadsheet.');
}

function sheet_(name) {
  const ss = spreadsheet_();
  const sh = ss && ss.getSheetByName(name);
  if (!sh) throw new Error('Sheet ' + name + ' belum tersedia. Jalankan setupProject() terlebih dahulu.');
  return sh;
}

function readObjects_(sh) {
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(function(row) { return row.some(function(v) { return v !== '' && v !== null; }); }).map(function(row) {
    const obj = {};
    headers.forEach(function(h, i) { obj[h] = row[i]; });
    return obj;
  });
}

function readObjectsWithRows_(sh) {
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).map(function(row, i) {
    const obj = {};
    headers.forEach(function(h, j) { obj[h] = row[j]; });
    return { object: obj, row: i + 2 };
  }).filter(function(x) { return Object.keys(x.object).some(function(k) { return x.object[k] !== '' && x.object[k] !== null; }); });
}

function findObject_(sh, field, value) {
  const found = findRowObject_(sh, field, value);
  return found ? found.object : null;
}

function findRowObject_(sh, field, value) {
  const rows = readObjectsWithRows_(sh);
  const needle = String(value);
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i].object[field]) === needle) return rows[i];
  }
  return null;
}

function setCell_(sh, row, field, value) {
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const col = headers.indexOf(field);
  if (col === -1) throw new Error('Kolom ' + field + ' tidak ditemukan pada ' + sh.getName());
  sh.getRange(row, col + 1).setValue(value);
}

function settings_() {
  const out = {};
  readObjects_(sheet_(APP.SHEETS.SETTINGS)).forEach(function(r) { out[String(r.key)] = r.value; });
  return out;
}

function outletById_(id) {
  return findObject_(sheet_(APP.SHEETS.OUTLETS), 'outlet_id', id);
}

function outletName_(id) {
  const o = outletById_(id);
  return o ? String(o.outlet_name) : String(id);
}

function prizeById_(id) {
  return findObject_(sheet_(APP.SHEETS.PRIZES), 'prize_id', id);
}

function publicPrize_(pr) {
  if (!pr) return { id: '', name: 'Hadiah BanTianYao', type: 'PHYSICAL', value: 0, description: '' };
  return { id: String(pr.prize_id), name: String(pr.prize_name), type: String(pr.prize_type), value: Number(pr.prize_value || 0), description: String(pr.description || '') };
}

function auth_(p) {
  const token = String(p.token || '');
  if (!token) throw new Error('Sesi login tidak ditemukan. Silakan login kembali.');
  const value = CacheService.getScriptCache().get('session_' + token);
  if (!value) throw new Error('Sesi login sudah berakhir. Silakan login kembali.');
  return JSON.parse(value);
}

function requireRole_(user, roles) {
  if (roles.indexOf(user.role) === -1) throw new Error('Akses tidak diizinkan untuk role ini.');
}

function assertOutletAccess_(user, outletId) {
  if (user.role !== 'SUPER_ADMIN' && String(user.outletId) !== String(outletId)) throw new Error('Anda tidak memiliki akses ke outlet ini.');
}

function safeStaff_(staff) {
  return { username: String(staff.username), displayName: String(staff.display_name), role: String(staff.role), outletId: String(staff.outlet_id || ''), mustChangePassword: truthy_(staff.must_change_password) };
}

function hashPassword_(salt, password) {
  let value = String(salt) + ':' + String(password);
  // A small PBKDF-like iteration to make offline guessing more expensive.
  for (let i = 0; i < 1200; i++) {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
    value = bytes.map(function(b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
  }
  return value;
}

function audit_(username, action, details) {
  try { sheet_(APP.SHEETS.AUDIT).appendRow([Utilities.getUuid(), new Date(), username, action, details]); } catch (e) { /* audit failure must not hide main response */ }
}

function clean_(value, max) {
  return String(value == null ? '' : value).trim().replace(/[\u0000-\u001f]/g, '').slice(0, max || 200);
}

function truthy_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function dateText_(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return String(value);
  return Utilities.formatDate(date, APP.TIMEZONE, 'dd MMM yyyy HH:mm:ss');
}

function safeError_(err) {
  const message = err && err.message ? err.message : String(err || 'Terjadi kesalahan.');
  return message.slice(0, 300);
}
