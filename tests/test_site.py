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

    def test_featured_and_archive_projects(self):
        html = (ROOT / "index.html").read_text()
        self.assertIn("Thaniya Technologies", html)
        self.assertIn("Technical Trainer", html)
        self.assertNotIn("IEEE", html)
        self.assertNotIn("Srinivas Institute", html)
        featured = html.split('<section id="work"', 1)[1].split("</section>", 1)[0]
        archive = html.split('<section id="lab"', 1)[1].split("</section>", 1)[0]
        self.assertEqual(featured.count('class="project"'), 4)
        self.assertEqual(featured.count("Built prototype"), 3)
        for title in ("Verity", "TalentGraph", "Atlas Agents", "Signal Observatory"):
            self.assertIn(title, featured)
            self.assertNotIn(title, archive)
        for title in ("AI Shopping Recommender", "Flight Booking API"):
            self.assertIn(title, archive)
            self.assertNotIn(title, featured)
        for url in ("https://talentgraph-sepia.vercel.app/", "https://mohanish-atlas-agent.vercel.app/", "https://mohanish-signal-observatory.vercel.app/"):
            self.assertEqual(featured.count(url), 1)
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
