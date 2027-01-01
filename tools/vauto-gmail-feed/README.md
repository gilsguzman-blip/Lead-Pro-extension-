# vAuto → Gmail → Lead Pro inventory feed

vAuto emails the inventory report to **bdc.leadpro@gmail.com** every day. A Google Apps Script in
that account reads it every 30 minutes and publishes it to Lead Pro (the same `POST /inventory`
the Data Tool uses). Lot Age and the extension then have fresh inventory without anyone
downloading or uploading anything.

## 1. vAuto: schedule the report
Schedule both reports to email **bdc.leadpro@gmail.com** **daily, as Excel**, before the store opens:

- **Merch w Gap PT AT CG CC NEW**
- **Merch w Gap PT AT CG CC**

The name only says the attachment is an inventory report; any other attachment is ignored. **Which cars are new comes
from vAuto's New/Used column (N or U), car by car** (v1.9, 12/23), and from nothing else: not the file's name, the
miles, the model year or the certified flag. A used car vAuto calls certified is CPO. A report without the column is
not published and you get an email; a car whose New/Used is blank is left out and named in an email. One report that
carries both new and used works too.
Keep its columns: Dealer Name, Stock #, VIN, Vehicle, Age, **New/Used**, Price, Color, Interior, Odometer,
Certified, Deleted Date, Class, Body, Drivetrain Type, Engine, Transmission, Tags.
Drivetrain Type (added 12/3) is read as AWD, FWD, RWD or 4WD; a report without it still publishes,
with the drivetrain left blank.

### Sold log (for Car Check and Lot Age)
Schedule the VinSolutions sold-log report to email the same address (12/1: three times a day, at 8 AM, 1 PM and 5 PM; it arrives from reportscheduler@motosnap.com, which is allowed by default). The script checks every 30 minutes, so each report is live by about 8:30, 1:30 and 5:30. The
script knows the sold log **by its columns** (SoldStatus, VehicleVIN), not by its file name, so any
report name works, as CSV or Excel. Any other spreadsheet in the email is ignored. Dates are read
in any common form; a sold log whose dates cannot be read is refused with an email, not published. The script publishes it beside the stores (cars only: no customer, salesperson or
deal data) and keeps 60 days of history, so the month-to-date log on the 1st does not forget the
28th. VinSolutions' domain is allowed by default; if its emails come from elsewhere, the first one
tells you what to add to `ALLOWED_SENDERS`. Otherwise drop the .csv into the Data Tool's
Inventory box with the two vAuto files.
- **Inventory Type** (added 12/23: New, Used, Certified) is where a sold car's new or used comes from (v1.10). Nothing else
  decides it; Unknown is left unmarked, and a car with no mark in a report keeps the one on file.
- **All five stores** belong in the report. It replaces the sales of the stores in it and no others (v1.10), so one saved
  with a single dealer picked cannot erase the rest; you get one email a day naming the stores it left out.

### Store deal log (live Google Sheet)
The Lafayette deal log ("NOVEMBER 26": tabs **HONDA** = Honda Lafayette, **AUDI** = Audi Lafayette)
is shared with bdc.leadpro@gmail.com and read every run. A car on it is **sold**, whatever its
status, unless the deal is **Backed Out** ("B.O"); if a stock # appears twice, the later row
decides. Only stock #, unit, new/used, date and status are kept: never the customer, gross,
salesperson, source or bank.

**A new month is usually a new sheet.** Share it with bdc.leadpro@gmail.com, then add a script
property `DEAL_LOGS` with its ID (the long code in its link between `/d/` and `/edit`):

```
{"<sheet id>": {"HONDA": "24399", "AUDI": "21135"}}
```

Store ids: Toyota Baytown 6189, Kia Baytown 6190, Honda Baytown 6191, Honda Lafayette 24399,
Audi Lafayette 21135. Any other store id is refused. If the sheet cannot be read you get one
email a day and Car Check keeps the last deal log it had.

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

**Updating from an earlier version:** paste the new `Code.gs` over the old one, save, and run
**setup** once more. v1.2 reads the deal log, so Google asks for one more permission (Sheets). v1.6 (12/3) reads
the Drivetrain Type column: paste the new `Code.gs` and save. No new permission and no setup run. v1.7 (12/4) reads
the Engine and Transmission columns the same way: paste and save; the next report carries them (or run **reread** once).
v1.9 (12/23) reads the New/Used column: paste and save, once the scheduled reports carry it. No new permission and no setup run.
v1.10 (12/23) reads the sold report's Inventory Type and protects the stores a report leaves out: paste and save, the same way.
Do not run **rereadAll** that week: reports from before the column was added are refused, one email each.

## 3. First report
Once vAuto has sent one email, run **dryRun** in the editor and open **Execution log**. It shows
what it found and what it *would* publish, without publishing anything. If an email failed to read (for example before the Drive service was added), fix the cause and run
**reread** once (or **rereadAll** to read every email of the last 7 days again: safe, and needed if an
older version of the script marked a failed email as done). If the log says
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
- New vs used is each car's own New/Used in vAuto (v1.9). Nothing is inferred.
- To stop the feed: script editor → **Triggers (clock icon)** → delete the `run` trigger.
- The Data Tool still works for a manual upload any time; the next scheduled report replaces it.
