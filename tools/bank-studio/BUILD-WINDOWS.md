# ALP Bank Studio v0.2.0 — Windows single EXE

This directory is an isolated build input for the standalone Bank Studio tool.
It does not modify or package the Aviation Learning Platform 1.2.6 application payload.

The Windows CI job reconstructs the staged v0.2.0 source, verifies its SHA-256, runs a parser smoke test, packages it with PyInstaller `--onefile --windowed`, validates the PE/MZ header, launches the GUI for a smoke test, and uploads the EXE plus SHA-256.

Staged source SHA-256 used by the reproducible Windows build: `4f87c8e96ea56effde8fb8a922d204def862d89c437e10521c149055e98e2df4`.

Bank Studio remains OCR-free: it reads text-layer/OCR-completed PDFs and allows manual editing before exporting `.alpbank` files.
