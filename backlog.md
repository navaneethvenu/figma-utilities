# Hotkey backlog

_Captured 2026-09-19. Mirrors the finance tracker's task-card conventions: status, priority/type metadata, Description, and Acceptance Criteria. `Draft / PARKED` is used because the finance tracker represents parked work as drafts rather than a separate PARKED status._

## Fix command search

- Status: To Do
- Priority: High - likely first build item
- Type: bug

### Description

The plugin matches commands too exactly, so searching a command by name fails. The user reports this as broken and on his fix list.

### Acceptance Criteria

- [ ] Command search supports forgiving substring or fuzzy matching by command name.
- [ ] Matching remains fast across the full command registry.
- [ ] Existing command syntax and exact-ID matching continue to work.
- [ ] Tests cover exact, partial-name, fuzzy, and no-match queries.

## Reverse layers

- Status: To Do
- Priority: Normal
- Type: feature

### Description

Add a command to reverse the selected layers' order.

### Acceptance Criteria

- [ ] Reverses selected layers using the existing command and modifier conventions.
- [ ] Preserves unsupported or mixed-parent selections safely.
- [ ] Tests cover representative layer selections.

## Arrange

- Status: To Do
- Priority: Normal
- Type: feature

### Description

Add the arrange commands identified in the Figma gap analysis.

### Acceptance Criteria

- [ ] Command scope is defined against Figma's align, distribute, tidy, and layer-order behavior.
- [ ] Implemented commands follow the existing registry, parser, modifier, and constraint patterns.
- [ ] Tests cover every added command and unsupported contexts.

## Text utils - finish partially started work

- Status: To Do
- Priority: Normal
- Type: feature

### Description

Finish the text utility work already partially present in the codebase without expanding beyond that existing scope.

### Acceptance Criteria

- [ ] Existing partial work is identified and completed.
- [ ] Mixed-font and unsupported text cases are handled safely.
- [ ] Tests cover every completed text utility.

## Selection commands

- Status: Draft / PARKED
- Priority: Needs design thinking
- Type: feature

### Description

Define the selection-command set before implementation.

### Acceptance Criteria

- [ ] Design options and semantics are reviewed before promotion to To Do.

## Swap - rethink existing command

- Status: Draft / PARKED
- Priority: Needs design thinking
- Type: feature

### Description

Rethink how the existing swap command should work. This overlaps the swap-invariant work in phase 3 of `docs/agent-engineering-guide.md`.

### Acceptance Criteria

- [ ] Desired behavior and invariants are reviewed before promotion to To Do.

## Custom command palette

- Status: Draft / PARKED
- Priority: Needs more design thought
- Type: feature

### Description

Build the custom command palette described in `docs/vision.md`.

### Acceptance Criteria

- [ ] Product and interaction design are reviewed before promotion to To Do.

## Primitives

- Status: Draft / PARKED
- Priority: Needs more design thought
- Type: feature

### Description

Build named, parameterized, composable primitives as described in `docs/vision.md`.

### Acceptance Criteria

- [ ] Primitive semantics, recursion limits, storage, and editing model are reviewed before promotion to To Do.

## Node editor + non-destructive engine

- Status: Draft / PARKED
- Priority: Needs more design thought
- Type: feature

### Description

Build the node editor and live non-destructive operation engine described in `docs/vision.md`.

### Acceptance Criteria

- [ ] Evaluator, persistence, reconciliation, and native-node output architecture are reviewed before promotion to To Do.

## Motion coverage for primitives + non-destructive operations

- Status: Draft / PARKED
- Priority: Needs more design thought
- Type: feature

### Description

Extend primitives and non-destructive operations to Figma Motion, including editable composable animations and staggered keyframes.

### Acceptance Criteria

- [ ] Motion capability and persistence constraints are researched before promotion to To Do.

## Hardening phases 0-4

- Status: Draft / PARKED
- Priority: Deliberately deferred
- Type: enhancement

### Description

Hardening phases 0-4 from `docs/agent-engineering-guide.md`. The swap rethink may overlap phase 3; the rest waits.

### Acceptance Criteria

- [ ] Promote individual hardening phases only when Navaneeth chooses to resume them.

## Audit supported-properties reporting

- Status: To Do
- Priority: Normal
- Type: bug

### Description

Audit supported-properties reporting across commands. Some commands report "not supported on group" or similar for node types where they actually work. Find where support and capability checks are declared, fix false negatives, and keep reporting consistent.

### Acceptance Criteria

- [ ] Capability and supported-property declarations are audited across commands.
- [ ] Confirmed false negatives are fixed without widening truly unsupported cases.
- [ ] Reporting is consistent across node types and command families.
- [ ] Tests cover each corrected node-type/command combination and true unsupported cases.
