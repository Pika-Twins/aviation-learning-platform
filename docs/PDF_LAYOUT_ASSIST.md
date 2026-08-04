# PDF Layout Assist

## Purpose

PDF Layout Assist reduces repetitive manual work between PDF Page Renderer and Figure Crop. It proposes a small-angle deskew correction and up to six likely Figure regions on the currently rendered page.

It is an assistive review tool. It does not approve a crop, identify a Figure number, or publish an asset automatically.

## Workflow

1. Open `pdf-page-render.html` and select the source PDF.
2. Render the required page at an appropriate scale.
3. Select **현재 페이지 분석**.
4. Review the proposed correction angle and confidence.
5. Apply the angle only when the page visibly needs correction.
6. Review the blue Figure candidate boxes.
7. Select one candidate, or leave all candidates unselected to transfer the full page.
8. Send the page to Figure Crop.
9. Compare the suggested crop with the original source and adjust the selection manually.
10. Complete Figure metadata and retain the generated crop evidence.

## Deskew method

- The page is reduced so that its longest side is at most 1,000 pixels.
- Pixels are converted to a binary dark/light map using an automatically estimated threshold.
- Horizontal projection concentration is measured from -3 degrees to +3 degrees in 0.25-degree increments.
- The best correction is shown with a relative confidence score.
- Applying a correction rotates the full rendered page canvas. The page is analyzed again after rotation.

The confidence value is a heuristic comparison score. It is not a probability and does not remove the need for visual review.

## Figure candidate method

- The reduced binary page is divided into occupancy cells.
- Nearby dark cells are grouped into connected regions.
- Thin text-line shapes, very small regions, and near-full-page regions are filtered.
- Remaining regions are ranked using area, dark density, shape balance, and cell coverage.
- A maximum of six candidates is shown.

Dense paragraphs, tables, decorative borders, or multi-part diagrams may produce false positives or split candidates. The operator must choose and refine the final crop.

## Evidence

When a selected candidate is transferred to Figure Crop, the handoff retains:

- deskew correction angle and confidence
- whether the correction was applied
- candidate count
- selected candidate ID and score
- pixel crop coordinates
- normalized crop coordinates
- detection method identifiers

The Figure asset stores this under `source.extractionAssist`. Its review reasons include `Automatic layout assist verification required`.

## Device and privacy model

- All analysis runs in the browser.
- No page pixels are uploaded.
- Analysis uses a reduced image to limit CPU and memory use.
- The final handoff uses the existing IndexedDB rendered-page record.
- Page and crop evidence continue to expire or persist according to the existing PDF Page Renderer and Figure Crop rules.

## Boundaries

This increment does not provide:

- perspective correction
- automatic page-edge detection
- table structure recognition
- caption-to-Figure association
- automatic Figure number recognition
- multiple candidate export in one action
- automatic acceptance or publication

Pages with severe perspective distortion, photographs, low contrast, or complex multi-column layouts should use manual Figure Crop review.
