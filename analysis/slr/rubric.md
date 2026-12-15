# SLR quality appraisal (JOIV revision, Reviewer A point 2)

Three separate judgements are recorded for each of the 45 included studies (`matrix.csv`):

1. **Inclusion gate (QA, 0–5)**: the five criteria applied at screening on 28 October 2026, unchanged:
   clear aim (QA1), architecture or method described (QA2), prototype or implementation present (QA3),
   quantitative or qualitative evaluation reported (QA4), limitations discussed (QA5); each 0 / 0.5 / 1;
   threshold 3.0.
2. **Technical evidence (TE, 0–6)**: six dimensions, applied only to design, prototype and implementation
   studies (29 of 45). Surveys, qualitative studies and reviews are marked not applicable.
3. **Relevance**: *direct* (halal meat or livestock traceability, stream A) or *analogous* (Islamic social
   finance distribution, streams B and C). Relevance never enters QA or TE.

## Technical-evidence rubric (each dimension 0 / 0.5 / 1)

| Dimension | 1 | 0.5 | 0 |
| --- | --- | --- | --- |
| T1 Architecture transparency | Platform, consensus, components and data model or contract functions named | Platform or components at a high level only | No system architecture |
| T2 Validation methodology | Stated protocol with quantitative outcome and setup (e.g. benchmark tool, controlled experiment, validated instrument with n and reliability) | Informal or under-specified: demo, black-box tests, interviews or small n without reliability | None |
| T3 Security evaluation | Explicit threat model and at least one empirical test, formal verification or audit | Empirical testing without a threat model, or analysis of specific attack scenarios | Generic claims (immutability, tamper-proof) or nothing |
| T4 Performance measurement | Measured throughput, latency or cost with tool and setup reported | Partial: cost only, simulator output, charts without values, or numbers without setup | None, or vendor figures only |
| T5 Reproducibility | Source code or dataset publicly available | Data on request, or supplementary material described without a link | None |
| T6 Real-deployment evidence | Used by a real organisation with real transactions (pilot or production) | Evaluated with a real organisation's actors or data, but not operating | Laboratory, simulation or conceptual |

## Procedure

- Rater 1 scored the 29 design studies from the text accessible in December 2026 (16 full text, 6 partial,
  6 abstract only); A9 was not accessible and is left for the second rater. The evidence basis and a
  one-line justification are recorded per study. These draft scores were prepared with AI assistance and
  must be checked by the first author against the papers before submission.
- A second rater (co-author) scores the same 29 studies independently in `penilaian_rater2.xlsx` (built by
  `make_rater2_sheet.py`; it contains no rater-1 score) or `rater2.csv`. `kappa.py` then reports percent
  agreement, Cohen's kappa and linearly weighted kappa per dimension and pooled over the 28 studies scored by
  both raters (95% bootstrap intervals over studies) and lists the disagreements, which are resolved by
  discussion. A9 enters the matrix from the second rater's scores after that discussion.
- Second pass used (15 December 2026): no co-author was available, so a second AI-assisted pass, run by separate
  agents that never saw `matrix.csv` and read the papers again, scored the 29 studies (`rater2_ai.csv`: 9 full
  text, 12 partial, 7 abstract, A9 not accessible; one-line evidence per study). `kappa.py rater2_ai.csv` gives
  Cohen's kappa 0.76 (95% CI 0.67-0.83) and linear weighted kappa 0.79 over 168 paired ratings of 28 studies,
  lowest for T1 architecture transparency (0.16) and T3 security (0.36); see `kappa.md`. Both passes are
  AI-assisted, which the manuscript states; the first author resolves the 23 differences against the papers
  and updates `matrix.csv`. `penilaian_rater2.xlsx` remains available for a human second rater.

## Threshold justification and sensitivity

The gate of 3.0 out of 5 requires that a study meet the majority of the criteria, in line with
majority-of-criteria cut-offs common in software-engineering reviews. Because QA3 rewards design studies,
the gate is reported together with a sensitivity analysis (`summary.md`): at 3.0, 3.5 and 4.0 the review keeps
45, 28 and 19 studies (28, 20 and 14 design studies with a TE score). At every threshold, at most 3 design
studies report any security evaluation, at most 5 any performance measurement, 1 public code, and 1–2 an
operating deployment, so the gaps reported in the synthesis do not depend on the threshold.
