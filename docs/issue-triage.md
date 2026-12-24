# Issue labels and triage

Use labels to describe an issue's kind, affected area, and relevant program or technology. Keep the set small: apply a type label, the applicable area labels, and a program label only when relevant. Labels are not ownership or status indicators.

## Label taxonomy

| Group | Labels | Meaning |
|---|---|---|
| Type | `bug`, `enhancement`, `documentation` / `docs`, `question`, `security` | What kind of work or report the issue represents. `docs` is the short-form documentation label. |
| Workflow | `good first issue`, `help wanted` | `good first issue` is scoped for a newcomer; `help wanted` invites contributors to take on the work. |
| Priority | `critical` | Blocks a release or puts funds, accounts, or core flows at risk. Reserve it for the P0 cases below. |
| Area | `backend`, `frontend`, `contracts`, `devops`, `testing`, `refactor`, `accessibility`, `ux`, `performance`, `i18n`, `code-quality`, `api`, `db`, `e2e`, `ci`, `observability`, `admin`, `seo` | The affected subsystem or engineering concern. Apply only labels that help route or filter the work. |
| Technology | `stellar`, `soroban`, `blockchain`, `auth` | The relevant platform or technical domain; pair with an area label when useful. |
| Program | `Stellar Wave` | Work tracked as part of the Stellar Wave program. |
| Resolution | `duplicate`, `invalid`, `wontfix` | Use when maintainers have confirmed the corresponding disposition; these are not intake or priority labels. |

## Priority guidance

`critical` is the repository's only priority label. Do not treat other labels as priority levels. During triage, maintainers can record P1-P3 in the issue discussion or backlog ordering until matching labels are introduced.

| Priority | Guidance |
|---|---|
| P0 — Critical | Apply `critical` when a release is blocked or funds, accounts, security, or an essential user flow is at risk. Escalate promptly and agree on an owner and mitigation. |
| P1 — High | A severe defect or dependency is likely to block the next release or a major user journey, with no reasonable workaround. Schedule ahead of normal backlog work. |
| P2 — Normal | Valuable, scoped work with a practical workaround or no immediate release impact. This is the default priority for accepted backlog items. |
| P3 — Low | Low-risk polish, optional improvements, or work with limited user impact. Keep it behind higher-impact issues. |

Assess both impact and urgency. A security report or a label such as `enhancement` does not automatically make an issue P0; use `critical` only when its definition is met.

## Triage steps

1. Confirm the report is actionable and not already tracked. Add a concise title, context, and verifiable acceptance criteria.
2. Apply one type label and only the relevant area or technology labels. Add `Stellar Wave` when the work belongs to that program.
3. Set a priority using the guidance above. Apply `critical` only for P0; record P1-P3 in the discussion or backlog order.
4. Add `good first issue` only after the work is sufficiently bounded and has no hidden prerequisite. Use `help wanted` when additional contributors are welcome.
5. Apply `duplicate`, `invalid`, or `wontfix` only after confirming that disposition, and explain it in the issue.

For pull requests, apply the relevant area and program labels when available. Keep issue disposition labels off active work.
