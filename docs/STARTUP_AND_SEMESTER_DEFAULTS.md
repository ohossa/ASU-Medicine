# Startup and semester defaults

[YearModules](../src/pages/YearModules.tsx) selects a valid `?semester=` from the current year’s catalog. If omitted or invalid, the first available semester opens. Keep explicit Semester 2 navigation and switching intact. The module filter applies within the selected semester.

[PortalEntry](../src/PortalEntry.tsx) loads public pages separately from the study app. [LoadingScreen](../src/app/components/LoadingScreen.tsx) shows a status label during loading. [RouteDataGate](../src/app/loading/RouteDataGate.tsx) handles module readiness, practical data and retry. Do not tie navigation to a decorative animation.

[useAcademicYear](../src/app/preferences/useAcademicYear.ts) reads the account’s cached year, shares pending cloud reads and reuses identical recent reads for 60 seconds. A late reply must preserve a newer save. Errors keep the account cache and expose retry. [App](../src/app/App.tsx) handles year selection and dismissal fallbacks. Distinguish a local fallback from a confirmed cloud preference.

Check [semester behavior](../src/pages/YearModules.test.tsx), [account preference races](../src/app/preferences/useAcademicYear.test.ts), [route loading](../src/app/loading/RouteDataGate.test.tsx) and [public entry](../src/PortalEntry.test.tsx) in the current checkout.
