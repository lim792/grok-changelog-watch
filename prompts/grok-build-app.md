# Grok Build app brief

Paste-ready brief for the Grok Build cloud agent that is planned to build the web app.

```
Build a public web app called "Grok Changelog Watch".
It reads data/changes.json (array of {date, product, summary, source_url}).
Show:
- A timeline grouped by day, newest first
- Filter chips for product: All, Grok Build, Grok Bot, Grok
- A search box over summaries
- A "Last updated" time in IST
- A "New since your last visit" marker
- Each item links to its source and opens in a new tab
Design: clean, readable on mobile, dark mode supported, empty state when a filter has no items.
Use sample data in the file format above until real data arrives.
When it works, publish it publicly and export the code to GitHub.
```
