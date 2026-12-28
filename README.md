# ZČU Courseware and STAG MCP server

Ask your AI assistant about ZČU courses, study materials and your own timetable. This unofficial, read-only MCP server runs locally on Windows and connects to [Courseware](https://courseware.zcu.cz/portal/studium/courseware) and [IS/STAG](https://stag-ws.zcu.cz/ws/web?addr=all&pp_locale=en&pp_page=serviceList&pp_reqType=render&selectedTyp=REST).

## What can it do?

| Ask about | Example |
| --- | --- |
| Courseware pages and announcements | “What assignments are listed on this course page?” |
| Linked PDFs, images and text files up to 5 MiB | “Summarize the lecture notes and make five practice questions.” |
| STAG course requirements, credits and reading lists | “What do I need to pass this course?” |
| Course timetables and the academic calendar | “When does the winter exam period start?” |
| Your enrolled courses, timetable and study details | “Which classes do I have on Monday?” |
| Your grades and exam dates | “Which exam dates does STAG show for me?” |

Public information works without signing in. Private Courseware pages require a university login. Personal STAG queries also require your own student number during setup.

**[Get started →](GETTING_STARTED.md)** Install the server, sign in and connect VS Code or another MCP client. The guide includes a prompt for agent-assisted setup.

## Access and privacy

The server cannot enroll you in courses, register you for exams or submit assignments. It reads one item at a time, without background crawling or automatic retries. Each server process allows up to 30 university requests per hour, at least five seconds apart.

Your MCP client may send results to its AI provider. Only request data you are permitted to share, and follow university access rules.

[How it works](HOW_IT_WORKS.md) covers the four tools, session storage and limits.
