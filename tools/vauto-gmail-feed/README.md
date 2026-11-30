# vAuto → Gmail → Lead Pro inventory feed

vAuto emails the inventory report to **bdc.leadpro@gmail.com** every day. A Google Apps Script in
that account reads it every 30 minutes and publishes it to Lead Pro (the same `POST /inventory`
the Data Tool uses). Lot Age and the extension then have fresh inventory without anyone
downloading or uploading anything.

## 1. vAuto: schedule the report
Schedule both reports to email **bdc.leadpro@gmail.com** **daily, as Excel**, before the store opens:

| Report (attachment name) | Read as |
|---|---|
| **Merch w Gap PT AT CG CC NEW** | new cars |
| **Merch w Gap PT AT CG CC** | used and CPO |

A name with NEW is the new cars. A name without it (the downloaded copies on 11/30 were both
"Merch_w_Gap_PT_AT_CG_CC-Community_Auto_Group_TX-…") is decided by the cars' miles. If a file
named NEW is full of used cars, nothing from it is published and you get an email. Any other
attachment is ignored.
Keep its columns: Dealer Name, Stock #, VIN, Vehicle, Age, Price, Color, Interior, Odometer,
Certified, Deleted Date, Class, Body.

### Sold log (optional, for Car Check)
If VinSolutions can email the **sold log** (`SoldLogExport….csv`) on a schedule, send it to the
same address. The script publishes it beside the stores (cars only: no customer, salesperson or
deal data) and keeps 60 days of history, so the month-to-date log on the 1st does not forget the
28th. VinSolutions' domain is allowed by default; if its emails come from elsewhere, the first one
tells you what to add to `ALLOWED_SENDERS`. Otherwise drop the .csv into the Data Tool's
Inventory box with the two vAuto files.

## 2. Google: install the script (signed in as bdc.leadpro@gmail.com)
1. Go to **script.google.com** → **New project**. Name it "Lead Pro inventory feed".
2. Delete what is in `Code.gs` and paste in the whole of this folder's `Code.gs`. Save.
3. Left sidebar → **Services (+)** → **Drive API** → **Add**. (It opens the Excel file.)
4. Left sidebar → **Project Settings (gear)** → **Script properties** → **Add script property**:
   - `LICENSE_KEY` = a Lead Pro license key (yours is fine)
   - `ALERT_EMAIL` = where problem alerts should go (optional; default is bdc.leadpro@gmail.com)
5. Back in the editor, choose **setup** in the function menu → **Run**. Approve Google's
   permission prompt (Gmail to read the reports, Drive to open the Excel file, and permission to
   send you alerts). "Google hasn't verified this app" is expected for your own script:
   **Advanced → Go to Lead Pro inventory feed**.

That's it. It now runs every 30 minutes on its own.

## 3. First report
Once vAuto has sent one email, run **dryRun** in the editor and open **Execution log**. It shows
what it found and what it *would* publish, without publishing anything. If the log says
`SKIPPED (sender not allowed)`, vAuto sends from an address the script doesn't know yet: add that
address (or its domain) to a script property `ALLOWED_SENDERS` (comma list; default
`vauto.com,coxautoinc.com,coxautomotive.com`), then run **reread** once.

## What it emails you about
- A spreadsheet arrived from a sender it doesn't recognize (not published).
- A report could not be read, or its columns changed (not published; the last good one stays).
- A store's count fell below half of the last report (that store not published; set
  `FORCE_NEXT` = `true` to accept the next report as is).
- No report published for over a day.

## Notes
- New and used are kept separately (in Drive, folder "Lead Pro inventory feed"), so a used-only
  email never removes the new cars. Ages from the older of the two are carried to the newer
  report's date.
- New vs used is decided from the cars' miles (new cars have delivery miles), not the model year,
  so a new-car report in January is still read as new.
- To stop the feed: script editor → **Triggers (clock icon)** → delete the `run` trigger.
- The Data Tool still works for a manual upload any time; the next scheduled report replaces it.
