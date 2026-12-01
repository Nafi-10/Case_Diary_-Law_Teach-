"""Validate the offline ERD against the table DDL used by Case Diary migrations."""

import json
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ForeignKey:
    child: str
    local: tuple[str, ...]
    parent: str
    remote: tuple[str, ...]


@dataclass
class Table:
    name: str
    columns: dict[str, tuple[str, bool]]  # value = PostgreSQL type, nullable
    primary: tuple[str, ...]
    unique: set[frozenset[str]]
    domain: int = -1


@dataclass
class Catalog:
    tables: dict[str, Table]
    edges: list[ForeignKey]
    migrations: list[Path]

    def optional(self, edge):
        return any(self.tables[edge.child].columns[col][1] for col in edge.local)

    def single_child(self, edge):
        # Only unconditional unique keys cap the number of children for all rows.
        return any(key.issubset(edge.local) for key in self.tables[edge.child].unique)

    def cardinalities(self, edge):
        return ("0..1" if self.optional(edge) else "1",
                "0..1" if self.single_child(edge) else "0..*")

    def domain_stats(self, domain):
        tables = [t for t in self.tables.values() if t.domain == domain]
        return (len(tables), sum(len(t.columns) for t in tables),
                sum(self.tables[e.child].domain == domain for e in self.edges))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def identifiers(text):
    values = tuple(value.strip() for value in text.split(","))
    require(all(re.fullmatch(r"[a-z_][a-z0-9_]*", value) for value in values),
            f"Unsupported key expression {text!r}. Review the report catalog reader.")
    return values


def table_definitions(migrations):
    """Read the explicit CREATE TABLE form used here; reject structural edits we cannot replay."""
    tables, edges = {}, []
    reference = r"REFERENCES\s+app\.(\w+)\s*\(([^)]+)\)\s+ON DELETE RESTRICT"
    for migration in migrations:
        sql = migration.read_text(encoding="utf-8")
        # Force a review if a future migration changes a table outside the baseline form.
        require(not re.search(r"\b(?:ALTER\s+TABLE(?:\s+ONLY)?\s+app\.\w+\s+(?:ADD|DROP|ALTER|RENAME|SET\s+SCHEMA)|DROP\s+TABLE\s+(?:IF EXISTS\s+)?app\.\w+)", sql, re.I),
                f"{migration.name} changes an existing table. Extend the offline DDL reader and check the migrated database.")
        matches = list(re.finditer(r"^CREATE TABLE app\.(\w+)\s*\((.*?)^\);", sql, re.M | re.S))
        require(len(matches) == len(re.findall(r"^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?app\.", sql, re.M | re.I)),
                f"{migration.name} has an unsupported table definition.")
        for match in matches:
            name, body = match.groups()
            columns, primary, unique, table_edges = {}, (), set(), []
            for column, kind, rest in re.findall(r"^    ([a-z_][a-z0-9_]*)\s+([a-z0-9_]+)([^\n]*)", body, re.M):
                require(column not in columns, f"Duplicate column {name}.{column}")
                columns[column] = (kind, "NOT NULL" not in rest and "PRIMARY KEY" not in rest)
                if "PRIMARY KEY" in rest:
                    primary = (column,)
                if re.search(r"\bUNIQUE\b", rest):
                    unique.add(frozenset([column]))
                inline = re.search(reference, rest)
                if inline:
                    table_edges.append(ForeignKey(name, (column,), inline[1], identifiers(inline[2])))
            composite_pk = re.search(r"\bPRIMARY KEY\s*\(([^)]+)\)", body)
            if composite_pk:
                primary = identifiers(composite_pk[1])
            require(primary and set(primary) <= set(columns), f"Incomplete primary key for {name}")
            for col in primary:
                columns[col] = (columns[col][0], False)
            unique.add(frozenset(primary))
            for key in re.findall(r"\bUNIQUE\s*\(([^)]+)\)", body):
                unique.add(frozenset(identifiers(key)))
            for local, target, remote in re.findall(r"FOREIGN KEY\s*\(([^)]+)\)\s+" + reference, body):
                table_edges.append(ForeignKey(name, identifiers(local), target, identifiers(remote)))
            require(len(table_edges) == len(re.findall(r"\bREFERENCES\b", body, re.I)),
                    f"Unrecognized foreign key or deletion rule in {name}.")
            require(name not in tables, f"Duplicate table {name}")
            tables[name] = Table(name, columns, primary, unique)
            edges.extend(table_edges)
        for index in re.finditer(r"^CREATE UNIQUE INDEX\s+\w+\s+ON\s+app\.(\w+)\s*\((.+?)\)\s*([^;]*);", sql, re.M):
            table, fields, qualifier = index.groups()
            if "WHERE" not in qualifier.upper():
                require(not qualifier.strip(), f"Review unconditional unique index on {table}.")
                tables[table].unique.add(frozenset(identifiers(fields)))
    return tables, edges


def load_catalog(root):
    base = root / "database"
    migrations = sorted((base / "migrations").glob("*.sql"))
    require(migrations, "No PostgreSQL migration files were found.")
    tables, edges = table_definitions(migrations)
    html = (base / "ERD.html").read_text(encoding="utf-8")
    match = re.search(r'<script id="schema-registry" type="application/json">(.*?)</script>', html, re.S)
    require(match, "ERD.html is missing its schema registry.")
    registry = json.loads(match[1])
    registered = [t["name"] for t in registry["tables"]]
    require(Counter(registered) == Counter(tables.keys()), "SQL and ERD.html table names differ.")
    for entry in registry["tables"]:
        table = tables[entry["name"]]
        columns = [(c["name"], (c["type"], c["nullable"])) for c in entry["columns"]]
        require(columns == list(table.columns.items()), f"SQL and ERD.html columns, order, types or nullability differ for {table.name}.")
        require(tuple(entry["primary"]) == table.primary, f"SQL and ERD.html primary key differ for {table.name}.")
        require(entry["domain"] in (0, 1, 2), f"Missing domain for {table.name}.")
        table.domain = entry["domain"]

    catalog = Catalog(tables, edges, migrations)
    registered_edges = []
    for doc in registry["relationships"]:
        edge = ForeignKey(doc["child"], tuple(doc["local"]), doc["parent"], tuple(doc["remote"]))
        registered_edges.append(edge)
        require(catalog.optional(edge) == doc["optional"], f"Optionality differs for {edge}.")
    require(Counter(registered_edges) == Counter(edges), "SQL and ERD.html foreign-key endpoints or tuple ordering differ.")

    # The vector diagrams use the same cardinalities as the complete offline Mermaid source.
    mermaid = (base / "ERD.mmd").read_text(encoding="utf-8")
    mermaid_edges = re.findall(r'^\s*(\w+)\s+(\|[|o])(?:--|\.\.)(o[|{])\s+(\w+)\s*:\s*"([^"]+)"', mermaid, re.M)
    expected = [(e.parent, "|o" if catalog.optional(e) else "||", "o|" if catalog.single_child(e) else "o{", e.child, ", ".join(e.local)) for e in edges]
    require(Counter(mermaid_edges) == Counter(expected), "ERD.mmd relationships or cardinalities differ from the SQL migrations.")
    # Follow the table/relationship ordering familiar from the interactive map.
    catalog.tables = {name: tables[name] for name in registered}
    catalog.edges = registered_edges
    return catalog
