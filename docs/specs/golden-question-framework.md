# ALP Golden Question Framework

Golden Question metadata extends the existing question-bank schema without breaking current Study, Exam, Dashboard, or Import Preview consumers.

## Required extension fields

- `terminology`: terminology IDs from `data/terminology.json`
- `pedagogy.conceptId`: stable concept identifier
- `pedagogy.reviewState`: `draft`, `bilingual-draft`, `reviewed`, or `approved`
- `pedagogy.easyExplanation`: learner-friendly explanation in English and Korean
- `pedagogy.wrongChoiceExplanations`: explanation for each option
- `pedagogy.relatedQuestions`: related question IDs

## Review policy

Imported source text and source answers are preserved. Korean translations, simplified explanations, distractor explanations, terminology links, and current-regulation checks are reviewed independently. A question remains `draft` until bilingual content, figures, references, and answer accuracy are verified.

## Content workflow

PDF source → intermediate JSON → bilingual draft → terminology mapping → instructor review → approved Golden Question → active question bank.

## Copyright and provenance

Every transformed question retains publisher, edition, source page, original number, reference, and copyright notice. ALP-added educational content is stored separately from source text wherever practical.
