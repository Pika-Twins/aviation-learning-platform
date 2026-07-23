# Golden Dataset Batch Workflow

## Create the next batch

```bash
npm run report:golden
npm run create:golden
```

The generator reads the current files in `data/golden`, finds the next missing question range, and creates:

- a JSON authoring skeleton in `data/golden`
- a Markdown checklist in `docs/golden-batches`

Existing files are never overwritten unless `--force` is supplied.

## Select a batch or file name

```bash
npm run create:golden -- --batch GOLDEN-BATCH-02
npm run create:golden -- --batch GOLDEN-BATCH-02 --file faa-airspace-026-035.json
```

Use `--force` only when intentionally regenerating an untouched scaffold. It can overwrite work.

## Authoring sequence

1. Enter the original English question, choices, answer, and explanation.
2. Record publisher, edition, page, original question number, and regulatory reference.
3. Complete the Korean translation and explanation.
4. Add concept, terminology, media, tags, and related-question links.
5. Resolve pending figure extraction or document the permitted-use review state.
6. Complete aviation-instructor review and update `review.status`.
7. Run the quality gates.

```bash
npm run validate:golden
npm run report:golden
npm test
```

Before release, run:

```bash
npm run validate:golden:strict
npm run check:release
```

## Scaffold safety

A generated scaffold intentionally fails Golden Dataset quality validation until its empty authoring fields are completed. Do not commit an empty scaffold to a release branch merely to increase the question count.
