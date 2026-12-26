# 2. Store money and energy as integers

**Context.** Decimal numbers such as `1.005` have no exact binary form, so rounding and adding them as floating-point values can be off by a unit.

**Decision.** Costs are integer bani (1 RON = 100 bani) and energy is integer Wh. Prices are integer bani per MWh, which stores five decimals of RON/kWh exactly. Text typed by the user is converted digit by digit to these units, without going through a rounded decimal.

**Consequences.**

- Monthly totals are exact, in SQL and in JavaScript.
- Values are formatted only when shown.
- Validation errors must be translated back to the words used in the form, because the stored names and units mean nothing to a user (`src/domain/validation.ts`).
