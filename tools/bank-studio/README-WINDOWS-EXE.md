# ALP Bank Studio Windows single-EXE build

This branch packages ALP Bank Studio v0.2.0 as one self-contained Windows x64 executable.

- No Python installation required for end users.
- OCR is intentionally not included.
- Text-layer/OCR-completed PDFs are supported for automatic parsing.
- Image-only PDFs can still be viewed as reference, but are not OCR-processed.
- Aviation Learning Platform 1.2.6 is not modified by this Bank Studio packaging work.

The Windows build is produced by GitHub Actions using Python 3.12 x64 and PyInstaller one-file/windowed mode. CI verifies the reconstructed source SHA-256, parser import, PE header, minimum executable size, SHA-256 output, and a GUI launch smoke test before uploading the artifact.
