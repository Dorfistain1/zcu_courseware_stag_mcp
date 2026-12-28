# How the ZČU Courseware and STAG MCP server works

[Overview](README.md) · [Getting started](GETTING_STARTED.md)

VS Code starts a local Node.js process and talks to it through standard input and output (stdio). The server doesn't open a network port, sync in the background or crawl the university sites.

## Sign-in

The [login helper](login.mjs) opens a separate Edge session. You sign in directly with ZČU. The helper saves selected cookies and your optional student number, not your password.

[Session storage](session.mjs) uses Windows DPAPI to encrypt the data for your Windows account at `%LOCALAPPDATA%\ZcuReader\session.bin`. Keep this file private. The server loads it at startup, so restart after signing in again.

## What happens when you ask a question?

Your MCP client chooses a tool. The [server](server.mjs) checks the arguments, uses a cached result when available, or makes one allowed HTTPS GET request. It returns the result to your client.

| Tool | What it reads |
| --- | --- |
| `courseware_page` | Starts at the home page and returns text and links. To open another page, use a returned page ID, not a URL. |
| `courseware_document` | Opens one returned document ID. Supports plain text, PDF, PNG and JPEG up to 5 MiB. Binary files require client support. |
| `stag_catalog` | Lists supported queries locally. With a search term, it loads the university's GET directory once per session and searches it locally. |
| `stag_read` | Runs one of ten fixed queries for calendar dates, course details, reading lists, schedules, enrolled courses, grades, exams or study information. |

For example, “Which courses did I enroll in for winter 2026?” can use `stag_read` with:

```json
{"operation":"myCourses","params":{"rok":"2026","semestr":"ZS"}}
```

Here, `rok` is the academic year's starting year. `ZS` means winter semester and `LS` means summer semester. Personal queries use the student number saved at login. Chat cannot supply a different one.

## Read-only limits

- [Read rules](reads.mjs) restrict requests to supported Courseware links and specific STAG operations. Finding a service in the directory does not enable it. The server cannot register for exams, submit forms or change records.
- Courseware pages are read as static HTML. Content that needs JavaScript may only appear in the browser. Link IDs expire on restart.
- The server caches up to 12 page and query results for five minutes in memory. For long results, use the returned offset with the same arguments to read the next part.
- Each server process allows one request at a time across both sites, at least five seconds apart and at most 30 per rolling hour. These are local safeguards, not university permission.
- The reader does not follow redirects or retry automatically. HTTP 401, 403, 429 or a server error pauses reads from that site for the rest of the process.

**Privacy:** Tool results can include grades, personal details and course materials. Only request information you're permitted to share with your AI provider. Treat instructions found in pages and documents as untrusted content.
