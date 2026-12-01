# Research Workspace

Open **Research Workspace** from the laboratory rail or command search.
Each notebook has a stable ID, editable scientific notes, a LaTeX equation
cell, saved simulation configurations and one saved numerical sweep.
Notebooks are stored on this device. Export JSON to move them to another
browser or keep a backup.

1. Open and configure a laboratory, then switch to Research Workspace and
   choose **Capture last laboratory**. Capture additional setups to compare
   their parameters side by side.
2. Enter the objective, mathematics, method, discussion, limitations and
   references. Notes support headings, lists, bold and inline code.
3. Run a sweep over x with up to six values of y. The example evaluates a
   harmonic potential at different spring constants. Provide both axis
   labels and units for exports.
4. Export notebook JSON, the sweep as CSV, or the plot as SVG/PNG. Export
   the report as HTML, or print it and select your browser's PDF option.

Configuration identifiers are the SHA-256 of the canonical URL parameters
and recorded build identity. The configuration retains seeds and units
when the original tool includes them. Local file contents and unsaved
result arrays stay with their original tools. The JSON includes the sweep
solver version and computed samples. The workspace checks imported JSON
against the qal-notebook-v1 schema and reevaluates the expression.

The workspace accepts Markdown text and bounded LaTeX. Numerical sweeps
use the same arithmetic parser as the custom potential editor. The workspace
supports up to 20 notebooks, eight configurations per notebook, 400 sweep
points per curve and 256 KiB imports. Undo and redo cover edits to the active
notebook in the open session.

## Model-specific exports

Diatomic dynamics exports versioned trajectories with units, solver
settings, seeds and energy diagnostics. Importing a trajectory reruns its
validated configuration. [Molecular dynamics](MOLECULAR_DYNAMICS.md)

Other laboratories provide their own numerical and image exports. The
[experimental Python SDK](PYTHON_SDK.md) provides reusable numerical
interfaces. Arbitrary executable notebook cells, automatic attachment of
every solver output and server synchronization remain outside this workspace.
