# Maintaining the Case Diary PDFs

The three PDFs in [docs/reports](../../docs/reports) ship with the source ZIP. Reading them requires only a PDF viewer. Rebuilding requires Python 3.10 or newer and the packages pinned here.

```sh
python -m pip install -r tooling/reports/requirements.txt
npm run docs:pdf
python tooling/reports/build.py --check
```

On a system where the interpreter is named `python3`, use `python3` in the commands and run `python3 tooling/reports/build.py` directly. Generation reads the checkout offline. It stages the three reports before replacing the published copies. The check compares page drawing commands and external links with fresh output. CI runs it before creating the source ZIP.

## Updating the database architecture

1. Trace the finalized UI operation through the storage boundary. Record which data belongs to a user, workspace or case, who may access it and which changes must commit together. The UI-to-database mapping is in the [database guide](../../database/README.md).
2. For schema changes, add a numbered SQL migration and update the ERD catalog, Mermaid map, dictionary and affected access tests. Keep applied migration history intact. For an architecture-only decision, identify it as planned and describe the required backend work in the handoff.
3. Run `npm run test:db` and `python tooling/reports/database_architecture.py --check`. The offline renderer checks the ERD metadata against the project's DDL conventions. If a new migration uses a structural change the checker cannot read, extend the reader and compare the result with the migrated database before rendering.
4. Update the two dated sections of the architecture report and its UI mapping, build the PDFs and inspect the changed diagram pages at normal reading size.

## Updating the security and Context7 guides

1. For a security change, record the finding, the affected boundary, the fix and the test that verifies it. For a documentation change, record the dependency version, upstream source, lookup result and the local check that exercised it.
2. Insert a dated entry at the top of the relevant list in [guide_updates.json](guide_updates.json). Entries are ordered newest first. The renderer retains the prior entries in the source and displays the most recent two in their labeled sections. Combine changes verified on the same date into one entry.
3. Update the finding, worked example or handoff text in [render_guides.py](render_guides.py). Current version labels come from `package-lock.json`. Run the build and check commands above, review the changed pages and run `npm run package:source` to refresh the downloadable ZIP.
