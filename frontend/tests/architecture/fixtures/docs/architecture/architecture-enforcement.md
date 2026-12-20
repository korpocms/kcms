# Fixture Rule Matrix

The fixture rules in rules/ enforce these rows.

| ID | Rule | Scope | Enforcement | Automated in |
| --- | --- | --- | --- | --- |
| ARCH-01 | Allowed: a TypeScript rule enforces the row. | PHP and React/TypeScript | `FetchStaysInNetwork`. | PHP, TypeScript |
| ARCH-02 | Forbidden: the row names TypeScript, but no TypeScript rule enforces it. | React/TypeScript | None. | TypeScript |
| ARCH-03 | Forbidden: a TypeScript rule enforces a row that does not name TypeScript. | PHP | `EnforcesUnlistedRules`. | PHP |
| ARCH-04 | Allowed: a row that only review covers. | PHP | A review rule. | — |
