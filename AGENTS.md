# Setting up ZČU Courseware and STAG MCP server for a user

Use [Getting started](GETTING_STARTED.md) for the Windows setup commands and sign-in prompts. Run commands from the repository root.

1. **Check prerequisites.** Verify Node.js 24 and npm are available. Private access also needs Microsoft Edge and an interactive Windows desktop. If those are missing, complete the offline checks you can and report the missing prerequisite.
2. **Install and test.** On a fresh checkout, run `npm.cmd ci`, then `npm.cmd test`. The tests include an offline MCP handshake. Fix any local startup errors before asking the user to sign in.
3. **Configure one client.** For VS Code, use the existing [workspace configuration](.vscode/mcp.json). For another client, merge a single `zcu-courseware-stag` stdio entry into its existing configuration, preserving other servers. Use `node` and the absolute path to [server.mjs](server.mjs) as one argument, even when it contains spaces. Let the client start the process.
4. **Leave authentication to the user.** Skip login for public access. For private access, guide the user through [the sign-in steps](GETTING_STARTED.md#2-sign-in) in their own terminal and Edge window. Ask only whether the save confirmation appeared. Never request credentials, MFA codes, student numbers, cookies or session files in chat.
5. **Verify the client.** Start or restart `zcu-courseware-stag` in the client. Call `stag_catalog` with `{}` (no search). A list of operations confirms the connection, not a valid login. If the client is unavailable, report the offline test result separately and give the remaining client step.

Only read university data when the user asks. For a requested login check, read the Courseware home page once and report whether it shows a login prompt. This does not verify STAG access. Do not fetch grades as a setup test, crawl links or retry denied requests. See [access limits](HOW_IT_WORKS.md#read-only-limits).
