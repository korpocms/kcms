# Fixture Rule Matrix

The fixture rules in ../MetaRules enforce these rows.

| ID | Rule | Scope | Enforcement | Automated in |
| --- | --- | --- | --- | --- |
| ARCH-01 | Allowed: a PHP rule enforces the row. | PHP and React/TypeScript | `CurlStaysInNetwork`. | PHP, TypeScript |
| ARCH-02 | Forbidden: the row names PHP, but no PHP rule enforces it. | PHP | None. | PHP |
| ARCH-03 | Forbidden: a PHP rule enforces a row that does not name PHP. | React/TypeScript | `EnforcesUnlistedRules`. | TypeScript |
| ARCH-04 | Allowed: a row that only review covers. | PHP | A review rule. | — |
