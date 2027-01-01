# VinSolutions visit log → GROUP BDC sheet

VinSolutions emails the visit report to **bdc.leadpro@gmail.com**. A Google Apps Script in that
account reads it every 30 minutes and fills in the month's tab of the **GROUP BDC** sheet (DEC26,
JAN27, ...) for every customer who has an appointment there:

| Visit Result | What gets filled |
|---|---|
| Unsold | **SHOW** checked |
| Sold Delivered, Sold Pending | **SHOW**, **SOLD**, **Sold Count**, **Sale Date**, **Year**, **Make**, **Model**, **Stock #** |
| Sold Order | the same, with **ON ORDER** as the Sale Date |
| Deleted, or no result | nothing |

Missing appointment details on a matched row are filled too:

| Column | Filled with, only when blank |
|---|---|
| **Appt Made** | the day before the visit |
| **NEW/USED** | store letter + N or U: **L** Lafayette (Honda Lafayette), **H** Honda, **A** Audi, **T** Toyota, **K** Kia. "Unknown" is new. A cell with only the store letter ("T") is completed. |
| **SALES** | the report's Sales Rep, when the cell is blank or only a placeholder like **\*\*TOYOTA\*\***. The name must be on the SALES dropdown list; otherwise it is left as is and listed under TO CHECK. |

NEW/USED needs a New/Used (or Vehicle Type / Stock Type) column in the report. Without one it is left
blank, and the email says so once.

The appointment dashboard and LP Week read the tab, so they pick up the changes on their next
refresh.

## The rules

- **Only rows with APPT checked** are matched. A customer matches by any phone number on the visit
  (Daytime, Evening or Cell) or by first and last name, in either order.
- **A visit belongs to the latest appointment made on or before it.** If a customer came in on 12/5
  (unsold) and was booked again on 12/12 and bought, the 12/5 visit goes with the 12/5 row and the
  sale goes with the 12/12 row. A visit from before an appointment was made is not that
  appointment's visit.
- **Only blank cells are filled.** Nothing typed on the sheet is ever overwritten. The on-order
  carry-overs at the top of a month keep their SOLD and ON ORDER; when the car is delivered, its
  year, make, model and stock # are filled in. Reading the same report twice changes nothing the
  second time.
- **A car already on the tab stays where it is.** If you move a sale to another row by hand, the
  script will not write it back on the first row. Two rows with the same Stock # are reported, because
  the sale may be counted twice.
- **The tab is chosen by the visit's date.** A 12/31 visit in a report that arrives on 1/1 still
  goes to DEC26.

## What you get by email

One email per report, to ALERT_EMAIL:

- **TO CHECK (nothing written):**
  - one visit that fits two appointments made the same day (one sale entered under two agents,
    like Himel on 12/11);
  - a Stock #, Make or Sale Date on the sheet that differs from the log;
  - a row marked SOLD whose visit says Unsold.

  Each one is emailed **once**, not every day the month-to-date report repeats it.
- **MATCHED BY NAME ONLY (written):** sales matched without a phone number in common. Please check
  these.
- **UPDATED:** every row that was filled and what was filled. Set `SUMMARY` to `off` to get only
  the first two.
- **NO TAB FOR JAN27:** a visit for a month whose tab does not exist yet. Create the tab, then run
  **rereadAll** once.

Two appointments for one phone on the same day are settled by name first, then by the
**Vehicle** column (12/7: Kisha and Lakisha shared a phone and bought a Kicks and an Edge). If
neither settles it, it is in TO CHECK.

## 1. VinSolutions: schedule the report

Schedule the visit report (the "Table_2589" layout) to email **bdc.leadpro@gmail.com** every day,
as Excel or CSV. Month to date is fine: anything already filled is skipped. Twice a day works
well: early morning for yesterday's last visits and late afternoon for today's.

Keep these columns: **Customer, Visit Result, Visit Created Date, Stock Number, Year, Make, Model,
Daytime Phone, Evening Phone, Cell Phone, Dealer**. The script knows the report by its columns, not
its file name. The vAuto feed in the same account ignores this report, and this script ignores the
vAuto and sold-log reports.

## 2. Share the sheet

Open **GROUP BDC** → **Share** → add **bdc.leadpro@gmail.com** as an **Editor**.

## 3. Install the script (signed in as bdc.leadpro@gmail.com)

1. Go to **script.google.com** → **New project**. Name it "Lead Pro visit log feed".
2. Delete what is in `Code.gs` and paste in the whole of this folder's `Code.gs`. Save.
3. In the left sidebar, open **Services (+)** → **Drive API** → **Add**. It opens the Excel file.
4. Open **Project Settings (gear)** → **Script properties** → **Add script property**:
   - `ALERT_EMAIL` = your email, so the summaries reach you and not the BDC inbox.
5. Back in the editor, choose **setup** in the function menu → **Run**. Approve Google's permission
   prompt: Gmail to read the report, Drive to open the Excel file, Sheets to write the tab, and
   permission to email you. "Google hasn't verified this app" is expected for your own script:
   choose **Advanced → Go to Lead Pro visit log feed**.

It now runs every 30 minutes on its own.

## 4. First report

Once a report has arrived, run **dryRun** and open the **Execution log**. It lists every row it
*would* fill and everything it would ask you to check, without writing or emailing anything. When
it looks right, leave it to the timer.

- `SKIPPED (sender not allowed)`: the report came from an address the script doesn't know. Add the
  address or its domain to `ALLOWED_SENDERS` (comma list; default `vinsolutions.com,
  reportscheduler@motosnap.com, motosnap.com`), then run **rereadAll**.
- **Sending a report by hand** (forwarding it, or emailing it from your own address): the script
  only searches emails from `ALLOWED_SENDERS`, so add that address to the list first.
- **rereadAll** reads every report from the last 7 days again. It's safe, because only blanks are
  filled.

## Script properties (all optional)

| Property | Default |
|---|---|
| `ALERT_EMAIL` | this account |
| `SHEET_ID` | the GROUP BDC sheet |
| `ALLOWED_SENDERS` | vinsolutions.com, reportscheduler@motosnap.com, motosnap.com |
| `SUMMARY` | on; `off` emails only problems |

The script needs these column headers on the month tab, in any order: **AGENT, FIRST NAME, LAST
NAME, Cell or Email, Appt Made, APPT, SHOW, SOLD, Sold Count, Sale Date, Year, Make, Model, Stock
#**. **Vehicle** is optional and only used to settle a tie. If a column is renamed, the email says
which one is missing.

Tests: `node tests/visit-log-feed.test.js` (also part of `tests/run-all.sh`).

## Lead Source ROI report → Total Leads (v1.9)

The same script also reads the VinSolutions **Lead Source ROI** report (columns Dealer, Lead Type,
Inventory Type, Good Leads) when it arrives at the same Gmail account. It fills **Total Leads**
(column AA) in the store grid at the top of the Master Group sheet's month tab (DEC26, JAN27, ...),
under each store: the New, Used and Phone rows.

| Row | Counted from the report |
|---|---|
| **Phone** | every Phone lead, whatever the inventory type |
| **Used** | Used + Certified |
| **New** | New + Unknown. **Honda Lafayette**'s Unknown is split half New, half Used (an odd one goes to New). |

The report is month to date, so each new one overwrites the last. (v1.9.2) One report per store works too: each fills only its own store's rows, and several reports attached to one email are all read. The tab is picked by the month the
email was sent. The script's account needs edit access to the Master sheet; `MASTER_ID` in Script
properties points it at another sheet. After installing v1.9, run `rereadOtherReports()` once so a lead
report that came in earlier (and was skipped as "not a visit report") is read.
