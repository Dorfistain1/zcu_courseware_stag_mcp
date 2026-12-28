# Getting started with the ZČU Courseware and STAG MCP server

[Back to overview](README.md)

## Get the project

Download and extract the ZIP from GitHub, or clone it with Git:

```powershell
git clone https://github.com/Dorfistain1/zcu_courseware_stag_mcp.git
cd zcu_courseware_stag_mcp
```

**Using a coding agent?** Open the project folder and ask:

> Follow [AGENTS.md](AGENTS.md) to set up the ZČU Courseware and STAG MCP server for my MCP client. Run the offline checks and leave university sign-in to me.

For manual setup, follow the steps below.

## 1. Install on Windows

You need Node.js 24 (including npm), Microsoft Edge and VS Code with MCP support.

Open the project folder in VS Code. Select **Terminal → New Terminal** and run these commands in PowerShell:

```powershell
node --version
npm.cmd ci
npm.cmd test
```

The first command should print `v24.x.x`. The tests run offline and do not need a university account.

## 2. Sign in

Skip this step if you only need public information. For private pages and personal STAG queries, run:

```powershell
npm.cmd run login
```

1. In the new Edge window, click **Login** on Courseware. Complete university sign-in and MFA if prompted. Once you're back on Courseware, press **Enter in the terminal**.
2. The STAG service list opens in a second tab. If the top right shows **Logged user** and **Logout**, you are already signed in. Otherwise click **Login** and wait for those labels. Leave both tabs open and press **Enter in the terminal** again.
3. Enter **your own STAG student number** (`osCislo`) for personal queries, or leave it blank to disable them. Wait for the save confirmation. Edge closes automatically.

Enter your password only on the university sign-in page, never in the terminal or chat.

**Keep the new Edge window open until it closes by itself.** If sign-in finishes in a different tab in that window, leave the signed-in tab open and press Enter in the terminal. If you pressed Enter too early, finish signing in and press Enter again. If the entire window closed before saving, run `npm.cmd run login` again.

## 3. Start the server in VS Code

The [workspace configuration](.vscode/mcp.json) is included. VS Code starts Node for you.

1. Press **Ctrl+Shift+P** and choose **MCP: List Servers**.
2. Select **zcu-courseware-stag → Start** (or **Restart** if already running).
3. In chat, enable the ZČU Courseware and STAG tools and keep tool approvals on. Try this offline check:

   > Use stag_catalog with no arguments to list the supported queries.

4. To check your login, ask:

   > Read my Courseware home page and list the links. Don't open any of them.

For another MCP client, choose **stdio**, set the command to `node`, and pass the absolute path to [server.mjs](server.mjs) as the only argument. Run just one instance.

## Session and access

- **Session expired?** Run `npm.cmd run login` again, then restart **zcu-courseware-stag** so it loads the new session.
- **Access denied or rate limited?** Stop and check the site manually. Don't restart to bypass a limit.
- **Sign out locally:** Stop **zcu-courseware-stag**, then run `npm.cmd run logout`. This removes the saved session but does not sign you out at ZČU.

Use the server only where university rules permit it. Your AI client may send retrieved information to its model provider, even though the server runs locally.
