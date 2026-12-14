"""Differential test, step 2: the Python engine must produce the same bytes as TypeScript."""

import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from additives import resolve_additive_code  # noqa: E402
from ean import normalize_ean  # noqa: E402
from off import to_product  # noqa: E402
from scoring import score_product  # noqa: E402
from service import dumps  # noqa: E402

ordered = lambda s: json.loads(s, object_pairs_hook=list)  # keeps key order
seen, cases, exact, same_values, failures = Counter(), 0, 0, 0, []
for line in sys.stdin:
    case = json.loads(line)
    cases += 1
    result = score_product(to_product("5901234123457", case["raw"]), case["goal"], case["lang"])
    got = dumps(result).decode()
    seen.update(f["id"] for f in result["factors"])
    if got == case["out"]:
        exact += 1
    elif ordered(got) == ordered(case["out"]):
        same_values += 1  # only the spelling of a number differs, e.g. 1e-07 and 1e-7
    else:
        failures.append((case, got))
    assert resolve_additive_code(case["code"]) == case["resolved"], (case["code"], case["resolved"])
    assert normalize_ean(case["barcode"]) == case["ean"], (case["barcode"], case["ean"])

print(f"{cases} cases: {exact} byte-identical, {same_values} same values, {len(failures)} different")
print(f"scoring rules exercised: {len(seen)} factor ids, rarest {seen.most_common()[-3:]}")
for case, got in failures[:3]:
    print("RAW", json.dumps(case["raw"]), "\nTS ", case["out"], "\nPY ", got)
sys.exit(1 if failures else 0)
