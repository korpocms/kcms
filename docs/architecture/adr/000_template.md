# ADR: `<Decision Title>`{=html}

-   **Number:** 000
-   **Status:** Proposed
-   **Date:** YYYY-MM-DD
-   **Decision makers:** `<People or team responsible>`{=html}
-   **Related ADRs:** \<Links to related ADRs, if any\>

## Context

Describe the problem, requirement, or situation that necessitates an
architectural decision.

Include relevant background information, constraints, assumptions, and
goals.

This section should explain **why a decision is needed**, without
prematurely prescribing a solution.

## Decision Drivers

List the most important criteria influencing the decision.

Examples:

-   Functional requirements
-   Technical constraints
-   Security requirements
-   Maintainability
-   Extensibility
-   Deployment constraints
-   Performance and scalability
-   Operational complexity
-   Development effort

## Considered Options

Describe the viable alternatives considered.

### Option 1: `<Name>`{=html}

Describe the proposed approach.

**Advantages:**

-   `<Advantage>`{=html}
-   `<Advantage>`{=html}

**Disadvantages:**

-   `<Disadvantage>`{=html}
-   `<Disadvantage>`{=html}

### Option 2: `<Name>`{=html}

Describe the alternative approach.

**Advantages:**

-   `<Advantage>`{=html}

**Disadvantages:**

-   `<Disadvantage>`{=html}

### Option 3: `<Name>`{=html} (Optional)

Additional alternatives can be documented as needed.

## Decision

\<Describe the chosen approach clearly and unambiguously.\>

This section is the authoritative statement of what has been decided.

Include relevant architectural rules, constraints, and implementation
principles.

Where appropriate, distinguish between:

-   Mandatory requirements
-   Recommended practices
-   Explicitly out-of-scope concerns

## Rationale

Explain why the selected option is preferable to the alternatives.

Reference the decision drivers and explain the relevant trade-offs.

The rationale should make the decision understandable to someone who was
not involved in the original discussion.

## Consequences

Document the expected implications of this decision.

### Positive Consequences

-   `<Expected benefit>`{=html}
-   `<Expected benefit>`{=html}

### Negative Consequences / Trade-offs

-   `<Known disadvantage>`{=html}
-   `<Additional complexity or limitation>`{=html}

### Neutral Consequences

-   `<Other relevant implications>`{=html}

## Implementation Notes

Document important implementation guidance, technical constraints, or
conventions resulting from the decision.

This section may include:

-   Relevant technologies or libraries
-   Architectural boundaries
-   Interfaces and contracts
-   Configuration requirements
-   Migration considerations
-   Deployment implications
-   Security considerations

Avoid turning this section into a detailed implementation specification.
Those details belong in technical documentation.

## Security Considerations

Describe relevant security implications.

Consider:

-   Authentication and authorization
-   Data protection
-   Trust boundaries
-   Input validation
-   Privilege requirements
-   Dependency and supply-chain security

If no relevant security implications exist, explicitly state that.

## Open Questions

List unresolved questions that may require further investigation or
future decisions.

-   [ ] `<Open question>`{=html}

If no open questions remain, state that explicitly.

## References

List relevant external documentation, specifications, discussions, or
other ADRs.

-   `<Reference or URL>`{=html}

## Revision History

Record every change to this ADR after its initial proposal. Add the newest
entry at the top. Describe the change in terms of the decision, not the
edited text, for example "Define plugin discovery" rather than "Update
Decision section". Record status changes such as acceptance or
supersession as their own entries.

Once an ADR is accepted, do not change its decision in place. Write a new
ADR, mark this one as superseded, and link to the replacement. Accepted
ADRs only receive clarifications, link fixes, and status changes here.

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  YYYY-MM-DD              `<Change>`{=html}       `<Author>`{=html}
  YYYY-MM-DD              Initial proposal        `<Author>`{=html}

  -----------------------------------------------------------------------
