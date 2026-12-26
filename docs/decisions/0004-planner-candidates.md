# 4. Check only the start times that can be cheapest

**Context.** The planner looks for the cheapest single charge that ends before departure. Prices can change during the night. Trying every minute works, but does far more than needed.

**Decision.** With constant power, the cost of a charge changes linearly as its start moves, until its start or its end crosses a price change. The minimum of such a function is always at an edge. The planner therefore checks only:

- starting now;
- the latest start that still ends on time;
- every start or end that falls exactly on a price change.

Equal costs go to the earliest start, which leaves time if the car charges more slowly than expected.

**Consequences.**

- A handful of exact calculations, easy to test and explain.
- Price windows are built from local midnight of each day, so 22:00–07:00 follows the clock when daylight saving time changes.
- The model ignores the car's charging curve, weekend tariffs and charging in several blocks. Charging losses are a fixed 10%.
