"""Build the Case Diary database handoff. Run with --check for offline source validation."""

import argparse
import re
import sys
from io import BytesIO
from itertools import combinations
from pathlib import Path

from database_catalog import load_catalog, require


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "docs" / "reports" / "Case-Diary-Database-Architecture.pdf"
RELEASE_DATE = "1 December 2026"
DOMAINS = ("Identity", "Casework", "Operations")

# A panel names an existing parent and selected children. For two FKs between
# the same tables, the second item names the local role column to disambiguate.
MAPS = [
    ("Identity and tenancy", "Identity",
     "A user is a global identity. Each membership gives that person a role and a case scope in one workspace.",
     [
         ("Private profile records", "users", ["user_preferences", "advocate_profiles", "profile_assets"]),
         ("Workspace membership and capacity", "workspaces", ["workspace_memberships", "invitations", "workspace_entitlements"]),
         ("People behind workspace actions", "users", ["workspaces", "workspace_memberships", "invitations"]),
         ("Court names and case selection", "courts", ["court_translations", "cases"]),
     ],
     "Tenant key", "The membership key is (workspace_id, user_id). A person can hold a different role in each workspace. User preferences are shared across that person's memberships."),
    ("The case file", "Casework",
     "One workspace owns each case. The case key follows the record into hearings, participant snapshots and classified notes.",
     [
         ("Court record", "cases", ["hearings", "case_notes", "case_status_events"]),
         ("Optional case links", "cases", ["tasks", "reminders", "documents"]),
         ("Participant and private contact records", "parties", ["case_parties", "party_contacts"]),
         ("Private file metadata", "documents", ["document_versions"]),
     ],
     "Document access", "A document can belong to the workspace alone. Each file version belongs to one logical document and records a private object key, MIME type, byte count, SHA-256 digest and scan state."),
    ("Assignments and sharing", "Casework",
     "Assignments refer to members of the owning workspace. An external grant links the owned case to a specific member of another workspace.",
     [
         ("People and permissions on a case", "cases", ["case_parties", "case_assignments", "case_access_grants"]),
         ("Staff, assignees and external recipients", "workspace_memberships", ["case_assignments", "tasks", "case_access_grants"]),
         ("Case selection during onboarding", "invitations", ["invitation_cases"]),
         ("Personal reminders and deliveries", "workspace_memberships", ["reminders", "notification_deliveries"]),
     ],
     "External grant", "The grantee's workspace differs from the owning workspace. Both must be active Advocate workspaces. An unexpired, unrevoked grant controls view/edit, shared-content visibility and the separate download permission."),
    ("Plans, billing and retention", "Operations",
     "A stable plan has immutable versions. Effective workspace quotas and purchased subscriptions each select a plan version.",
     [
         ("Versioned pricing and allowances", "plans", ["plan_versions"]),
         ("Effective limits and purchase history", "plan_versions", ["workspace_entitlements", "subscriptions"]),
         ("Optional subscription on an invoice", "subscriptions", ["invoices"]),
         ("Scope of a hold or deletion request", "cases", ["legal_holds", "deletion_requests"]),
     ],
     "Lifecycle scope", "A null case_id makes a hold or deletion request workspace-wide. An active hold blocks guarded changes. Retention periods require an approved policy and deletion requires a controlled worker."),
    ("Delivery and audit", "Operations",
     "Case, hearing and reminder changes can enqueue work in the same database transaction. Workers handle external delivery after commit.",
     [
         ("Workspace event streams", "workspaces", ["payment_events", "outbox_events", "audit_events"]),
         ("Delivery and retention ownership", "workspaces", ["notification_deliveries", "retention_policies", "legal_holds"]),
         ("Notification source", "reminders", ["notification_deliveries"]),
         ("Audit and hold attribution", "users", ["audit_events", ("legal_holds", "placed_by"), ("legal_holds", "released_by")]),
     ],
     "Event references", "outbox_events.aggregate_id and audit_events.entity_id carry polymorphic identifiers. Their type/table fields tell the consumer how to interpret them. The database declares no foreign key on these two identifiers."),
]

# Each route has one owner in the integration map. The build fails when a new
# route or top-level record field needs editorial review.
UI_MAP = [
    ("Sign-in and onboarding", ["/signin", "/register", "/forgot-password", "/onboarding"],
     ["users", "workspaces", "workspace_memberships"],
     "Map the verified (auth_provider, auth_subject) pair to a user. Create the workspace, owner membership and Free entitlement in one transaction through app.create_workspace()."),
    ("Case entry and details", ["/cases", "/cases/new", "/cases/:id", "/cases/:id/edit"],
     ["cases", "parties", "case_parties", "courts", "court_translations", "hearings", "case_notes"],
     "Preserve the raw case number. Match court text to a curated ID, map party names to role-labeled snapshots, and classify notes. The form's duplicate-number check has no corresponding SQL uniqueness rule."),
    ("Shared cases and team", ["/shared", "/team"],
     ["workspace_memberships", "case_assignments", "case_access_grants", "invitations", "invitation_cases"],
     "The legacy /shared route redirects to /cases. Juniors use individual chamber memberships with scoped access. The owner uses one staff seat. Client message recipients need no staff login; external contacts require a future schema addition."),
    ("Calendar and reminders", ["/calendar", "/reminders"],
     ["hearings", "reminders", "notification_deliveries"],
     "Derive the next hearing from scheduled rows. Keep the court's local date, time and timezone. Convert a member's reminder date/time to an absolute scheduled_at instant."),
    ("Tasks", ["/tasks"], ["tasks", "workspace_memberships"],
     "Resolve the assignee name to a member UUID. Map done to status and completed_at. The workspace is required. The case and assignee are optional."),
    ("Documents", ["/documents"], ["documents", "document_versions"],
     "The demo persists Blobs in IndexedDB. A production upload would write to private storage, create version metadata and scan the bytes. Authorize a clean version before issuing a temporary download URL."),
    ("Dashboard and reports", ["/", "/reports"], ["cases", "hearings", "tasks", "case_assignments"],
     "The screens currently aggregate workspace records. The API should calculate status counts, hearing history and overdue work from rows visible to the actor, honoring filters and report permissions."),
    ("Profile and settings", ["/profile", "/settings"], ["users", "user_preferences", "advocate_profiles", "profile_assets", "workspaces"],
     "Move personal preferences to the user record set and workspace settings to their tenant. Proof and image filenames become private asset references. Verification and bonus eligibility require trusted decisions."),
    ("Pricing and billing", ["/pricing", "/billing"], ["plans", "plan_versions", "workspace_entitlements", "subscriptions", "invoices", "payment_events"],
     "Map displayed BDT prices to integer minor units. Staff limits include the owner: 1, 3, 5 or 10. Pro/Max v2 append new terms without rewriting purchases. A verified callback must govern paid status; demo choices remain local."),
    ("Public information and help", ["/welcome", "/privacy", "/terms", "/about", "/help"], [],
     "These informational routes use frontend content. No dedicated application table is required by the current screens."),
]

UI_FIELDS = {
    "CaseRecord": "id number party opposite court type status hearing time proceeding advocate filed notes updated shared history",
    "Hearing": "id date proceeding notes next author created",
    "Task": "id title caseId assignee due priority done",
    "Reminder": "id title caseId date time done",
    "DocumentRecord": "id name caseId category size date uploader file mime sample",
    "Member": "id name email role status scope",
    "Profile": "name email phone enrollment association location proof image bonusEligible verification",
    "WorkspaceData": "cases tasks reminders documents members profile name plan notificationPreferences activity",
}

PANEL_NOTES = {
    "Court names and case selection": "Each court can have one name per supported locale.",
    "Participant and private contact records": "A case participant retains a separate name snapshot.",
    "Private file metadata": "Version numbers are unique within a document.",
    "Case selection during onboarding": "Acceptance converts selected cases into member assignments.",
    "Personal reminders and deliveries": "A reminder owner and delivery recipient must each have a membership.",
    "Versioned pricing and allowances": "Five Advocate plans are active. Five retired plans retain historical references.",
    "Effective limits and purchase history": "A workspace can retain several historical subscriptions.",
    "Optional subscription on an invoice": "An invoice number is unique within its workspace.",
    "Scope of a hold or deletion request": "Releasing a hold records both the actor and the time.",
    "Notification source": "A delivery deduplication key is unique within its workspace.",
}


def panel_edges(catalog, parent, recipients):
    result = []
    for recipient in recipients:
        child, column = recipient if isinstance(recipient, tuple) else (recipient, None)
        matches = [edge for edge in catalog.edges if edge.child == child and edge.parent == parent
                   and (column is None or column in edge.local)]
        require(len(matches) == 1, f"Review the illustrated link from {parent} to {recipient}.")
        result.append(matches[0])
    return result


def validate_ui_and_maps(catalog, root):
    illustrated = set()
    for _, _, _, panels, _, _ in MAPS:
        for _, parent, children in panels:
            illustrated.add(parent)
            illustrated.update(e.child for e in panel_edges(catalog, parent, children))
    require(illustrated == set(catalog.tables), f"Review entity diagrams for {sorted(illustrated ^ set(catalog.tables))}.")
    routes = set()
    for kind in ("workspace", "public", "auth"):
        source = (root / "src" / "routing" / f"{kind}Routes.tsx").read_text(encoding="utf-8")
        paths = re.findall(r'\bpath="([^"]+)"', source)
        routes.update("/" + item for item in paths if item != "*")
        if re.search(r"<Route\s+index\b", source):
            routes.add("/")
    mapped = [route for _, group, _, _ in UI_MAP for route in group]
    require(len(set(mapped)) == len(mapped), "A UI route has more than one owner in the report.")
    require(routes == set(mapped), f"Review database mapping for routes {sorted(routes ^ set(mapped))}.")
    for label, _, tables, _ in UI_MAP:
        require(set(tables) <= set(catalog.tables), f"Unknown table in the {label} mapping.")
    types = (root / "src" / "types.ts").read_text(encoding="utf-8")
    for name, expected in UI_FIELDS.items():
        result = re.search(r"export type " + name + r" = \{(.*?)^\};", types, re.M | re.S)
        require(result, f"Review the UI type {name}.")
        keys = re.findall(r"^  (\w+)\??:", result[1], re.M)
        require(set(keys) == set(expected.split()), f"Review database mapping for {name} fields {sorted(set(keys) ^ set(expected.split()))}.")
    return len(routes)


# A4 landscape. Distances in this report are points from the top of the sheet.
W, H = 841.889764, 595.275591
M = 37
INK = "#1D332D"
FOREST = "#153E34"
GREEN = "#28594A"
MUTED = "#485F54"
GOLD = "#806323"
LINE = "#C6D1C7"
PAPER = "#FAF8F1"
SAGE = "#EAF1E8"
CREAM = "#F4EFDE"
WHITE = "#FFFFFF"
SOFT = "#DCE8D9"
MONO = "Courier"
BOLD = "Helvetica-Bold"
SANS = "Helvetica"


class Drawing:
    def __init__(self, output, pages):
        from reportlab.pdfbase.pdfmetrics import stringWidth
        from reportlab.pdfgen.canvas import Canvas

        self.pdf = Canvas(output, pagesize=(W, H), invariant=1, pageCompression=1)
        self.pdf.setTitle("Case Diary | Database Architecture")
        self.pdf.setAuthor("Case Diary")
        self.pdf.setSubject("PostgreSQL entity relationships, UI mappings and backend handoff")
        self.pdf.setCreator("Case Diary report generator")
        self.measure = stringWidth
        self.pages = pages
        self.number = 0

    def color(self, hex_value, stroke=False):
        rgb = [int(hex_value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        (self.pdf.setStrokeColorRGB if stroke else self.pdf.setFillColorRGB)(*rgb)

    def box(self, x, y, w, h, fill, stroke=None, radius=0):
        self.color(fill)
        if stroke:
            self.color(stroke, True)
            self.pdf.setLineWidth(0.68)
        if radius:
            self.pdf.roundRect(x, H-y-h, w, h, radius, stroke=int(bool(stroke)), fill=1)
        else:
            self.pdf.rect(x, H-y-h, w, h, stroke=int(bool(stroke)), fill=1)

    def line(self, x1, y1, x2, y2, tone=LINE, weight=0.72):
        self.color(tone, True)
        self.pdf.setLineWidth(weight)
        self.pdf.line(x1, H-y1, x2, H-y2)

    def dot(self, x, y, radius=2, tone=GREEN):
        self.color(tone)
        self.pdf.circle(x, H-y, radius, stroke=0, fill=1)

    def text(self, x, top, text, size=11, font=SANS, tone=INK, align="left"):
        self.color(tone)
        self.pdf.setFont(font, size)
        draw = {"left": self.pdf.drawString, "right": self.pdf.drawRightString,
                "center": self.pdf.drawCentredString}[align]
        draw(x, H-top-size*0.76, text)

    def lines(self, content, width, size, font=SANS):
        words, result, current = content.split(), [], ""
        for word in words:
            if current and self.measure(current + " " + word, font, size) > width:
                result.append(current)
                current = word
            else:
                current = current + " " + word if current else word
            require(self.measure(current, font, size) <= width + 0.05, f"Text too wide for {width:.0f} pt: {current}")
        return result + ([current] if current else [])

    def paragraph(self, x, top, width, content, size=11, leading=15, tone=INK, font=SANS):
        for value in self.lines(content, width, size, font):
            self.text(x, top, value, size, font, tone)
            top += leading
        return top

    def start(self, section, title, description, bookmark):
        self.number += 1
        self.box(0, 0, W, H, PAPER)
        self.pdf.bookmarkPage(bookmark)
        self.pdf.addOutlineEntry(title, bookmark, 0, False)
        self.text(M, 21, "CASE DIARY", 10.6, BOLD, FOREST)
        self.text(W-M, 22, "DATABASE ARCHITECTURE     /     ENGINEERING HANDOFF", 8.3, BOLD, MUTED, "right")
        self.line(M, 40, W-M, 40)
        self.text(M, 53, section.upper(), 8.7, BOLD, GOLD)
        self.text(M, 69, title, 29, BOLD, FOREST)
        bottom = self.paragraph(M, 106, W-2*M, description, 11.7, 14.7, MUTED)
        require(bottom <= 138, "Page description overlaps its content.")

    def finish(self, section):
        self.line(M, 556, W-M, 556)
        self.text(M, 568, "CASE DIARY   /   " + section.upper(), 8.1, BOLD, MUTED)
        self.text(W/2, 568, RELEASE_DATE.upper(), 8.1, SANS, MUTED, "center")
        self.text(W-M, 567, f"{self.number:02d}  /  {self.pages:02d}", 9.0, BOLD, FOREST, "right")
        self.pdf.showPage()

    def note(self, y, label, body):
        self.box(M, y, W-2*M, 54, SAGE, radius=7)
        self.box(M, y+9, 3, 35, GREEN)
        self.text(M+14, y+10, label, 11.5, BOLD, FOREST)
        end = self.paragraph(M+14, y+26, W-2*M-28, body, 10.2, 12.8, INK)
        require(end <= y+54, f"Note is too long: {label}")


def cover(d, catalog, route_count, appendix_count):
    d.number += 1
    d.box(0, 0, W, H, PAPER)
    d.pdf.bookmarkPage("overview")
    d.pdf.addOutlineEntry("Database architecture", "overview", 0, False)
    d.box(0, 0, W, 202, FOREST)
    d.text(M, 25, "CASE DIARY", 13, BOLD, WHITE)
    d.text(W-M, 26, "ENGINEERING HANDOFF     /     " + RELEASE_DATE.upper(), 9, BOLD, SOFT, "right")
    d.line(M, 49, W-M, 49, "#547569")
    d.text(M, 68, "Database architecture", 43, BOLD, WHITE)
    d.paragraph(M, 121, 490, "How identities, cases and operational records fit together, and how the current screens would use them through a trusted API.", 14.5, 20, SOFT)
    d.text(W-M, 101, "POSTGRESQL", 10, BOLD, "#D8C486", "right")
    d.text(W-M, 120, "17+", 38, BOLD, WHITE, "right")
    d.text(W-M, 166, "SCHEMA TARGET", 8.5, BOLD, SOFT, "right")
    values = [(str(len(catalog.tables)), "Application tables"),
              (str(sum(len(t.columns) for t in catalog.tables.values())), "Columns"),
              (str(len(catalog.edges)), "Foreign keys"),
              (str(len(catalog.migrations)), "Ordered migrations")]
    cell = (W-2*M)/len(values)
    for i, (value, label) in enumerate(values):
        x = M + i*cell
        if i:
            d.line(x-11, 224, x-11, 268)
        d.text(x, 217, value, 30, BOLD, FOREST)
        d.text(x, 253, label, 10.8, SANS, MUTED)

    col_w = (W-2*M-14)/2
    for index, (label, date, content, fill) in enumerate([
        ("New update", RELEASE_DATE, f"Mapped {route_count} routes to the schema. Migrations 0007-0008 retire personal access and append staff-based plan terms. Historical records remain intact. Windows Application Control blocked native SQL tests; execute them before deployment. The demo still uses IndexedDB.", SAGE),
        ("Previous update", "9 November 2026", "Six migrations supplied tenant keys, forced row-level security, checked workflows and versioned plans. Local PostgreSQL 18.6 passed 42 tests. The data dictionary and offline diagrams described both historical product audiences. No backend was connected to the demo.", CREAM),
    ]):
        x = M+index*(col_w+14)
        d.box(x, 291, col_w, 147, fill, radius=8)
        d.text(x+15, 307, label, 18, BOLD, FOREST)
        d.text(x+15, 334, date.upper(), 8.5, BOLD, GOLD)
        end = d.paragraph(x+15, 352, col_w-29, content, 11.4, 15.3)
        require(end < 435, "Cover update text exceeds its panel.")
    d.text(M, 464, "Inside the handoff", 13.5, BOLD, FOREST)
    for x, label, dest, bookmark in [(M, "Entity diagrams", "02-06", "map-1"),
                                    (M+258, "UI and request flow", "07-09", "ui-1"),
                                    (M+512, "Keys and references", f"10-{9+appendix_count:02d}", "key-1")]:
        d.text(x, 492, dest, 11, BOLD, GOLD)
        d.text(x+49, 490, label, 12, BOLD, FOREST)
        d.pdf.linkRect("", bookmark, (x, H-507, x+242, H-483), relative=0, thickness=0)
    d.text(M, 527, "Source of record  /  database/migrations/*.sql     |     Interactive companion  /  database/ERD.html", 9.5, SANS, MUTED)
    d.finish("Overview")


def draw_map(d, catalog, data, index):
    title, domain, description, panels, note_label, note = data
    d.start("Entity relationships   /   " + domain, title, description, f"map-{index}")
    d.text(M, 130, "FOLLOW EACH BRANCH FROM THE PARENT KEY TO A CHILD FOREIGN KEY.", 8.0, BOLD, GREEN)
    d.text(W-M, 130, "Counts at right  =  parents per child  /  children per parent.     * = many.", 9, SANS, MUTED, "right")
    width = (W-2*M-12)/2
    for n, (purpose, parent, recipients) in enumerate(panels):
        x = M+(n%2)*(width+12)
        y = 151+(n//2)*163
        d.box(x, y, width, 152, WHITE, LINE, 6)
        d.text(x+13, y+9, purpose.upper(), 8, BOLD, GOLD)
        d.text(x+13, y+24, parent, 14.8, BOLD, FOREST)
        d.text(x+13, y+43, "PK   " + ", ".join(catalog.tables[parent].primary), 9.3, SANS, MUTED)
        group = panel_edges(catalog, parent, recipients)
        # Labels inside each branch are intentionally tied to the local tuple,
        # including the tenant key when it participates in the actual constraint.
        ys = [y+63+i*29 for i in range(len(group))]
        d.line(x+17, y+55, x+17, ys[-1]+5, "#78A28E", 1.1)
        for edge, top in zip(group, ys):
            require(edge.remote == catalog.tables[parent].primary,
                    f"Panel uses an alternate referenced key in {edge}; label it explicitly.")
            d.line(x+17, top+5, x+32, top+5, "#78A28E", 1.1)
            d.dot(x+32, top+5, 1.8)
            d.text(x+40, top, edge.child, 10.6, BOLD, INK)
            d.text(x+40, top+13, ", ".join(edge.local), 9.2, SANS, MUTED)
            counts = " / ".join(catalog.cardinalities(edge))
            d.box(x+width-79, top-1, 66, 15, SAGE, radius=3)
            d.text(x+width-46, top+2.3, counts, 8.6, BOLD, GREEN, "center")
        if purpose in PANEL_NOTES:
            d.line(x+13, y+123, x+width-13, y+123)
            end = d.paragraph(x+13, y+129, width-26, PANEL_NOTES[purpose], 9.25, 11, MUTED)
            require(end <= y+151, f"Panel note overflow in {purpose}.")
    d.note(484, note_label, note)
    d.finish(domain + " relationships")


def draw_ui(d, part):
    titles = ("Casework screens", "Workspace and service screens")
    desc = ("The frontend edits a browser snapshot. These route-level mappings describe a future server-backed read/write model.",
            "Case files, reports, profile settings and billing need different authorization and storage paths.")
    d.start("Frontend integration   /   UI mapping", titles[part], desc[part], f"ui-{part+1}")
    rows = UI_MAP[part*5:(part+1)*5]
    for i, (label, routes, tables, notes) in enumerate(rows):
        y = 139+i*79.5
        if i % 2 == 0:
            d.box(M, y-2, W-2*M, 75, "#F1F3E9", radius=5)
        d.text(M+11, y+8, label, 13.5, BOLD, FOREST)
        bottom = d.paragraph(M+11, y+28, 225, "   ".join(routes), 9.3, 11.5, MUTED)
        require(bottom <= y+73, f"Too many routes in {label}.")
        text_x = M+254
        for line in d.lines(", ".join(tables) if tables else "Frontend content", W-M-text_x-13, 10, BOLD):
            d.text(text_x, y+8, line, 10, BOLD, GREEN)
            y += 12
        end = d.paragraph(text_x, y+12, W-M-text_x-13, notes, 10.6, 13.3)
        require(end <= 139+i*79.5+75, f"UI mapping text exceeds the row for {label}.")
    d.finish("UI mapping")


def draw_boundary(d):
    d.start("Frontend integration   /   planned boundary", "From browser to PostgreSQL",
            "The checked-in schema supplies persistence and access rules. The following request path still needs an authenticated integration.", "boundary")
    gap, y = 22, 148
    width = (W-2*M-2*gap)/3
    steps = [
        ("01", "Browser UI", "CURRENT", "React uses an IndexedDB snapshot for the Advocate demo and uploaded Blobs. Legacy records stay archived. Role, plan and shared flags describe local state."),
        ("02", "Trusted Vercel API", "PLANNED", "Verify the identity, resolve its provider subject, select an authorized workspace and bind the request to a single database connection."),
        ("03", "Supabase PostgreSQL", "PLANNED", "Run one transaction as case_diary_app. Set user and workspace context locally. Row policies, column grants and checked workflows govern access."),
    ]
    for i, (n, name, state, body) in enumerate(steps):
        x = M+i*(width+gap)
        d.box(x, y, width, 127, SAGE if i==0 else WHITE, LINE, 6)
        d.text(x+12, y+11, n, 11, BOLD, GOLD)
        d.text(x+width-12, y+13, state, 8.2, BOLD, MUTED, "right")
        d.text(x+12, y+33, name, 16.1, BOLD, FOREST)
        end = d.paragraph(x+12, y+59, width-24, body, 10.9, 14)
        require(end <= y+126, "System diagram panel overflow.")
        if i<2:
            cy = y+65
            d.line(x+width+3, cy, x+width+gap-3, cy, GREEN, 1.1)
            d.line(x+width+gap-8, cy-3, x+width+gap-3, cy, GREEN, 1.1)
            d.line(x+width+gap-8, cy+3, x+width+gap-3, cy, GREEN, 1.1)
    items = [
        ("Record identity and conflicts", "Address case content by its owning workspace and UUID. app.update_case() checks the expected version. Return a conflict on a stale edit so the user can reload."),
        ("Storage and delivery", "Keep file bytes in private object storage. Select the authorized, clean document version before issuing a signed URL. A service worker handles scanning, verified payment callbacks and idempotent deliveries."),
        ("Database roles", "Keep the migration owner separate from the application and service roles. The API supplies transaction-local identity on a pooled connection. Workers receive only the grants their jobs require."),
        ("Rollback and recovery", "On request failure, roll back before releasing the connection. Configure database backups and protect object versions separately. Rehearse a coordinated restore before accepting production records."),
    ]
    w = (W-2*M-22)/2
    for j, (head, body) in enumerate(items):
        x=M+(j%2)*(w+22)
        top=302+(j//2)*91
        d.line(x, top, x+w, top)
        d.text(x, top+11, head, 13.6, BOLD, FOREST)
        last=d.paragraph(x, top+33, w-3, body, 11.1, 14.4)
        require(last <= top+91, "API boundary paragraph overflow.")
    d.text(M, 516, "Implementation references", 10.2, BOLD, GREEN)
    d.text(M, 532, "src/storage/indexedDBStorage.ts    |    database/README.md    |    database/migrations/0005-0008 (security, workflows, product and plans)", 9.2, SANS, MUTED)
    d.finish("Request boundary")


def table_height(edges):
    return 18 + max(1, len(edges))*14 + 3


def appendix_pages(catalog):
    """Keep each table intact and balance the page heights within its domain."""
    pages = []
    for domain in range(len(DOMAINS)):
        tables = [(t, [e for e in catalog.edges if e.child == t.name])
                  for t in catalog.tables.values() if t.domain == domain]
        for page_count in range(1, len(tables)+1):
            candidates = []
            for internal in combinations(range(1, len(tables)), page_count-1):
                cuts = (0, *internal, len(tables))
                groups = [tables[a:b] for a, b in zip(cuts, cuts[1:])]
                heights = [sum(table_height(edges) for _, edges in group) for group in groups]
                if max(heights) <= 391:
                    candidates.append((max(heights)-min(heights), groups))
            if candidates:
                groups = min(candidates, key=lambda row: row[0])[1]
                pages.extend((domain, i+1, len(groups), group) for i, group in enumerate(groups))
                break
        else:
            raise ValueError(f"A single {DOMAINS[domain]} table exceeds the page. Split its key register.")
    return pages


def draw_register(d, catalog, item, index, last_page):
    domain, part, parts, group = item
    name = DOMAINS[domain]
    title = name + " keys" + (f"  /  {part} of {parts}" if parts > 1 else "")
    d.start("Physical model   /   complete key register", title,
            "Each band names the child table and its primary key. Each row gives one declared foreign key, in tuple order.", f"key-{index}")
    xs = [M+9, M+232, M+409, M+612, M+712]
    d.box(M, 132, W-2*M, 24, FOREST, radius=3)
    positions = [
        (xs[0], "LOCAL FOREIGN KEY", "left"),
        (xs[1], "REFERENCED TABLE", "left"),
        (xs[2], "REFERENCED KEY", "left"),
        (xs[3]+1, "PARENTS / CHILD", "center"),
        (W-M-56, "CHILDREN / PARENT", "center"),
    ]
    for x, heading, alignment in positions:
        d.text(x, 140, heading, 8.1, BOLD, WHITE, alignment)
    # Use spare vertical space for larger line spacing. The final sheet also
    # carries the regeneration command beside the source and verification paths.
    row_count = sum(max(1, len(edges)) for _, edges in group)
    available = 314 if last_page else 387
    row_height = max(14, min(20, (available - 21*len(group)) / row_count))
    y = 161
    for table, edges in group:
        d.box(M, y, W-2*M, 17, SAGE)
        d.text(xs[0], y+4, table.name, 10.8, BOLD, FOREST)
        d.text(xs[1], y+4.5, "PK   " + ", ".join(table.primary), 9.1, SANS, MUTED)
        y += 18
        if not edges:
            d.text(xs[0], y+2, "No outgoing foreign key", 9.2, SANS, MUTED)
            y += row_height
        for edge in edges:
            parents, children = catalog.cardinalities(edge)
            local = ", ".join(edge.local)
            remote = ", ".join(edge.remote)
            require(d.measure(local, SANS, 10.0) <= xs[1]-xs[0]-6, f"Key too wide in {edge}.")
            require(d.measure(remote, SANS, 10.0) <= xs[3]-xs[2]-51, f"Referenced key too wide in {edge}.")
            d.text(xs[0], y+2, local, 10.0, SANS)
            d.text(xs[1], y+2, edge.parent, 9.65, SANS)
            d.text(xs[2], y+2, remote, 10.0, SANS)
            d.text(xs[3]+1, y+2, parents, 9.6, BOLD, GREEN, "center")
            d.text(W-M-56, y+2, children, 9.6, BOLD, GREEN, "center")
            y += row_height
        y += 3
    require(y <= 553, f"Register page exceeds footer: {title}")
    if last_page:
        require(y <= 481, "Final register overlaps the regeneration instructions.")
        d.box(M, 487, W-2*M, 57, CREAM, radius=5)
        d.text(M+13, 496, "Regenerate after a UI or schema change", 11.5, BOLD, FOREST)
        d.text(M+13, 514, "python tooling/reports/database_architecture.py", 10.4, MONO, INK)
        d.text(M+13, 531, "From the repository root with Python 3.10+ and ReportLab. Use --check for offline drift checks, or npm run test:db for native integration tests.", 9.5, SANS, MUTED)
    d.finish("Key register   /   " + name)


def generate(output, catalog, routes):
    register = appendix_pages(catalog)
    buffer = BytesIO()
    drawing = Drawing(buffer, 9+len(register))
    cover(drawing, catalog, routes, len(register))
    for index, page in enumerate(MAPS, 1):
        draw_map(drawing, catalog, page, index)
    draw_ui(drawing, 0)
    draw_ui(drawing, 1)
    draw_boundary(drawing)
    for index, item in enumerate(register, 1):
        draw_register(drawing, catalog, item, index, index == len(register))
    require(drawing.number == drawing.pages, "Page counts differ.")
    drawing.pdf.save()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(buffer.getvalue())
    return drawing.pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true",
                        help="Validate SQL, ERD cardinalities, UI routes/fields and diagram coverage without writing a PDF.")
    parser.add_argument("--output", type=Path, default=OUTPUT,
                        help="Alternate destination for the generated PDF.")
    args = parser.parse_args()
    catalog = load_catalog(ROOT)
    routes = validate_ui_and_maps(catalog, ROOT)
    edges = catalog.edges
    print(f"Verified {len(catalog.migrations)} migrations, {len(catalog.tables)} tables, "
          f"{sum(len(t.columns) for t in catalog.tables.values())} columns, {len(edges)} FKs and {routes} UI routes.")
    print(f"{sum(len(e.local)>1 for e in edges)} composite FKs, {sum(catalog.optional(e) for e in edges)} optional FKs, "
          f"{sum(catalog.tables[e.child].domain!=catalog.tables[e.parent].domain for e in edges)} cross-domain FKs.")
    if not args.check:
        pages = generate(args.output, catalog, routes)
        print(f"Wrote {pages} pages to {args.output}.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, ImportError) as exc:
        sys.exit(f"Database architecture report: {exc}")
