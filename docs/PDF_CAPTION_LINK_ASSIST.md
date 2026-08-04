# PDF Caption Link Assist

## Purpose

PDF Caption Link Assist separates positioned PDF text into lines and page blocks, detects Figure captions, and proposes a relationship between each numbered caption and a Figure candidate from PDF Layout Assist.

It is a review aid. It does not prove that a caption belongs to a candidate, replace source review, or publish a Figure automatically.

## Supported references

The deterministic reference parser recognizes forms including:

- `Figure 127`
- `Figure No. 127A`
- `Fig. 127`
- `그림 127`
- `도표 127A`
- `127번 그림`
- `127번 도표`

References are normalized to a numeric Figure number with an optional alphabetic suffix, such as `127A`.

## Text-layer workflow

1. Render a PDF page in `pdf-page-render.html`.
2. Run **현재 페이지 분석** to generate Figure candidates.
3. Select **텍스트 레이어 캡션 분석**.
4. PDF.js positioned text items are grouped into lines.
5. Nearby non-caption lines are grouped into body blocks.
6. Lines containing a supported Figure reference become caption blocks.
7. Captions are ranked against Figure candidates using vertical distance, horizontal overlap, center alignment, and candidate score.
8. Select one caption–Figure relationship to accept it as a handoff suggestion.
9. Confirm the number and crop again in Figure Crop.

## Image-PDF fallback

When a PDF page has no useful embedded text:

1. Generate Figure candidates first.
2. Choose the caption OCR language: English or English + Korean.
3. Select **후보 주변 캡션 OCR**.
4. The application creates narrow bands immediately below and above the top four Figure candidates.
5. One Tesseract worker processes the bands sequentially.
6. Processing stops for a candidate after a supported numbered caption is found.
7. Temporary OCR canvases are released after each band.

The fallback does not OCR the complete page and does not retain band images. Only recognized caption text and evidence are retained.

## Link scoring

A relationship score combines:

- distance between the caption and candidate
- horizontal overlap
- center alignment
- preference for a caption below the Figure
- the original Figure-candidate score

For OCR bands, the candidate is already known from the sampled band and OCR confidence contributes to the proposal score.

Scores are heuristic ranking values, not probabilities.

## Handoff and evidence

A selected relationship stores:

- normalized Figure reference and number
- optional suffix
- complete caption text
- text-layer or OCR-band source
- OCR confidence when available
- linked Figure candidate ID
- relationship score
- above/below relationship
- distance and overlap evidence
- caption rectangle
- page block counts

Figure Crop automatically fills the Figure number only when the field is empty. If the question reference and detected caption number disagree, the existing question reference is retained and a conflict warning is shown.

The Figure asset stores the evidence under:

```text
source.extractionAssist.captionLink
```

The asset review reasons include:

```text
Automatic caption linkage verification required
```

## Privacy and device constraints

- PDF pages and OCR bands remain in the browser.
- No page images are uploaded.
- Text-layer extraction uses PDF.js in the browser.
- Caption OCR uses the existing pinned Tesseract.js worker.
- OCR bands are limited to the top four Figure candidates.
- Bands are processed sequentially to reduce iPad memory pressure.
- Temporary band canvases are cleared immediately after recognition.

## Boundaries

This increment does not provide:

- semantic understanding of a diagram
- guaranteed caption-to-Figure association
- caption recognition without a Figure number
- caption translation
- automatic title or alt-text generation
- Figure-number inference from question order
- table-cell or multi-panel Figure structure recognition
- automatic publication approval

All proposed links must be compared with the original page before the asset can become ready.
