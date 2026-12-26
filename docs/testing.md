# Testing

| Level      | What it covers                                                                              | Where                |
| ---------- | ------------------------------------------------------------------------------------------- | -------------------- |
| Domain     | Formulas, rounding, local months, planner cases, validation messages, backups               | Jest                 |
| Components | Forms, retry after a failed save, haptics, date picker, empty states                        | Testing Library      |
| Repository | Migrations, rollback, paging, equal results from SQL and memory                             | Jest + `node:sqlite` |
| End to end | Add a charge, restart the app and find it again; planner errors; demo leaves no data behind | Maestro, Android     |

Repository tests run the production SQL through a small adapter for the Expo interface. They need Node 22.13+ and do not replace a check of native SQLite, which the Android flow covers.

Jest and the iOS bundle export do not prove that the app works on an iPhone. That is checked by hand.

## iPhone checklist

Run through this list before a release, using Expo Go or a development build. Export a backup first.

1. Set up a car without a battery level, then update the battery from Home.
2. Add a free charge, a paid one with a decimal comma and one in an earlier month. Edit one and delete one.
3. Check that charges do not change the battery level.
4. Close the app completely and reopen it. All data must still be there.
5. Export to Files, change something, then import the backup. Also try an invalid file: nothing may change.
6. Enter the demo, change data, leave, and check that personal data is untouched.
7. Turn on airplane mode after the app has loaded and repeat a few steps.
8. Pick a date and time. Future days must be disabled and the calendar must be dark.
9. In the planner, save a tariff and set a reminder. It must arrive with the app closed. Then refuse the permission and check the message.
10. In a development build, open the demo with 10,000 sessions and scroll the whole journal.
11. Compare the success and error vibrations, then turn on Reduce Motion: bars must show their final value at once.
12. Repeat the main screens with VoiceOver and with large text.
