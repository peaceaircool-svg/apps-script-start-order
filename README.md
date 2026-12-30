# apps-script-start-order

Two tools for Peace Air-Conditioning.

## service-report/

The "Maintenance & Service Report" form, a Google Apps Script web app.

- `Code.gs`: saves the report, PDF and photos, adds the sheet row and sends the email
- `Index.html`: the form
- `appsscript.json`: the script's settings

Pushing here does not change the live form. To update it, paste `Code.gs` and `Index.html` into the Apps Script editor, then choose Deploy > Manage deployments > Edit > New version. That keeps the same link.

## stock-page/

`index.html` is the "Peace Group Stock" page, published as a claude.ai artifact. Its stock data is in the artifact's database, not here. Pushing here does not change the live page.

A transfer comes off the sender at once and stays on hold until the receiving outlet ticks it as received.

## tests/

Both tests use made-up data and never touch Google or the live stock. They need Node and Playwright.

    node tests/service-report.test.js
    node tests/stock-page.test.js

This repository is public. Don't commit customer details, passwords or keys.
