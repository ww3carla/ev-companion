# 1. Keep data on the device, behind a repository

**Context.** The app records personal habits and costs. It should work in an underground garage without a signal, and demo data must never mix with personal data.

**Decision.** Personal data lives in SQLite on the phone. Screens talk to a `Repository` interface with two implementations: SQLite for personal data and an in-memory one for the demo.

**Consequences.**

- No account, server or sign-in to build and secure.
- Leaving the demo leaves nothing behind, because it never touches the database.
- The same behaviour exists twice. A test runs 500 sessions through both implementations and requires equal results.
- There is no sync between devices. JSON export and import cover moving to a new phone.
