"""Render the Case Diary security review and Context7 field guide offline."""

import json
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph


ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
OUT = ROOT / "docs" / "reports"
W, H = A4
M = 43
WIDTH = W - 2 * M
FOREST = "#123B32"
INK = "#172E28"
MUTED = "#485F55"
GOLD = "#967332"
LINE = "#CDD8CF"
SAGE = "#EAF2ED"
CREAM = "#F8F3E7"
PAPER = "#FDFCF9"


def display_date(iso):
    value = date.fromisoformat(iso)
    return f"{value.day} {value:%B %Y}"


def hyperlink(label, url):
    return f'<a href={quoteattr(url)} color="#185C4C"><u>{escape(label)}</u></a>'


class Guide:
    def __init__(self, path, title, history):
        if len(history) < 2 or any(
            a["date"] <= b["date"] for a, b in zip(history, history[1:])
        ):
            raise ValueError(f"{title} needs dated updates in newest-first order")
        self.history = history
        self.title = title
        self.sheet = Canvas(str(path), pagesize=A4, invariant=True, pageCompression=1)
        self.sheet.setTitle(title + " | Case Diary")
        self.sheet.setAuthor("Case Diary")
        self.page_number = 0

    def rule(self, left, top, right, color=LINE):
        c = self.sheet
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(0.7)
        c.line(left, H - top, right, H - top)

    def box(self, left, top, width, height, color):
        self.sheet.setFillColor(HexColor(color))
        self.sheet.rect(left, H - top - height, width, height, fill=1, stroke=0)

    def text(self, left, top, width, content, *, size=11, leading=15, font="Helvetica",
             color=INK, markup=False):
        style = ParagraphStyle(
            "body", fontName=font, fontSize=size, leading=leading, textColor=HexColor(color),
            alignment=TA_LEFT, splitLongWords=False,
        )
        paragraph = Paragraph(content if markup else escape(content), style)
        _, height = paragraph.wrap(width, H)
        paragraph.drawOn(self.sheet, left, H - top - height)
        return top + height

    def page(self, label, heading, intro):
        self.page_number += 1
        self.box(0, 0, W, H, PAPER)
        self.box(M, 27, 3, 19, GOLD)
        self.text(M + 10, 24, 130, "Case Diary", font="Times-Bold", size=17, leading=20,
                  color=FOREST)
        c = self.sheet
        c.setFillColor(HexColor(MUTED))
        c.setFont("Helvetica", 9)
        c.drawRightString(W - M, H - 41, self.title + "   /   Developer handoff")
        self.rule(M, 55, W - M)
        self.text(M, 76, WIDTH, label.upper(), font="Helvetica-Bold", size=9, leading=12,
                  color=GOLD)
        top = self.text(M, 98, WIDTH, heading, font="Times-Bold", size=32, leading=35,
                        color=FOREST)
        top = self.text(M, top + 10, WIDTH, intro, size=12, leading=17, color=MUTED)
        return top + 22

    def row(self, top, name, body, *, markup=False):
        self.rule(M, top, W - M)
        left = self.text(M, top + 11, 121, name, font="Helvetica-Bold", size=11, leading=15,
                         color=FOREST)
        right = self.text(M + 137, top + 11, WIDTH - 137, body, size=10.6, leading=15,
                          markup=markup)
        return max(left, right) + 13

    def heading(self, top, title):
        return self.text(M, top, WIDTH, title, font="Times-Bold", size=19, leading=23,
                         color=FOREST) + 8

    def paragraph(self, top, value, *, markup=False):
        return self.text(M, top, WIDTH, value, size=11, leading=16, markup=markup) + 12

    def history_blocks(self, top):
        for (title, tint), entry in zip([("New update", SAGE), ("Previous update", CREAM)],
                                         self.history[:2]):
            top += 5
            self.box(M, top, WIDTH, 27, tint)
            self.text(M + 10, top + 5, 170, title, font="Helvetica-Bold", size=12, leading=15,
                      color=FOREST)
            self.sheet.setFont("Helvetica", 9)
            self.sheet.setFillColor(HexColor(MUTED))
            self.sheet.drawRightString(W - M - 10, H - top - 17, display_date(entry["date"]))
            top += 35
            for entry_text in entry["entries"]:
                self.box(M + 4, top + 6, 4, 4, GOLD)
                top = self.text(M + 16, top, WIDTH - 22, entry_text, size=10.7,
                                leading=15) + 7
        return top

    def steps(self, top, pairs):
        width = WIDTH / len(pairs)
        self.box(M, top, WIDTH, 61, FOREST)
        for i, (title, caption) in enumerate(pairs):
            left = M + i * width
            if i:
                self.box(left, top + 10, 0.6, 41, "#547264")
            self.text(left + 12, top + 9, width - 19, title, font="Helvetica-Bold",
                      color="#F8F6EE", size=12, leading=15)
            self.text(left + 12, top + 31, width - 18, caption, color="#DFE7DF",
                      size=9.2, leading=12)
        return top + 75

    def finish(self, top):
        if top > H - 62:
            raise ValueError(f"{self.title}, page {self.page_number} runs into the footer ({top:.1f})")
        c = self.sheet
        self.rule(M, H - 41, W - M)
        c.setFont("Helvetica", 8.5)
        c.setFillColor(HexColor(MUTED))
        c.drawString(M, 25, "Engineering reference     /     " + display_date(self.history[0]["date"]))
        c.drawRightString(W - M, 25, f"{self.page_number} / 3")
        c.showPage()

    def save(self):
        if self.page_number != 3:
            raise ValueError("Check reference page numbers before changing the page count")
        self.sheet.save()


def security_report(history, output):
    g = Guide(output / "Case-Diary-Security-Review.pdf", "Security review", history)
    y = g.page("Security engineering", "Security review",
               "Which protections run in the browser today, what the database already enforces, "
               "and what must happen before the first real client file is accepted.")
    y = g.steps(y, [("Browser demo", "Sample records on device"),
                    ("Review tools", "Local source and test checks"),
                    ("Backend design", "SQL policies and constraints")])
    y = g.history_blocks(y)
    y = g.heading(y + 12, "Where the trust boundary sits")
    y = g.paragraph(y, "The Advocate demo and its legacy recovery archive belong to one browser origin. "
                    "Anyone with access to that browser profile can read local data. "
                    "A production API must establish identity, membership and case access "
                    "for each request; local demo sign-in provides no real authentication.")
    g.finish(y)

    y = g.page("Review evidence", "Findings and controls",
               "These checks cover the shipped demo and the checked-in deployment policy. "
               "The code review and the browser protections have separate responsibilities.")
    y = g.heading(y, "Current controls")
    y = g.row(y, "Document previews", "New "
              "uploads check the declared type against the filename. Opening a file also checks "
              "its Blob type and, for PDF, PNG and JPEG, its signature bytes. Ambiguous records "
              "stay downloadable. This check cannot establish that a document is malware-free.")
    y = g.row(y, "Browser headers", "The Vercel policy restricts scripts and connections to the "
              "app's own origin, prevents framing and sets nosniff. Desktop and mobile Chromium "
              "loaded /signin and /documents under these headers on the local production preview. "
              "Verify the same responses on the hosted domain after deployment.")
    y = g.row(y, "VibeSec review", "The local profile adapts BehiSecc's VibeSec secure-coding "
              "skill to this project's code paths. Ask the coding assistant to apply the profile "
              "to a change and report the affected boundary, source evidence and verifying test.")
    y = g.heading(y + 12, "Repeat the evidence")
    y = g.row(y, "Policy checks", "Run npm run security:check. It checks frontend source for raw "
              "HTML, unsafe frames, server-only imports and recognizable credential markers, "
              "then verifies the deployment headers. Diagnostics identify the source location.")
    y = g.row(y, "Dependency audit", "The TypeScript lint parser used minimatch 10.2.6. A scoped "
              "override installs patched 11.0.1 for that parser. Lint and a matcher check passed. "
              "The full npm audit returned zero known advisories on 9 November 2026.")
    y = g.row(y, "UI and SQL", "Run npm test and npm run test:e2e for browser behavior. "
              "The previous six migrations passed 42 PostgreSQL tests. On 1 December, "
              "Windows Application Control blocked plpgsql.dll before SQL tests ran. "
              "Migrations 0007-0008 still require execution verification on an approved host.")
    y = g.paragraph(y + 8, hyperlink("Dependency advisory", "https://github.com/advisories/GHSA-g3hv-75wg-m249") +
                    "  /  " + hyperlink("VibeSec revision", "https://github.com/BehiSecc/VibeSec-Skill/tree/0590993b35ad51961f65a4d01cf1196dfead05bb") +
                    "  /  " + hyperlink("Vercel header configuration", "https://vercel.com/docs/project-configuration/vercel-json#headers") +
                    "  /  " + hyperlink("PostgreSQL row policies", "https://www.postgresql.org/docs/17/ddl-rowsecurity.html"),
                    markup=True)
    g.finish(y)

    y = g.page("Backend handoff", "Before accepting real case files",
               "Use a synthetic case and two test workspaces to demonstrate each boundary "
               "in the first hosted integration.")
    y = g.row(y, "Identity and tenant", "The trusted API verifies the login and maps its subject to "
              "an active application user. Set the actor and workspace inside one transaction on "
              "one pooled connection. Staff seats include the owner. Client messages require consented "
              "external recipients, not staff accounts. A caller from another chamber should see only explicitly "
              "shared records, with internal notes and private contact details withheld.")
    y = g.row(y, "Object access", "Keep document bytes in private storage. Record the object "
              "version and scan result. Authorize a short-lived download only after checking "
              "membership or sharing rights, classification and clean scan status. Verify denial "
              "after revocation and while the object is pending inspection.")
    y = g.row(y, "Database roles", "On a disposable Supabase project, verify the migration login "
              "can create the required roles and extension and assume the schema owner. Give "
              "requests and workers separate runtime roles. Keep database URLs, service keys "
              "and payment secrets in server-only configuration.")
    y = g.row(y, "Recovery and holds", "Restore a separate copy of database records and private "
              "objects. Reconcile version hashes, audit history and active holds. Record the "
              "recovery time and the most recent recoverable change before promising either to customers.")
    y = g.heading(y + 14, "How to update the review")
    y = g.paragraph(y, "When a feature changes who can read, share or download a case, update the "
                    "matching control and regression test. Add a dated entry at the top of the security "
                    "history in tooling/reports/guide_updates.json, revise the finding, and rebuild "
                    "the reports. Keep the previous review entry for comparison.")
    g.finish(y)
    g.save()


def context7_report(history, versions, output):
    g = Guide(output / "Case-Diary-Context7-Guide.pdf", "Context7 guide", history)
    y = g.page("Library documentation", "Context7 for Case Diary",
               "Use the library version this project ships to ask a focused question, then "
               "check the answer against a real route, a test or a database constraint.")
    y = g.steps(y, [("Identify", "Read the lockfile"), ("Resolve", "Match the publisher"),
                    ("Query", "Name the version"), ("Verify", "Run the local check")])
    y = g.history_blocks(y)
    y = g.heading(y + 12, "Start a lookup in VS Code")
    y = g.paragraph(y, "Open the folder containing package.json. In the Command Palette choose "
                    "MCP: List Servers, select context7 and start it. The project configuration "
                    "points to Upstash's documentation service at mcp.context7.com/mcp. If an "
                    "account credential is required by your client or quota, use its private "
                    "credential configuration.")
    y = g.paragraph(y, hyperlink("Upstash setup and tool reference", "https://github.com/upstash/context7") +
                    "  /  " + hyperlink("VS Code MCP servers", "https://code.visualstudio.com/docs/agent-customization/mcp-servers"),
                    markup=True)
    g.finish(y)

    y = g.page("Worked example", "Follow a Vite question",
               "Suppose you are connecting authentication to the React interface and need to "
               "know which Vite environment variables become public.")
    vite = versions["vite"]
    y = g.row(y, "Choose the version", f"The lockfile records Vite {vite}. Start with libraryName "
              f"'Vite' and the public question 'In Vite {vite}, which environment variables become "
              "visible to client code in a production build?'")
    y = g.row(y, "Resolve the library", "Call resolve-library-id with the library name and question. "
              "Select the Vite project's documentation from its source and available versions. "
              "Use the exact library ID returned by the tool.")
    y = g.row(y, "Read the guidance", "Pass that ID and the versioned question to query-docs. "
              "Check the cited upstream page for the Vite 6 line when the result is indexed "
              "only at a broader version.")
    y = g.row(y, "Apply it here", "Vite exposes VITE_-prefixed values in the client bundle by "
              "default. Keep DATABASE_URL and privileged Supabase keys in the future trusted "
              "API. This demo's React store reads IndexedDB and needs no database key.")
    y = g.heading(y + 12, "What goes into a remote query")
    y = g.paragraph(y, "Send the public library name, version and a minimal technical question. "
                    "Keep case narratives, names, proof documents, access tokens, connection "
                    "strings and browser traces on the device. A generic example is sufficient "
                    "for this lookup.")
    y = g.heading(y + 4, "Repeat the verified lookup")
    y = g.paragraph(y, "Run npm run mcp:check:docs with internet access. The check asks how "
                    "vite preview serves a production build, resolves /vitejs/vite and checks "
                    "that the retrieved documentation covers that command. The environment-variable "
                    "example above uses the upstream Vite 6 manual.")
    y = g.paragraph(y, hyperlink("Vite 6 environment variables", "https://v6.vite.dev/guide/env-and-mode") +
                    "  /  " + hyperlink("Context7 client setup", "https://context7.com/docs/resources/all-clients"),
                    markup=True)
    g.finish(y)

    y = g.page("Implementation references", "Connect the answer to a test",
               "Use these questions when a frontend change reaches state, translations, browser "
               "navigation or tenant data. Versions below come from this checkout.")
    y = g.row(y, "React " + versions["react"], "How should useSyncExternalStore cache a selected "
              "snapshot? Check src/state/selection.ts and the store tests. An edit to a task should "
              "preserve the cases selection when no case changed.")
    y = g.row(y, "i18next " + versions["i18next"], "How does a missing lazy namespace recover? "
              "Exercise the Bangla catalog failure, retry and draft-preservation scenarios in "
              "src/i18n/catalogRecovery.test.tsx and src/i18n/switching.test.tsx.")
    y = g.row(y, "Playwright " + versions["playwright"], "How do I wait for a lazy route and capture "
              "a failed asset request? Use the local MCP session to inspect the route, then put the "
              "repeatable assertion in tests/e2e. Run npm run test:e2e on desktop and mobile Chromium.")
    y = g.row(y, "PostgreSQL 17+", "How do transaction-local settings behave with a reused pooled "
              "connection? Check database/README.md and run npm run test:db. For Supabase Auth, "
              "the trusted API must map a verified login to app.users before setting the actor "
              "and workspace expected by these SQL policies.")
    y = g.heading(y + 12, "When a dependency changes")
    y = g.paragraph(y, "Use the new lockfile version, rerun the relevant lookup and local test, "
                    "then record the source and result in a dated Context7 entry in "
                    "tooling/reports/guide_updates.json. Rebuild the PDFs so the previous entry "
                    "stays visible alongside the change.")
    y = g.paragraph(y, hyperlink("React external stores", "https://react.dev/reference/react/useSyncExternalStore") +
                    "  /  " + hyperlink("Playwright MCP", "https://playwright.dev/docs/getting-started-mcp") +
                    "  /  " + hyperlink("PostgreSQL SET", "https://www.postgresql.org/docs/17/sql-set.html"), markup=True)
    g.finish(y)
    g.save()


def render(output=OUT):
    output.mkdir(parents=True, exist_ok=True)
    history = json.loads((HERE / "guide_updates.json").read_text(encoding="utf-8"))
    packages = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))["packages"]
    versions = {name: packages[f"node_modules/{name}"]["version"]
                for name in ("vite", "react", "i18next", "playwright")}
    security_report(history["security"], output)
    context7_report(history["context7"], versions, output)


if __name__ == "__main__":
    render()
