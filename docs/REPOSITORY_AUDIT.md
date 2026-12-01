# Repository integration audit

As audited on 1 December 2026, the default `main` tip was `85b10e3`. It carries two README updates on top of the earlier platform code. The production source branch `codex/cloudflare-pages-demo` and the public [Cloudflare provenance](https://quantum-atom-lab-ap95671.pages.dev/build-info.json) agreed at `d8d1a64c037d50012884c9cc0ca68973aed1ae37`. The starting GitHub development tip, `0fc9339`, predated four locally committed redesign and Live Atom changes. Git reported a single worktree and no additional remote branches. The working copy had a pre-existing empty implementation report and an untracked status report. Those local edits were kept out of the integration.

## Pull requests

The comparison uses actual head ancestry against the production and development tips, plus the file diffs against each PR's own base. PRs #2–10 have heads contained in both tips, but their heads are outside `main`'s ancestry. GitHub's open state is therefore consistent with their original targets and should be reviewed in that context.

| PR | Head and changed paths | Disposition for integration |
| --- | --- | --- |
| [#2](https://github.com/Ap-95671/atomic-model/pull/2) | `e240162`, 84 paths | Labs, scientific API and accessibility changes are carried into production through the stack. This PR targets `main` and can be reviewed with later default-branch synchronization. |
| [#3](https://github.com/Ap-95671/atomic-model/pull/3) | `addd3d6`, 30 paths | Spin-aware chemistry jobs, geometry and vibration workflows are in the stack and included in the production source. |
| [#4](https://github.com/Ap-95671/atomic-model/pull/4) | `75df851`, 9 paths | Correlated methods, excited-state response and H₂ scans are present in local chemistry. |
| [#5](https://github.com/Ap-95671/atomic-model/pull/5) | `abe25cb`, 14 paths | Spectral dynamics and Lindblad work are present. Later spatial solvers and Live Atom extend the workflow. |
| [#6](https://github.com/Ap-95671/atomic-model/pull/6) | `7c594e7`, 16 paths | Ideal circuits, small H₂ VQE and tight-binding models are present. Browser execution supports the documented subset. |
| [#7](https://github.com/Ap-95671/atomic-model/pull/7) | `d6c0d05`, 64 paths | SDK and CI are present. Current verification and release notes supersede milestone counts. |
| [#8](https://github.com/Ap-95671/atomic-model/pull/8) | `516d716`, 40 paths | Docker and ASGI source are in the stack. Its historically documented Railway activation blocker is separate from Cloudflare deployment. |
| [#9](https://github.com/Ap-95671/atomic-model/pull/9) | `eab2212`, 34 paths | Navigation, cancellation and renderer lifetime changes are already ancestors of production and the development preview. |
| [#10](https://github.com/Ap-95671/atomic-model/pull/10) | `d8d1a64`, 94 paths | Its head is the verified production SHA and a base of draft #12. Its original base is the navigation branch. |
| [#12](https://github.com/Ap-95671/atomic-model/pull/12) | Starting head `0fc9339`, 85 paths | Authoritative draft review into the production branch for the latest development build. |

PRs [#1](https://github.com/Ap-95671/atomic-model/pull/1) and [#11](https://github.com/Ap-95671/atomic-model/pull/11) are recorded as merged. The dispositions above can be used as closure or retargeting notes by the owner. They recognize the difference between source ancestry, an individual GitHub PR's merge state and runtime availability.

## Project and repository settings

The repository links to [Quantum Atom Lab Project #4](https://github.com/users/Ap-95671/projects/4).
It has one public table view, existing statuses and historical PR items.
The repository REST credential allows issue and administration writes. GitHub
GraphQL rejects Projects v2 metadata access without `read:project`; project
mutations require `project`. Keep using this Board ID when configuring views
or adding the new issues. Use the six [milestones](https://github.com/Ap-95671/atomic-model/milestones)
and their issue metadata to organize the Project once write access is available.
Suggested board statuses are Backlog, Planned, In Progress, In Review,
Scientific Validation, Ready for Release, Done and Blocked. A table can display
priority, category, milestone, validation status, execution mode, complexity
and assignee. A roadmap can group by milestone without inventing dates.

Secret scanning and push protection were enabled. Dependabot alerts and security
updates were disabled and there was no dependency-update configuration.
The release audit found no published releases, tags or approved project
license. Private reports can follow the repository’s [security policy](../SECURITY.md).
