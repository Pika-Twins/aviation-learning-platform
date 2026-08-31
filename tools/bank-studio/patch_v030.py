#!/usr/bin/env python3
"""Patch the frozen ALP Bank Studio v0.2.0 source into v0.3.0.

The v0.2.0 source remains byte-for-byte preserved in src/bank_studio.py.part00..06.
This patch is intentionally additive so the stable v0.2.0 build can always be
reconstructed independently.
"""

from pathlib import Path

SOURCE = Path(__file__).with_name("bank_studio.py")
text = SOURCE.read_text(encoding="utf-8")

old_version = 'APP_VERSION = "0.2.0"'
if old_version not in text:
    raise SystemExit("Expected Bank Studio v0.2.0 source marker was not found")
text = text.replace(old_version, 'APP_VERSION = "0.3.0"', 1)

main_marker = 'if __name__ == "__main__":\n    BankStudioApp().mainloop()\n'
if main_marker not in text:
    raise SystemExit("Expected v0.2.0 main entry point was not found")

addon = r'''

# ---------- v0.3.0 workflow layer ----------
def question_matches_filter(q: Question, query: str = "", status: str = "all") -> bool:
    """Pure helper used by the v0.3.0 review queue and regression tests."""
    status = (status or "all").strip().lower()
    is_scored = q.status == "scored" and q.answer_index is not None
    if status == "review" and is_scored:
        return False
    if status == "scored" and not is_scored:
        return False
    needle = re.sub(r"\s+", " ", (query or "").strip()).casefold()
    if not needle:
        return True
    haystack = " ".join([
        q.stable_id or "",
        q.original_number or "",
        q.question or "",
        q.chapter or "",
        " ".join(q.tags or []),
        " ".join(q.choices or []),
    ]).casefold()
    return needle in haystack


class BankStudioV03App(BankStudioApp):
    """v0.3.0 adds a practical manual-review workflow without changing alpbank 1.1."""

    AUTOSAVE_INTERVAL_MS = 20_000

    def __init__(self):
        self.alpproj_path = ""
        self.visible_indices: List[int] = []
        self._autosave_job = None
        super().__init__()
        self._offer_recovery()
        self._schedule_autosave()

    def _build_ui(self):
        super()._build_ui()

        # A compact review queue is inserted directly above the existing list.
        mid = self.q_list.master
        self.filter_query_var = tk.StringVar()
        self.filter_status_var = tk.StringVar(value="전체")
        fbar = ttk.Frame(mid)
        fbar.pack(fill="x", pady=(0, 4), before=self.q_list)
        ttk.Entry(fbar, textvariable=self.filter_query_var, width=18).pack(side="left", fill="x", expand=True)
        ttk.Combobox(
            fbar,
            textvariable=self.filter_status_var,
            state="readonly",
            values=["전체", "Review", "Scored"],
            width=9,
        ).pack(side="left", padx=(4, 2))
        ttk.Button(fbar, text="다음 Review", command=self.go_next_review).pack(side="left", padx=2)
        ttk.Button(fbar, text="태그+", command=self.bulk_add_tag).pack(side="left", padx=2)

        self.filter_query_var.trace_add("write", lambda *_: self.refresh_list())
        self.filter_status_var.trace_add("write", lambda *_: self.refresh_list())

        # Keep the legacy File menu intact and add a dedicated project workflow.
        men = self.nametowidget(self.cget("menu"))
        pm = tk.Menu(men, tearoff=0)
        men.add_cascade(label="프로젝트", menu=pm)
        pm.add_command(label=".alpproj 열기", command=self.open_alpproj)
        pm.add_command(label=".alpproj 저장", command=self.save_alpproj, accelerator="Ctrl+S")
        pm.add_command(label="다른 이름으로 저장", command=lambda: self.save_alpproj(save_as=True))
        pm.add_separator()
        pm.add_command(label="다음 Review", command=self.go_next_review, accelerator="Ctrl+Enter")
        pm.add_command(label="현재 필터 문항에 태그 추가", command=self.bulk_add_tag)
        pm.add_separator()
        pm.add_command(label="복구 파일 위치 열기", command=self.show_recovery_path)

        self.bind_all("<Control-s>", self.save_alpproj)
        self.bind_all("<Control-Return>", self.save_and_next_review)

    # ---------- review queue ----------
    def _filter_status_key(self) -> str:
        value = getattr(self, "filter_status_var", tk.StringVar(value="전체")).get()
        return {"Review": "review", "Scored": "scored"}.get(value, "all")

    def _filters_active(self) -> bool:
        return bool(self.filter_query_var.get().strip()) or self._filter_status_key() != "all"

    def refresh_list(self):
        if not hasattr(self, "q_list") or not hasattr(self, "filter_query_var"):
            return super().refresh_list()
        self.q_list.delete(0, "end")
        self.visible_indices = []
        query = self.filter_query_var.get()
        status = self._filter_status_key()
        for idx, q in enumerate(self.project.questions):
            if not question_matches_filter(q, query, status):
                continue
            self.visible_indices.append(idx)
            mark = "✓" if q.status == "scored" and q.answer_index is not None else "⚠"
            fig = "▣" if q.figures else " "
            stem = re.sub(r"\s+", " ", q.question)[:48]
            self.q_list.insert("end", f"{mark}{fig} Q{idx+1:03d}  {stem}")
        qa = qa_project(self.project)
        shown = len(self.visible_indices)
        total = len(self.project.questions)
        self.summary_label.config(
            text=f"표시 {shown}/{total} · Scored {qa['scored']} · Review {qa['review']} · Figure {len(self.project.assets)}"
        )
        if self.current_index is not None and self.current_index in self.visible_indices:
            pos = self.visible_indices.index(self.current_index)
            self.q_list.selection_set(pos)
            self.q_list.see(pos)

    def on_question_select(self, event=None):
        sel = self.q_list.curselection()
        if not sel:
            return
        pos = sel[0]
        if not (0 <= pos < len(self.visible_indices)):
            return
        idx = self.visible_indices[pos]
        if self.current_index is not None and idx != self.current_index:
            self.commit_editor(refresh=False, record=True)
        self.current_index = idx
        self.load_editor(idx)
        q = self.project.questions[idx]
        if self.pdf_doc and q.page:
            self.pdf_page = max(0, min(len(self.pdf_doc) - 1, q.page - 1))
            self.render_pdf()

    def select_index(self, idx: int):
        if not (0 <= idx < len(self.project.questions)):
            return
        if idx not in self.visible_indices:
            self.filter_query_var.set("")
            self.filter_status_var.set("전체")
            self.refresh_list()
        if idx not in self.visible_indices:
            return
        pos = self.visible_indices.index(idx)
        self.q_list.selection_clear(0, "end")
        self.q_list.selection_set(pos)
        self.q_list.see(pos)
        self.current_index = idx
        self.load_editor(idx)
        q = self.project.questions[idx]
        if self.pdf_doc and q.page:
            self.pdf_page = max(0, min(len(self.pdf_doc) - 1, q.page - 1))
            self.render_pdf()

    def list_drag_start(self, event):
        if self._filters_active():
            self.drag_index = None
            return "break"
        return super().list_drag_start(event)

    def list_drag_motion(self, event):
        if self._filters_active():
            return "break"
        return super().list_drag_motion(event)

    def list_drag_end(self, event):
        if self._filters_active():
            self.drag_index = None
            return "break"
        return super().list_drag_end(event)

    def go_next_review(self, event=None):
        self.commit_editor(refresh=False, record=True)
        total = len(self.project.questions)
        if not total:
            return "break"
        start = self.current_index if self.current_index is not None else -1
        for step in range(1, total + 1):
            idx = (start + step) % total
            q = self.project.questions[idx]
            if q.status != "scored" or q.answer_index is None:
                self.filter_query_var.set("")
                self.filter_status_var.set("Review")
                self.refresh_list()
                self.select_index(idx)
                return "break"
        messagebox.showinfo("Review", "모든 문항이 Scored 상태입니다.")
        return "break"

    def save_and_next_review(self, event=None):
        self.commit_editor(record=True)
        self._write_recovery()
        return self.go_next_review()

    def bulk_add_tag(self):
        self.commit_editor(refresh=False, record=True)
        targets = list(self.visible_indices)
        if not targets:
            messagebox.showwarning("태그", "현재 필터에 표시된 문항이 없습니다.")
            return
        tag = simpledialog.askstring("태그 일괄 추가", f"현재 표시된 {len(targets)}문항에 추가할 태그를 입력하세요.")
        if not tag or not tag.strip():
            return
        tag = tag.strip()
        changed = 0
        for idx in targets:
            q = self.project.questions[idx]
            if tag not in q.tags:
                q.tags.append(tag)
                changed += 1
        if changed:
            self.dirty = True
            self.refresh_list()
            if self.current_index is not None:
                self.load_editor(self.current_index)
            self.record_history()
        messagebox.showinfo("태그", f"{changed}문항에 '{tag}' 태그를 추가했습니다.")

    # ---------- editable project files ----------
    def _project_payload(self) -> dict:
        self.commit_editor(refresh=False, record=False)
        self.sync_header()
        return {
            "format": "alpproj",
            "formatVersion": "1.0",
            "studioVersion": APP_VERSION,
            "savedAt": __import__("datetime").datetime.now().astimezone().isoformat(),
            "pdfPath": self.pdf_path,
            "currentIndex": self.current_index,
            "project": project_dict(self.project),
        }

    @staticmethod
    def _atomic_json_write(path: Path, payload: dict):
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(path.suffix + ".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(tmp, path)

    def save_alpproj(self, event=None, save_as=False):
        if save_as or not self.alpproj_path:
            path = filedialog.asksaveasfilename(
                defaultextension=".alpproj",
                filetypes=[("ALP Bank Studio Project", "*.alpproj")],
                initialfile=f"{self.project.bank_id}-v{self.project.version}.alpproj",
            )
            if not path:
                return "break"
            self.alpproj_path = path
        try:
            self._atomic_json_write(Path(self.alpproj_path), self._project_payload())
            self.dirty = False
            self._clear_recovery()
            self.title(f"ALP Bank Studio {APP_VERSION} · {Path(self.alpproj_path).name}")
        except Exception as e:
            messagebox.showerror("프로젝트 저장 실패", str(e))
        return "break"

    def _close_pdf_doc(self):
        try:
            if self.pdf_doc:
                self.pdf_doc.close()
        except Exception:
            pass
        self.pdf_doc = None
        self.pdf_path = ""

    def _silent_relink(self, path: str):
        if not path or not os.path.isfile(path):
            return
        try:
            digest = sha256_file(path)
            if self.project.source_sha256 and digest != self.project.source_sha256:
                return
            doc = fitz.open(path)
            self.pdf_doc = doc
            self.pdf_path = path
            self.pdf_page = 0
        except Exception:
            self._close_pdf_doc()

    def _load_project_payload(self, payload: dict, source_path: str = ""):
        raw_project = payload.get("project", payload)
        project = project_from_dict(raw_project)
        pdf_path = payload.get("pdfPath", "") if isinstance(payload, dict) else ""
        current_index = payload.get("currentIndex") if isinstance(payload, dict) else None
        self._close_pdf_doc()
        self.project = project
        self.current_index = current_index if isinstance(current_index, int) and 0 <= current_index < len(project.questions) else None
        self.alpproj_path = source_path
        self.filter_query_var.set("")
        self.filter_status_var.set("전체")
        self._silent_relink(pdf_path)
        self.dirty = False
        self.refresh_all()
        if self.current_index is not None:
            self.select_index(self.current_index)
        self.render_pdf()
        self.reset_history()
        if source_path:
            self.title(f"ALP Bank Studio {APP_VERSION} · {Path(source_path).name}")

    def open_alpproj(self):
        if self.dirty and not messagebox.askyesno("확인", "저장하지 않은 변경이 있습니다. 다른 프로젝트를 열까요?"):
            return
        path = filedialog.askopenfilename(filetypes=[("ALP Bank Studio Project", "*.alpproj"), ("JSON", "*.json")])
        if not path:
            return
        try:
            payload = json.loads(Path(path).read_text(encoding="utf-8"))
            self._load_project_payload(payload, path)
            self._clear_recovery()
        except Exception as e:
            messagebox.showerror("프로젝트 열기 실패", str(e))

    # ---------- crash/restart recovery ----------
    @staticmethod
    def recovery_path() -> Path:
        root = os.environ.get("LOCALAPPDATA")
        if root:
            return Path(root) / "ALP" / "BankStudio" / "recovery-v0.3.0.json"
        return Path.home() / ".alp" / "bank-studio" / "recovery-v0.3.0.json"

    def _write_recovery(self):
        if not self.dirty:
            return
        try:
            self._atomic_json_write(self.recovery_path(), self._project_payload())
        except Exception:
            # Recovery must never interrupt editing.
            pass

    def _clear_recovery(self):
        try:
            self.recovery_path().unlink(missing_ok=True)
        except Exception:
            pass

    def _schedule_autosave(self):
        try:
            if self.winfo_exists():
                self._write_recovery()
                self._autosave_job = self.after(self.AUTOSAVE_INTERVAL_MS, self._schedule_autosave)
        except Exception:
            self._autosave_job = None

    def _offer_recovery(self):
        path = self.recovery_path()
        if not path.exists():
            return
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            count = len(payload.get("project", {}).get("questions", []))
            saved_at = payload.get("savedAt", "")
        except Exception:
            self._clear_recovery()
            return
        if messagebox.askyesno("작업 복구", f"이전 편집 작업 복구본이 있습니다.\n{count}문항 · {saved_at}\n\n복구할까요?"):
            try:
                self._load_project_payload(payload, "")
                self.dirty = True
            except Exception as e:
                messagebox.showerror("복구 실패", str(e))
        else:
            self._clear_recovery()

    def show_recovery_path(self):
        messagebox.showinfo("복구 파일", str(self.recovery_path()))

    def export_bank(self):
        super().export_bank()
        if not self.dirty:
            self._clear_recovery()

    def open_alpbank(self):
        super().open_alpbank()
        if not self.dirty:
            self.alpproj_path = ""
            self._clear_recovery()

    def new_bank(self):
        before = self.project
        super().new_bank()
        if self.project is not before:
            self.alpproj_path = ""
            self._clear_recovery()

    def on_close(self):
        self.commit_editor(record=True)
        if self.dirty:
            self._write_recovery()
            if not messagebox.askyesno("종료", "저장하지 않은 변경이 있습니다.\n복구본을 남긴 채 종료할까요?"):
                return
        else:
            self._clear_recovery()
        try:
            if self._autosave_job is not None:
                self.after_cancel(self._autosave_job)
        except Exception:
            pass
        self._close_pdf_doc()
        self.destroy()
'''

replacement = addon + '\n\nif __name__ == "__main__":\n    BankStudioV03App().mainloop()\n'
text = text.replace(main_marker, replacement, 1)
SOURCE.write_text(text, encoding="utf-8")
print("Patched ALP Bank Studio source to v0.3.0")
