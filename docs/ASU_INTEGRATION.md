# University access

The account menu opens the university's own destinations. The portal never needs a student's ASU password. The [faculty guide](https://med.asu.edu.eg/home/en/eguide/) distinguishes the teaching platform from UMS registration and results.

## What direct sync needs

- Confirm which Moodle instance each cohort uses. Ask the faculty e-learning team listed in the [student guide, page 10](https://med.asu.edu.eg/home/wp-content/uploads/2026/11/Student-Guide-2026.pdf#page=10) for an approved client, test course, permitted functions and a consent flow. [Moodle web services](https://docs.moodle.org/en/Using_web_services) require administrator configuration. Public links establish no such access.
- A first read-only integration could import a student-selected [calendar export](https://docs.moodle.org/en/Using_Calendar) if available. Treat subscription links as secrets. [LTI](https://docs.moodle.org/en/External_tool_settings) can launch a course tool when configured by the institution. Neither establishes access to UMS grades.
- Before connecting accounts, define stable course and event identifiers, enrollment changes, Cairo time, last successful sync, retries, deletion and disconnect. Use a test tenant and disposable records to verify authorization, account switching and consent revocation. Keep university data separate from practice history and XP.
- UMS needs its own documented, authorized interface. No screen scraping, borrowed cookies, password collection, or implicit account linking. No live data exchange is enabled in the local preview.
