# 3. Let SQL filter, total and page the history

**Context.** Version 1.0 stored each record as a JSON document. After every save it read all sessions again, then sorted and added them up in JavaScript. The journal rendered every card at once.

**Decision.** Sessions have real columns and an index on `(date_ms, id)`. Each screen asks the repository only for what it shows:

- monthly totals and the six-month chart are computed in SQL, using the start and end of each local month so the index can be used;
- the journal loads pages of 30 with keyset pagination, `(date_ms, id) < (?, ?)`, so later pages cost the same as the first;
- the list renders only the rows near the visible part of the screen.

**Consequences.** The migration from JSON documents has to be safe. It validates all old data before changing anything, and one invalid row leaves the old database untouched.

## Benchmark

`npm run bench` compares both approaches on the same data. "Before" reproduces the old read-everything flow on the new tables. Read times are medians of 9 runs; the import runs once.

| Sessions | Full import | Before: read all + JavaScript | After: SQL queries |
| -------: | ----------: | ----------------------------: | -----------------: |
|    1,000 |       39 ms |                         28 ms |             1.0 ms |
|   10,000 |      300 ms |                        274 ms |             1.4 ms |
|   50,000 |      1.54 s |                        1.39 s |             3.6 ms |

Measured on 26 December 2026 on a Windows PC, with Node's in-memory SQLite. The numbers show how much work was removed, not how fast the app is on a phone. Times vary between runs.
