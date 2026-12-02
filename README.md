# BanTianYao Christmas Digital Scratch & Win 2026

A lightweight web app using **Cloudflare Pages + Google Apps Script + Google Sheets**. No Supabase or paid AI service is required.

## What is included

- Customer mobile web page with scratch-to-reveal animation.
- Unique card token and QR code generated for every eligible transaction.
- Staff login with Super Admin, Outlet Manager, and Cashier roles.
- Cashier card generation, QR scanning (camera), manual card lookup, and redemption.
- Prize inventory allocated per outlet.
- Server-side prize allocation protected by Apps Script `LockService`.
- Duplicate receipt prevention per outlet.
- One-time redemption checks and audit logs.
- Super Admin can create outlet staff accounts and change inventory.

## Campaign defaults

- Campaign: BTY Christmas Scratch & Win 2026
- Period: 20–31 December 2026 (WIB)
- Minimum transaction: Rp500.000
- One card per eligible receipt
- Prizes: BTY Exclusive Mug, Discount Rp50.000, Free Yogurt, Free Beverage
- Default outlets seeded: PIK, Emporium Pluit Mall, Living World Alam Sutera

Check the final participating outlets before launch. Living World Alam Sutera is outside DKI Jakarta, so the campaign wording may need to say **all participating Jabodetabek outlets** instead of “all Jakarta outlets”.

---

# Part A — Google Sheets + Apps Script backend

## 1. Create the spreadsheet

1. Create a new Google Spreadsheet. Use a dedicated BanTianYao campaign account if possible.
2. Open **Extensions → Apps Script**.
3. Replace the default script content with `apps-script/Code.gs` from this project.
4. Save the Apps Script project.
5. In Apps Script **Project Settings**, set the time zone to `Asia/Jakarta`.

## 2. Run initial setup

1. Select `setupProject` from the function dropdown.
2. Click **Run** and grant the requested Google permissions.
3. Open **Execution log** after it completes.
4. Copy the generated temporary password for username `admin`.
5. Keep the spreadsheet private. Do not share it publicly.

`setupProject()` creates these tabs:

- `Settings`
- `Outlets`
- `Staff`
- `Prizes`
- `Prize Inventory`
- `Transactions`
- `Scratch Cards`
- `Redemption Logs`
- `Audit Logs`

The setup seeds PIK, Emporium, and Living World outlets and the four prizes. Inventory starts at zero for every prize/outlet combination.

## 3. Configure the campaign

Open the `Settings` sheet. Defaults are:

| key | value |
|---|---|
| `campaign_name` | BTY Christmas Scratch & Win 2026 |
| `start_datetime` | 2026-12-20T00:00:00+07:00 |
| `end_datetime` | 2026-12-31T23:59:59+07:00 |
| `minimum_transaction` | 500000 |
| `campaign_status` | ACTIVE |
| `timezone` | Asia/Jakarta |

Allowed `campaign_status` values:

- `ACTIVE` — card issuance allowed only inside the campaign dates.
- `PAUSED` — card issuance blocked.
- `TEST` — only Super Admin can issue test cards, including before the campaign start date.

For pre-launch testing, temporarily set `campaign_status` to `TEST`. Test cards still use the outlet inventory. After testing, reconcile/clear test card rows and reset inventory counts before launch. Set it back to `ACTIVE` on launch day. Keep the live campaign dates unchanged.

## 4. Set the correct outlet list

The initial setup includes:

- `PIK` — BanTianYao PIK
- `EMPORIUM` — BanTianYao Emporium Pluit Mall
- `LIVING_WORLD` — BanTianYao Living World Alam Sutera

Edit the `Outlets` sheet before creating staff or adding stock. Do not change an `outlet_id` after cards have been issued, because it is used as a database key. Add or deactivate outlets by editing the sheet carefully.

## 5. Deploy Apps Script as a Web App

1. Click **Deploy → New deployment**.
2. Select type **Web app**.
3. Set **Execute as:** Me.
4. Set **Who has access:** Anyone.
5. Deploy and copy the URL ending in `/exec`.

The web app needs public access because Cloudflare Pages sends requests to it without a Google sign-in. Sensitive admin actions still require the staff session token. Keep the spreadsheet itself private and do not share the Apps Script editor with cashier accounts.

When you update `Code.gs` later, create a new deployment version or edit the existing deployment to use the latest version.

---

# Part B — Cloudflare Pages frontend

## 6. Upload this project to GitHub

Upload the contents of this folder to a GitHub repository. The project root must contain:

```text
apps-script/Code.gs
functions/api.js
public/index.html
public/app.js
public/styles.css
public/_routes.json
README.md
```

## 7. Create the Cloudflare Pages project

1. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select the GitHub repository.
3. Framework preset: **None**.
4. Build command: leave empty.
5. Build output directory: `public`.
6. Keep the project root as the repository root (the `functions` folder must be at the project root, not inside `public`).
7. Deploy.

The `/functions` directory contains the Pages Function that proxies `/api` requests to Google Apps Script. `public/_routes.json` restricts Function invocation to `/api` routes; the static website assets are served directly.

## 8. Add the Apps Script URL to Cloudflare

In the Cloudflare Pages project:

1. Open **Settings → Variables and Secrets**.
2. Add an environment variable:
   - Name: `GAS_WEB_APP_URL`
   - Value: the Apps Script Web App URL ending in `/exec`
3. Add it to both Production and Preview environments if you use both.
4. Save and redeploy.

Do not put the Apps Script URL in frontend JavaScript. The Pages Function reads it server-side from the environment variable.

Open the deployed Cloudflare Pages domain. The campaign landing page should load. If the backend is not configured correctly, the Staff Dashboard will display a backend connection error.

---

# Part C — First-time admin setup

## 9. Log in and change the temporary password

1. Open the Cloudflare website and click **Staff Login**.
2. Username: `admin`.
3. Password: the one-time password shown in the Apps Script Execution log.
4. The dashboard forces a password change on first login. Use a new password with at least 10 characters.

## 10. Add prize inventory

Open **Prize Inventory** and add the approved quantity for each prize at each participating outlet.

Inventory is **per outlet**. Example only:

| Outlet | Mug | Discount | Yogurt | Beverage |
|---|---:|---:|---:|---:|
| PIK | 10 | 50 | 25 | 25 |
| Emporium | 8 | 40 | 20 | 20 |
| Living World | 8 | 40 | 20 | 20 |

These are sample numbers only; replace them with the approved prize allocation. The app will not issue a card for an outlet when that outlet has no available prize stock.

`Free Beverage` is seeded as a generic prize. Management must define which beverage(s) qualify before the campaign.

## 11. Create cashier and manager accounts

Open **Staff Accounts**. Create each account with:

- unique username;
- display name;
- role: `Cashier` or `Outlet Manager`;
- assigned outlet;
- password of at least 10 characters.

Cashiers and outlet managers can only access their assigned outlet. Super Admin can access all seeded active outlets.

---

# How the operational flow works

1. Customer completes a transaction that meets the minimum eligible subtotal.
2. Before final payment is completed, cashier inputs the outlet, receipt number, and eligible subtotal.
3. The backend checks the campaign date/status, minimum amount, duplicate receipt, and available inventory.
4. The backend reserves one prize and creates one unique scratch card.
5. Cashier shows the generated QR code to the customer.
6. Customer scans the QR and scratches the digital card.
7. The prize result and redemption code are displayed.
8. Cashier opens **Redeem Prize**, scans the customer QR using the device camera or manually enters the Card ID, checks the prize, and confirms redemption.
9. For the Rp50.000 discount, cashier must first apply the discount to the same transaction and tick the confirmation before redemption.
10. For physical prizes, staff should hand over the item before confirming redemption.

## Notes on eligibility amount

The current backend validates the amount entered by the cashier. Recommended operating rule: enter eligible food/drink subtotal after regular discounts but **before** Scratch & Win discount, excluding tax and service charge. This app does not connect to MUGUA POS or independently verify the receipt amount.

## Testing checklist before 20 December 2026

- [ ] Test card creation in `TEST` mode using a Super Admin account.
- [ ] Test below-minimum transaction rejection.
- [ ] Test duplicate receipt rejection at the same outlet.
- [ ] Test the four prize outcomes using test stock.
- [ ] Test scratch reveal on current Android and iPhone browsers.
- [ ] Test camera QR scan and manual Card ID lookup.
- [ ] Test same-transaction discount confirmation.
- [ ] Test second redemption rejection.
- [ ] Test outlet access restriction for Cashier and Outlet Manager.
- [ ] Test simultaneous card creation from two outlet devices.
- [ ] Reconcile and reset all test cards/inventory before launch.
- [ ] Change `campaign_status` from `TEST` or `PAUSED` to `ACTIVE` on 20 December.

---

# Important limitations / operational cautions

1. **Not connected to MUGUA POS.** Receipt number and amount are entered manually by staff. Staff procedure and manager reconciliation are important.
2. **No customer account.** The QR URL itself is the bearer access to the scratch card. Treat it as private until the prize is revealed.
3. **No offline mode.** Customer reveal and cashier redemption require internet access.
4. **Third-party browser libraries.** QR creation and camera QR scanning load from public CDNs. Manual Card ID entry is the fallback if a CDN is unavailable or camera permission is denied.
5. **Google Apps Script quotas apply.** Google changes quotas periodically. Monitor Apps Script executions during the campaign and keep the spreadsheet tidy. See Google's current quota documentation: https://developers.google.com/apps-script/guides/services/quotas
6. **Protect access.** Keep the spreadsheet private, use unique staff accounts, require strong passwords, and do not share the admin password in outlet group chats.
7. **Free-tier reliability.** This is a lightweight campaign tool. For a high-volume mission-critical promotion, test concurrency and recovery thoroughly before launch. Keep an offline/manual fallback procedure for cashier operations.
8. **Void process.** The backend includes a `voidCard` operation for manager/admin review, but the first UI version does not expose a Void button. A card that has already been revealed is not automatically returned to available stock when voided; this avoids silently re-issuing a prize that may already have been seen by the customer.

## Security implementation summary

- Prize assignment occurs server-side, not in browser JavaScript.
- Inventory reservation and redemption use `LockService` to prevent two concurrent requests from consuming the same last unit.
- QR URLs use long random tokens.
- Staff sessions are short-lived Apps Script cache tokens.
- Staff password values are salted and hashed; the initial admin password is generated once and must be changed on first login.
- Customer-facing `getCard` does not reveal the prize until `revealCard` is called.
- The Cloudflare Function proxies requests server-to-server so the browser does not need cross-origin access to Apps Script.

This source is a first implementation baseline. Run the entire checklist with test inventory and real phones before using it with paying customers.
