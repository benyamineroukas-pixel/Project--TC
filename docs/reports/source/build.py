"""Génère les rapports techniques DOXA (HTML puis PDF via Google Chrome sans interface).

Usage :  python3 build.py            (depuis docs/reports/source/)
Sortie : docs/reports/*.pdf  et  docs/reports/source/html/*.html
"""

import importlib
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

REPORTS = {
    "backend_report": "DOXA-Rapport-Technique-Backend-BD",
    "frontend_report": "DOXA-Rapport-Technique-Frontend",
}


def main(only: list[str]) -> None:
    sys.path.insert(0, str(HERE))
    (HERE / "html").mkdir(exist_ok=True)
    profile = tempfile.mkdtemp(prefix="doxa-chrome-")
    for module_name, out_name in REPORTS.items():
        if only and module_name not in only:
            continue
        module = importlib.import_module(module_name)
        html_path = HERE / "html" / f"{out_name}.html"
        html_path.write_text(module.build(), encoding="utf-8")
        pdf_path = OUT / f"{out_name}.pdf"
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                        f"--user-data-dir={profile}", f"--print-to-pdf={pdf_path}", html_path.as_uri()],
                       check=True, capture_output=True, timeout=120)
        print(f"{pdf_path.name} : {pdf_path.stat().st_size // 1024} Ko")


if __name__ == "__main__":
    main(sys.argv[1:])
