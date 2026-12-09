---
index: '02'
title: 'AI Vendor Policy Intelligence'
categoryLabel: 'Independent project'
timelineOrStatus: 'In development'
isInDevelopment: true
disclosureScope: 'public'
scopeBadge: 'Foundations implemented · Evaluation ahead'
scopeNotice: 'Active independent build: HTML-to-Markdown normalization and structured schemas are implemented below; automated model benchmarking and public accuracy figures are not yet measured.'
leadQuestion: 'Can an AI system read a vendor privacy policy, quote its actual commitments and cleanly tell us when the text is too vague to say yes or no?'
diagramId: 'policy-lens'
implementedItems:
  - 'HTML-to-Markdown normalization parser (Python, BeautifulSoup, Markdownify)'
  - 'Structured Pydantic findings schema capturing commitment verdict, quoted scope and ambiguity markers'
  - 'Draft evaluation rubric and six test cases covering model training, retention, vagueness and conflicting terms'
plannedItems:
  - 'Model extraction pipeline execution against the draft evaluation suite'
  - 'Measured accuracy and failure-mode error taxonomy (no benchmark asserted yet)'
  - 'Lightweight review interface restricted to public or clearly synthetic policy examples'
stackLabel: 'Foundation stack'
stackItems:
  - 'Python'
  - 'BeautifulSoup'
  - 'Markdownify'
  - 'Pydantic'
sections:
  - id: 'the-problem'
    label: '01 / The problem'
  - id: 'why-i-started-with-structure'
    label: '02 / Starting with structure'
  - id: 'where-policy-extraction-misleads'
    label: '03 / Where extraction misleads'
  - id: 'technical-choices-so-far'
    label: '04 / Technical choices'
  - id: 'implemented-vs-planned-status'
    label: '05 / Implemented vs. planned'
  - id: 'current-status-and-next-steps'
    label: '06 / Status & next steps'
seoTitle: 'AI Vendor Policy Intelligence · Case Study | Vighnesh Nama'
seoDescription: 'Document intelligence project extracting quoted training and retention commitments from vendor policies without guessing past ambiguous evidence.'
order: 2
---

## The problem

Privacy policies and AI product addenda almost never give a straight yes or no on data training or retention. Enterprise workspace commitments often live on one page while consumer product-improvement clauses live on another, buried inside dense legal prose.

When a typical summarizer tries to help, it tends to flatten those distinctions into confident sounding answers, dropping product scope or guessing `"does not train"` when the policy actually says something deliberately open-ended.

## Why I started with structure

When I kicked off this project, I resisted wiring up an LLM extractor first. If the output schema only leaves room for booleans (`true` or `false`), any model will eventually guess when it encounters vague wording.

So I started with the ingestion cleaner, strict schema rules and six adversarial test cases designed specifically around uncertainty and clause tension before running a single benchmark.

## Where policy extraction misleads

Across sample policy structures, three errors matter much more than raw text recall:

- **Scope laundering (`ERR-02A`):** Reading `"we do not train on business workspace data"` and generalizing that promise to all plans ignores product boundaries.
- **Forcing vague prose into a verdict (`ERR-02B`):** Standard clauses like `"process information to provide and improve services"` give zero explicit training guarantee. A disciplined system has to return **`unknown`** rather than guessing.
- **Flattening cross-page tension (`ERR-02C`):** Product terms and general privacy policies sometimes pull in opposite directions. Flagging **potential tension or scope precedence** is far more honest than forcing a binary answer.

## Technical choices so far

1. **Convert HTML to structured Markdown first (`BeautifulSoup` + `Markdownify`):** Cleaning out header chrome and layout clutter before extraction preserves section titles and list hierarchy cleanly.
2. **Make uncertainty explicit inside `Pydantic` (`explicit`, `unknown`, `potential_tension`):** Requiring quoted excerpts and explicit scope tags alongside every verdict keeps downstream code from trusting ungrounded guesses. The tradeoff is slightly stricter parser rejection in exchange for inspectable outputs.
3. **Lock test rubrics before tuning models:** Designing edge cases around ambiguity and conflict upfront prevents tuning metrics around whichever model happens to sound convincing first.

## Implemented vs. planned status

Everything built vs. planned is kept strictly separate below: document normalization, Pydantic schemas and the six-case evaluation rubric are implemented today, while running extraction models, measuring real error rates and building a review UI are planned next.

## Current status and next steps

Because model evaluation has not started yet, there is no accuracy claim, no benchmark number and no published repository URL yet. Next up is evaluating candidate extraction pipelines against the six rubric cases and logging exact failure patterns cleanly.

To explore how these scope, uncertainty, and cross-clause conflict rules behave on synthetic policy examples, inspect the deterministic [Evidence Extraction simulator](/lab/evidence-extraction/) in the Interactive Lab.
