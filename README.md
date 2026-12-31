# apps-script-start-order

Two tools for Peace Air-Conditioning.

## service-report/

The "Maintenance & Service Report" form, a Google Apps Script web app.

- `Code.gs`: saves the report, PDF and photos, adds the sheet row and sends the email
- `Index.html`: the form
- `appsscript.json`: the script's settings

Pushing here does not change the live form. To update it, paste `Code.gs` and `Index.html` into the Apps Script editor, then choose Deploy > Manage deployments > Edit > New version. That keeps the same link.

Before pasting `Code.gs`, replace `PUT_SCAN_FOLDER_ID_HERE` with the `SCAN_FOLDER_ID` from the live script. It is left out here on purpose, because it opens the folder of scanned papers.

The three scan buttons (service report, DO, LG delivery order) upload straight to the scan folder without the form. The separate "Service slip scan reader" script reads that folder every evening.

### Where reports are saved

`Service Reports > 2026-12-28 (28 Dec - 3 Jan) > SR2612-004 - Client - Technician.pdf`. One folder per week, Monday to Sunday, by the date on the report. Photos and the signature are inside the PDF.

Reports from before this had a folder each. Run `organizeOldReports` once in the Apps Script editor to move them. Folders with anything unexpected inside are left alone, and binned pictures stay in Drive's bin for 30 days.

### Charges

Prices come from the "Rates" tab of the Service Reports sheet: Group, Item, Per, Price (RM). Lines without a price are not shown. With no prices at all, the form has no charges part.

## stock-page/

`index.html` is the "Peace Group Stock" page, published as a claude.ai artifact. Its stock data is in the artifact's database, not here. Pushing here does not change the live page.

A transfer comes off the sender at once and stays on hold until the receiving outlet ticks it as received.

## tests/

The tests use made-up data and never touch Google or the live stock. They need Node and Playwright.

    node tests/service-report.test.js
    node tests/scan.test.js
    node tests/filing.test.js
    node tests/charges.test.js
    node tests/stock-page.test.js

This repository is public. Don't commit customer details, passwords or keys.
