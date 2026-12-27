from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import unittest

ROOT = Path(__file__).resolve().parents[1] / "public"

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.refs = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        for attr in ("href", "src"):
            if attrs.get(attr):
                self.refs.append(attrs[attr])

class TestPortfolio(unittest.TestCase):
    def test_links_and_assets(self):
        parser = Links()
        parser.feed((ROOT / "index.html").read_text())
        for ref in parser.refs:
            url = urlsplit(ref)
            if not url.scheme and not url.netloc:
                if url.path:
                    self.assertTrue((ROOT / url.path).is_file(), ref)
                if url.fragment:
                    self.assertIn(url.fragment, parser.ids, ref)

    def test_content_and_lab_labels(self):
        html = (ROOT / "index.html").read_text()
        self.assertIn("Thaniya Technologies", html)
        self.assertIn("Technical Trainer", html)
        self.assertNotIn("IEEE", html)
        self.assertNotIn("Srinivas Institute", html)
        lab = html.split('<section id="lab"', 1)[1].split("</section>", 1)[0]
        self.assertEqual(lab.count("Built prototype"), 3)
        self.assertNotIn("Concept · not built yet", html)
        for project in ("talentgraph", "atlas-agents", "signal-observatory"):
            self.assertIn(f"https://github.com/kv-mohanish/mohanish-portfolio/tree/main/projects/{project}", html)
            self.assertTrue((ROOT.parent / "projects" / project / "package.json").is_file())

    def test_deployment_config(self):
        import json
        config = json.loads((ROOT.parent / "vercel.json").read_text())
        self.assertEqual(config["outputDirectory"], "public")

if __name__ == "__main__":
    unittest.main()
