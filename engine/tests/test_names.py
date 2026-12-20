"""Every name a file uses has to exist. A forgotten import otherwise only shows when that line runs."""
import builtins
import symtable
import unittest
from pathlib import Path

KNOWN = set(dir(builtins)) | {"__file__", "__name__", "__doc__", "__package__", "__spec__", "__path__"}


def missing(source: str, name: str) -> set[str]:
    top = symtable.symtable(source, name, "exec")
    tables, queue = [], [top]
    while queue:
        t = queue.pop()
        tables.append(t)
        queue += t.get_children()
    made = {s.get_name() for s in top.get_symbols() if s.is_assigned() or s.is_imported() or s.is_namespace()}
    made |= {s.get_name() for t in tables for s in t.get_symbols() if s.is_declared_global() and s.is_assigned()}
    used = {s.get_name() for t in tables for s in t.get_symbols() if s.is_referenced() and (s.is_global() or t is top)}
    return used - made - KNOWN


class Names(unittest.TestCase):
    def test_it_sees_a_forgotten_import(self):
        self.assertEqual(missing("import os\ndef a(x):\n    return os.sep + y.z(x)\n", "a"), {"y"})

    def test_every_file(self):
        files = sorted((Path(__file__).parent.parent / "studio").rglob("*.py"))
        self.assertGreater(len(files), 10)
        found = {f.name: m for f in files if (m := missing(f.read_text(encoding="utf-8"), str(f)))}
        self.assertEqual(found, {})


if __name__ == "__main__":
    unittest.main()
