#!/usr/bin/env python3
"""Finalize ALP Bank Studio v0.3.1 defensive handling.

Applied after patch_v031.py. This is intentionally small and isolated so the
already-validated v0.3.1 feature patch remains reproducible while malformed
legacy/imported answer values are handled conservatively instead of raising.
"""
from pathlib import Path

SOURCE = Path(__file__).with_name("bank_studio.py")
text = SOURCE.read_text(encoding="utf-8")

old_issue = '''    if q.answer_index is None:\n        flags.add("answer-missing")\n    elif not (0 <= q.answer_index < len(choices)):\n        flags.add("answer-invalid")\n'''
new_issue = '''    if q.answer_index is None:\n        flags.add("answer-missing")\n    elif not isinstance(q.answer_index, int) or not (0 <= q.answer_index < len(choices)):\n        flags.add("answer-invalid")\n'''
if old_issue not in text:
    raise SystemExit("Expected v0.3.1 answer issue guard was not found")
text = text.replace(old_issue, new_issue, 1)

old_bulk = '''            if target_status == "scored" and (q.answer_index is None or not (0 <= q.answer_index < len(q.choices))): skipped += 1; continue\n'''
new_bulk = '''            if target_status == "scored" and (not isinstance(q.answer_index, int) or not (0 <= q.answer_index < len(q.choices))): skipped += 1; continue\n'''
if old_bulk not in text:
    raise SystemExit("Expected v0.3.1 bulk Scored guard was not found")
text = text.replace(old_bulk, new_bulk, 1)

SOURCE.write_text(text, encoding="utf-8")
print("Applied ALP Bank Studio v0.3.1 defensive hardening")
