# Repository integration audit

## Independent completion audit on 1 December 2026

- The [default branch overview](https://github.com/Ap-95671/atomic-model/blob/main/README.md) gives readers separate installation paths and screenshots for the deployed app and the Live Atom preview. The issue forms and pull request template are on the default branch. [Draft #21](https://github.com/Ap-95671/atomic-model/pull/21) prepares the deployed source for `main`, keeping the landing page and resolving the README conflict.
- Direct public HTTPS verification returned `200` and matched all five dataset SHA-256 hashes. The deployed source remains `d8d1a64c037d50012884c9cc0ca68973aed1ae37`. All 16 production-revision Chrome workflows passed against the hosted site. The updated homepage, explicit Static Orbitals entry point and browser Live Atom are in [draft #12](https://github.com/Ap-95671/atomic-model/pull/12).
- The public project is titled **Quantum Atom Lab**. The Issue Table lists eight roadmap issues and four pull requests. The existing Kanban and Roadmap views, milestone associations and configured fields were verified. GitHub's authenticated GraphQL endpoint returned `INSUFFICIENT_SCOPES` on Projects v2 reads. Public views supplied user-visible evidence. The audit opened [#22 for XYZ geometry import](https://github.com/Ap-95671/atomic-model/issues/22) and [#23 for classical molecular dynamics validation](https://github.com/Ap-95671/atomic-model/issues/23) under the Advanced Scientific Capabilities milestone.
- The [production baseline snapshot](PROJECT_STATUS_REPORT.md) preserves the 29 November feature summary. The [development preview](DEVELOPMENT_PREVIEW.md) records later work and known limits.
- GitHub serves the repository's custom social image. The authenticated release endpoint lists one unpublished prerelease draft. The public releases and tags lists are empty.

## Previous integration audit

As audited at the start of the previous modernization, the default `main` tip was `85b10e3`. It carries two README updates on top of the earlier platform code. The production source branch `codex/cloudflare-pages-demo` and the public [Cloudflare provenance](https://quantum-atom-lab-ap95671.pages.dev/build-info.json) agreed at `d8d1a64c037d50012884c9cc0ca68973aed1ae37`. The starting GitHub development tip, `0fc9339`, predated four locally committed redesign and Live Atom changes. Git reported a single worktree and no additional remote branches. The working copy had a pre-existing empty implementation report and an untracked status report. Those local edits were kept out of the integration.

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

The repository uses the existing [Quantum Atom Lab Project #4](https://github.com/users/Ap-95671/projects/4).
It contains the integration draft and eight new issues, in addition to its
previous PR items. Its [Issue Table](https://github.com/users/Ap-95671/projects/4/views/1)
shows status, milestone, priority, category, scientific validation, execution
mode, estimated complexity and assignee. Issue statuses and priorities reflect
the backlog; estimates and assignees are open. The
[Kanban view](https://github.com/users/Ap-95671/projects/4/views/2) retains the
standard Status field and uses Backlog, Planned, In Progress, In Review,
Scientific Validation, Ready for Release, Done and Blocked. The
[Roadmap view](https://github.com/users/Ap-95671/projects/4/views/3) groups by
milestone and sorts by priority. Its timeline is undated while the six
[milestones](https://github.com/Ap-95671/atomic-model/milestones) have no approved
due dates. The signed-in maintainer UI saved the Project configuration when the
API credential lacked Projects v2 scopes.

The repository About section now links the public application and uses 20
science and technology topics. GitHub serves the
[repository social preview](screenshots/social-preview.png), based on an
actual Live Atom capture. Secret scanning and push protection were enabled.
Dependabot alerts, security updates and private vulnerability reporting were
disabled at audit. There was no dependency-update configuration. See the
[security policy](../SECURITY.md) for private disclosure instructions.

The [development-candidate CI run](https://github.com/Ap-95671/atomic-model/actions/runs/46555624677)
passed core, chemistry/browser, public container and static Pages jobs at
`f73101122feccbe2933675687ad7959f76c587fc`. The previous development tip's
static browser check had stalled during a million-point transfer on the
Linux runner. The candidate caps progressive redraws while retaining the
final million-point assertion.

The release audit found zero published releases or tags and no approved
project license. The draft release awaits owner review.
