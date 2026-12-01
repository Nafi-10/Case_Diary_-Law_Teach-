"""Build the three PDF handoffs, or check the files already shipped with the project."""

import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

from pypdf import PdfReader

from render_guides import OUT, ROOT, render


REPORTS = (
    "Case-Diary-Database-Architecture.pdf",
    "Case-Diary-Security-Review.pdf",
    "Case-Diary-Context7-Guide.pdf",
)


def page_signatures(path):
    """Compare visible drawing commands and hyperlinks independently of PDF compression."""
    reader = PdfReader(path)
    pages = []
    for page in reader.pages:
        hyperlinks = []
        for annotation in page.get("/Annots", []):
            item = annotation.get_object()
            action = item.get("/A", {})
            if "/URI" in action:
                hyperlinks.append((str(item.get("/Rect")), str(action["/URI"])))
        pages.append((tuple(page.mediabox), page.get_contents().get_data(), hyperlinks))
    return pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="compare the packaged pages with a fresh build")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    directory = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory(prefix="case-diary-pdf-", dir=OUT) as temporary:
        staging = Path(temporary)
        architecture = staging / REPORTS[0]
        subprocess.run([sys.executable, "-B", str(directory / "database_architecture.py"),
                        "--output", str(architecture)], check=True, cwd=ROOT)
        render(staging)
        if not all((staging / name).is_file() for name in REPORTS):
            raise SystemExit("One or more report generators did not produce their PDF.")
        for name in REPORTS:
            built = staging / name
            destination = OUT / built.name
            if args.check:
                if not destination.is_file() or page_signatures(built) != page_signatures(destination):
                    raise SystemExit(f"{built.name} is out of date. Regenerate with npm run docs:pdf.")
            else:
                built.replace(destination)
    print("Verified all three PDFs against their sources." if args.check
          else "Generated all three Case Diary PDFs in docs/reports.")


if __name__ == "__main__":
    main()
