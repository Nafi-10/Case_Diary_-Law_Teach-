# Case Diary development tools

- For browser debugging, start the project and use the configured Playwright MCP with sample data. Inspect the page, console and failed requests. Capture a repeatable failure in the component or end-to-end suite when appropriate. See [the MCP guide](tooling/mcp/README.md).
- For security reviews and changes involving files, sharing, identity, exports, storage or database access, use [the project's VibeSec review instructions](.github/skills/vibesec/SKILL.md). Run `npm run security:check` and the tests for the affected boundary.
- When a change depends on a library API, read its installed version from `package-lock.json`. Context7 can look up the public upstream documentation. Use generic technical questions and verify the result against local code and tests.
- When an accepted UI change alters the data model, add a numbered SQL migration and update the ERD catalog. Record the dated change, regenerate the architecture and reference PDFs, and run the database tests. The [report maintenance guide](tooling/reports/README.md) lists the sources and commands.
