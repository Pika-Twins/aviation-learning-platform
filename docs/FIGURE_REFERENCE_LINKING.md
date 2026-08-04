# Figure Reference Linking

Content Studio detects Figure references in English and Korean question content and requires each reference to be linked before review.

## Detected conventions

- `Refer to Figure 127.`
- `See Fig. 126.`
- `Figure No. 128`
- `그림 127을 참조`
- `도표 126`
- `127번 그림`
- Optional suffixes such as `Figure 128A`

References are deduplicated across English questions, Korean questions, and explanations.

## Matching order

Candidate assets are scored using:

1. exact `source.figure` match
2. existing `usage.questionIds` relationship
3. `ready` asset status
4. an Asset ID beginning with the Figure number

The highest-scoring asset is shown as the primary recommendation. Up to three candidates are displayed.

## Content Studio workflow

1. Open a question in `content-studio.html`.
2. The Figure Evidence panel scans the bilingual question and explanation.
3. Choose a recommended asset or use **추천 Figure 모두 연결**.
4. Use **연결 해제** to remove an incorrect relationship.
5. When no matching asset exists, open Figure Crop from the missing-reference row.
6. Figure Crop receives the Figure number and question ID through the URL.
7. Register the cropped draft in Figure Editor and return to the question.

## Review gate

A question containing a Figure reference cannot be sent to the Review Queue while:

- no matching Figure asset exists; or
- a matching Figure asset exists but is not connected.

After connection, the existing Evidence Gate still checks extraction status, source evidence, and review readiness. Linking a draft or pending asset therefore does not bypass Figure review.

## Local asset registry

Figure Crop and Figure Editor store their browser-local registry under `alp-media-assets-editor-v1`. Content Studio merges that registry over `data/media-assets.json` before loading media options, so newly cropped assets can be linked without manually editing JSON first.

The final `media-assets.json` export and repository image file remain explicit operator actions.
