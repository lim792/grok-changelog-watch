# Data

`changes.json` is a JSON array of change items, newest additions last. It starts empty (`[]`) and is planned to be filled and updated by the daily Grok Bot routine described in [prompts/grok-bot-routine.md](../prompts/grok-bot-routine.md). The routine also writes `status.json` as `{"last_checked": <IST timestamp>, "items_added": n}`.

Sample data for the web app lives in `demo-changes.json` and `demo-status.json`. Those files are used only when the page is opened with `?demo=1`. Do not copy sample items into `changes.json` or `status.json`.

## Item schema

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `date` | string | yes | The day the change was announced, as `YYYY-MM-DD` (IST) |
| `product` | string | yes | One of `Grok Build`, `Grok Bot`, `Grok` |
| `title` | string | no | Optional short headline for the change |
| `summary` | string | yes | One-sentence summary in plain English |
| `source_url` | string | yes | Link to the public post or changelog entry the change came from |

Example of the planned format (placeholder values, not a real change):

```json
[
  {
    "date": "YYYY-MM-DD",
    "product": "Grok Build",
    "title": "Short headline",
    "summary": "One-sentence summary of the change.",
    "source_url": "https://example.com/source"
  }
]
```

## Rules

- Every item must link to a public source.
- Never invent a change; if a source is unclear, skip it.
- No duplicates.
