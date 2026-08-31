#!/usr/bin/env python3
"""Patch ALP Bank Studio v0.3.0 into v0.3.1.

Build order:
  frozen v0.2.0 source -> patch_v030.py -> patch_v031.py
"""
from pathlib import Path
SOURCE = Path(__file__).with_name("bank_studio.py")
text = SOURCE.read_text(encoding="utf-8")
old_version = 'APP_VERSION = "0.3.0"'
if old_version not in text:
    raise SystemExit("Expected Bank Studio v0.3.0 source marker was not found")
text = text.replace(old_version, 'APP_VERSION = "0.3.1"', 1)
main_marker = 'if __name__ == "__main__":\n    BankStudioV03App().mainloop()\n'
if main_marker not in text:
    raise SystemExit("Expected v0.3.0 main entry point was not found")
addon = r'''

# ---------- v0.3.1 bulk-review layer ----------
def question_issue_flags(q: Question) -> set:
    flags = set()
    choices = list(q.choices or [])
    if not (q.question or "").strip(): flags.add("stem-empty")
    if len(choices) < 2: flags.add("choices-few")
    if len(choices) > 6: flags.add("choices-many")
    if any(not (c or "").strip() for c in choices): flags.add("choice-empty")
    if q.answer_index is None:
        flags.add("answer-missing")
    elif not (0 <= q.answer_index < len(choices)):
        flags.add("answer-invalid")
    if q.status != "scored" or q.answer_index is None: flags.add("review")
    return flags


def question_matches_issue_filter(q: Question, issue_filter: str = "all") -> bool:
    key = (issue_filter or "all").strip().lower()
    if key in ("", "all"): return True
    flags = question_issue_flags(q)
    if key == "missing-answer": return "answer-missing" in flags
    if key == "choice-issue": return bool(flags & {"choices-few", "choices-many", "choice-empty"})
    if key == "stem-empty": return "stem-empty" in flags
    if key == "qa-issue":
        return bool(flags & {"stem-empty", "choices-few", "choices-many", "choice-empty", "answer-missing", "answer-invalid"})
    return True


def bulk_target_indices(selected_indices: List[int], visible_indices: List[int]) -> List[int]:
    source = selected_indices if selected_indices else visible_indices
    out, seen = [], set()
    for idx in source:
        if isinstance(idx, int) and idx >= 0 and idx not in seen:
            seen.add(idx); out.append(idx)
    return out


class BankStudioV031App(BankStudioV03App):
    ISSUE_FILTERS = {
        "전체 이슈": "all",
        "정답 없음": "missing-answer",
        "보기 이상": "choice-issue",
        "본문 없음": "stem-empty",
        "QA 이슈": "qa-issue",
    }

    def _build_ui(self):
        super()._build_ui()
        self.q_list.configure(selectmode="extended")
        mid = self.q_list.master
        self.issue_filter_var = tk.StringVar(value="전체 이슈")
        bulkbar = ttk.Frame(mid)
        bulkbar.pack(fill="x", pady=(0, 4), before=self.q_list)
        ttk.Combobox(bulkbar, textvariable=self.issue_filter_var, state="readonly", values=list(self.ISSUE_FILTERS.keys()), width=11).pack(side="left", padx=(0, 3))
        ttk.Button(bulkbar, text="다음 정답없음", command=self.go_next_missing_answer).pack(side="left", padx=2)
        ttk.Button(bulkbar, text="Chapter", command=self.bulk_set_chapter).pack(side="left", padx=2)
        ttk.Button(bulkbar, text="→Review", command=lambda: self.bulk_set_status("review")).pack(side="left", padx=2)
        ttk.Button(bulkbar, text="→Scored", command=lambda: self.bulk_set_status("scored")).pack(side="left", padx=2)
        self.issue_filter_var.trace_add("write", lambda *_: self.refresh_list())
        self.bind_all("<Control-Shift-Return>", self.go_next_missing_answer)

    def _issue_filter_key(self) -> str:
        if not hasattr(self, "issue_filter_var"): return "all"
        return self.ISSUE_FILTERS.get(self.issue_filter_var.get(), "all")

    def _filters_active(self) -> bool:
        return super()._filters_active() or self._issue_filter_key() != "all"

    def _selected_project_indices(self) -> List[int]:
        out = []
        for pos in self.q_list.curselection():
            if 0 <= pos < len(self.visible_indices): out.append(self.visible_indices[pos])
        return out

    def _bulk_targets(self) -> List[int]:
        return bulk_target_indices(self._selected_project_indices(), list(self.visible_indices))

    def refresh_list(self):
        if not hasattr(self, "q_list") or not hasattr(self, "filter_query_var"):
            return super().refresh_list()
        selected_before = self._selected_project_indices() if hasattr(self, "visible_indices") else []
        self.q_list.delete(0, "end")
        self.visible_indices = []
        query, status, issue_key = self.filter_query_var.get(), self._filter_status_key(), self._issue_filter_key()
        for idx, q in enumerate(self.project.questions):
            if not question_matches_filter(q, query, status): continue
            if not question_matches_issue_filter(q, issue_key): continue
            self.visible_indices.append(idx)
            flags = question_issue_flags(q)
            mark = "✓" if q.status == "scored" and q.answer_index is not None and "answer-invalid" not in flags else "⚠"
            fig = "▣" if q.figures else " "
            anomaly = "!" if flags & {"stem-empty", "choices-few", "choices-many", "choice-empty", "answer-invalid"} else " "
            stem = re.sub(r"\s+", " ", q.question)[:46]
            self.q_list.insert("end", f"{mark}{fig}{anomaly} Q{idx+1:03d}  {stem}")
        qa = qa_project(self.project)
        missing = sum(1 for q in self.project.questions if q.answer_index is None)
        choice_issues = sum(1 for q in self.project.questions if question_matches_issue_filter(q, "choice-issue"))
        self.summary_label.config(text=f"표시 {len(self.visible_indices)}/{len(self.project.questions)} · Scored {qa['scored']} · Review {qa['review']} · 정답없음 {missing} · 보기이상 {choice_issues} · Figure {len(self.project.assets)}")
        restored = False
        for idx in selected_before:
            if idx in self.visible_indices:
                self.q_list.selection_set(self.visible_indices.index(idx)); restored = True
        if not restored and self.current_index is not None and self.current_index in self.visible_indices:
            pos = self.visible_indices.index(self.current_index); self.q_list.selection_set(pos); self.q_list.see(pos)

    def on_question_select(self, event=None):
        selected = list(self.q_list.curselection())
        if not selected: return
        try: active = int(self.q_list.index("active"))
        except Exception: active = selected[-1]
        pos = active if active in selected else selected[-1]
        if not (0 <= pos < len(self.visible_indices)): return
        idx = self.visible_indices[pos]
        if self.current_index is not None and idx != self.current_index:
            self.commit_editor(refresh=False, record=True)
        self.current_index = idx; self.load_editor(idx)
        q = self.project.questions[idx]
        if self.pdf_doc and q.page:
            self.pdf_page = max(0, min(len(self.pdf_doc) - 1, q.page - 1)); self.render_pdf()

    def select_index(self, idx: int):
        if not (0 <= idx < len(self.project.questions)): return
        if idx not in self.visible_indices:
            self.filter_query_var.set(""); self.filter_status_var.set("전체"); self.issue_filter_var.set("전체 이슈"); self.refresh_list()
        if idx not in self.visible_indices: return
        pos = self.visible_indices.index(idx)
        self.q_list.selection_clear(0, "end"); self.q_list.selection_set(pos); self.q_list.activate(pos); self.q_list.see(pos)
        self.current_index = idx; self.load_editor(idx)
        q = self.project.questions[idx]
        if self.pdf_doc and q.page:
            self.pdf_page = max(0, min(len(self.pdf_doc) - 1, q.page - 1)); self.render_pdf()

    def list_drag_start(self, event):
        if self._filters_active() or len(self.q_list.curselection()) > 1:
            self.drag_index = None; return "break"
        return super().list_drag_start(event)

    def list_drag_motion(self, event):
        if self._filters_active() or len(self.q_list.curselection()) > 1: return "break"
        return super().list_drag_motion(event)

    def list_drag_end(self, event):
        if self._filters_active() or len(self.q_list.curselection()) > 1:
            self.drag_index = None; return "break"
        return super().list_drag_end(event)

    def go_next_missing_answer(self, event=None):
        self.commit_editor(refresh=False, record=True)
        total = len(self.project.questions)
        if not total: return "break"
        start = self.current_index if self.current_index is not None else -1
        for step in range(1, total + 1):
            idx = (start + step) % total
            if self.project.questions[idx].answer_index is None:
                self.filter_query_var.set(""); self.filter_status_var.set("전체"); self.issue_filter_var.set("정답 없음"); self.refresh_list(); self.select_index(idx)
                return "break"
        messagebox.showinfo("정답 검수", "정답 미지정 문항이 없습니다."); return "break"

    def _describe_targets(self, targets: List[int]) -> str:
        n = len(self._selected_project_indices())
        return f"선택 {n}문항" if n else f"현재 필터 {len(targets)}문항"

    def bulk_add_tag(self):
        self.commit_editor(refresh=False, record=True); targets = self._bulk_targets()
        if not targets: messagebox.showwarning("태그", "선택하거나 현재 필터에 표시된 문항이 없습니다."); return
        tag = simpledialog.askstring("태그 일괄 추가", f"{self._describe_targets(targets)}에 추가할 태그를 입력하세요.")
        if not tag or not tag.strip(): return
        tag, changed = tag.strip(), 0
        for idx in targets:
            q = self.project.questions[idx]
            if tag not in q.tags: q.tags.append(tag); changed += 1
        if changed:
            self.dirty = True; self.refresh_list()
            if self.current_index is not None: self.load_editor(self.current_index)
            self.record_history()
        messagebox.showinfo("태그", f"{changed}문항에 '{tag}' 태그를 추가했습니다.")

    def bulk_set_chapter(self):
        self.commit_editor(refresh=False, record=True); targets = self._bulk_targets()
        if not targets: messagebox.showwarning("Chapter", "선택하거나 현재 필터에 표시된 문항이 없습니다."); return
        chapters = {self.project.questions[i].chapter for i in targets}; current = next(iter(chapters)) if len(chapters) == 1 else ""
        chapter = simpledialog.askstring("Chapter 일괄 변경", f"{self._describe_targets(targets)}의 Chapter를 입력하세요.", initialvalue=current)
        if chapter is None or not chapter.strip(): return
        chapter, changed = chapter.strip(), 0
        for idx in targets:
            q = self.project.questions[idx]
            if q.chapter != chapter: q.chapter = chapter; changed += 1
        if changed:
            self.dirty = True; self.refresh_list()
            if self.current_index is not None: self.load_editor(self.current_index)
            self.record_history()
        messagebox.showinfo("Chapter", f"{changed}문항을 '{chapter}'로 변경했습니다.")

    def bulk_set_status(self, target_status: str):
        self.commit_editor(refresh=False, record=True); targets = self._bulk_targets()
        if not targets: messagebox.showwarning("상태", "선택하거나 현재 필터에 표시된 문항이 없습니다."); return
        target_status = "scored" if target_status == "scored" else "review"; changed = skipped = 0
        for idx in targets:
            q = self.project.questions[idx]
            if target_status == "scored" and (q.answer_index is None or not (0 <= q.answer_index < len(q.choices))): skipped += 1; continue
            if q.status != target_status: q.status = target_status; changed += 1
        if changed:
            self.dirty = True; self.refresh_list()
            if self.current_index is not None: self.load_editor(self.current_index)
            self.record_history()
        if target_status == "scored": messagebox.showinfo("상태", f"Scored 변경 {changed}문항 · 정답 불완전으로 건너뜀 {skipped}문항")
        else: messagebox.showinfo("상태", f"Review로 변경 {changed}문항")

    @staticmethod
    def recovery_path() -> Path:
        root = os.environ.get("LOCALAPPDATA")
        if root: return Path(root) / "ALP" / "BankStudio" / "recovery-v0.3.1.json"
        return Path.home() / ".alp" / "bank-studio" / "recovery-v0.3.1.json"
'''
replacement = addon + '\n\nif __name__ == "__main__":\n    BankStudioV031App().mainloop()\n'
text = text.replace(main_marker, replacement, 1)
SOURCE.write_text(text, encoding="utf-8")
print("Patched ALP Bank Studio source to v0.3.1")
