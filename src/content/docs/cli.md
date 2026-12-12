---
title: "CLI Reference & Exit Codes"
shortTitle: "CLI Reference"
chapter: 13
order: 13
section: "Verification & Tooling"
description: "Every command, flag, and exit code for checking, auditing, formatting, tracing, and inspecting Plumb modules."
version: "latest"
---
## Commands

Use `--json` for machine-readable CLI output. On `plumb check --json`, `plumb audit --json`, `plumb goals --json` and `plumb axioms --json`, static errors (syntax, type, audit-policy, lock, or validation errors) emit a structured JSON error report (`status: "error"`, `exit_code: 2` — or `3` for I/O/internal failures — and `diagnostics: [...]`) to stdout and, when `--out <dir>` is passed, atomically write `<dir>/diagnostics.json`.

| Command | Purpose |
| --- | --- |
| `plumb init [dir] [--template basic \| data \| audit \| lean]` | Create a starter project. |
| `plumb check <file.plumb> [--locked] [--out <dir>] [--force]` | Run a module's checks. Use `--locked` to verify pinned inputs and `--force` to replace an existing output attempt. |
| `plumb audit <file.plumb> --scope <name> [--theory <name>] [--locked] [--out <dir>] [--force]` | Test a theory against a frozen scope and emit `audit_summary`. |
| `plumb goals <file.plumb> [--scope <name>] [--theory <name>] [--locked]` | List the open goals of a check or audit, grouped by kind. With `--json`, print `{"status": ..., "open_goals": [...]}`. |
| `plumb parity <file.plumb> --theory <name> --scope <name> --points <file.json> [--locked] [--std <dir>]` | Export exact per-block $\chi^2$ and Gaussian log-likelihood at fixed parameter points for external MCMC/fitter parity checks. |
| `plumb fmt <file.plumb>... [--check]` | Format one or more `.plumb` modules into canonical layout. |
| `plumb lock [path] [--check]` | Generate or verify `plumb.lock` (or `std/lock.json` for `std`), automatically pinning referenced `.lean` proofs and local Lake inputs. |
| `plumb validate [path]` | Verify lockfiles, strict JSON schemas, every module, and every `expect`. |
| `plumb axioms <file.plumb> [--theory <name>] [--scope <name>] [--obligation <name>] [--locked]` | Group the assumptions a module, audit or obligation rests on into discharged, postulates, empirical floor, open premises and tested domain. |
| `plumb trace <receipt.json> [--obligation <name>]` | Print the full transitive assumption, bias, and discharged-premise/Lean-axiom chain for a receipt. |
| `plumb compare <left.json> <right.json>` | Run the comparability gate across two receipts. |
| `plumb show <receipt.json \| checker \| module \| scope>` | Inspect a receipt, checker, standard library module or scope. |
| `plumb list <units \| roles \| modules \| scopes \| checkers> [--filter <q>]` | List entries, optionally filtering by substring. |
| `plumb explain <CODE>` | Explain a diagnostic code (e.g., `plumb explain P0315`). |
| `plumb lean goal <file.plumb> [--claim <name>]` | Print the Plumb-generated Lean 4 theorem target for the selected claim. |
| `plumb lean init <file.plumb> --claim <name> [--force]` | Scaffold a sidecar `.lean` proof file for a `by lean "..."` claim. |
| `plumb cache status` | Show the private cache location, build ID, and cached entry counts. |
| `plumb cache clean [--all]` | Clear cached certificates, scope packs, checked module results, and audit results (add `--all` to also clear cached Lean proof builds). |
| `plumb doctor [--lean]` | Show Plumb’s version. Use `--lean` for backend and cache diagnostics. The JSON report includes those diagnostics with either spelling. |
| `plumb doc [topic \| module \| --all \| --search <q> \| --llms]` | Read or search the guide and print standard library modules. `plumb doc units` lists every unit with its std.core scale and authority. |
| `plumb lsp` | Start the editor language server over standard input and output. See the [editor setup](/docs/editors). |
| `plumb serve` | Answer `check`, `audit`, `goals`, `axioms` and `show` requests as JSON lines over standard input and output, keeping checked modules warm between requests. See [above](/docs/verdicts-and-receipts#a-long-lived-checker-for-agents-plumb-serve). |

Use `plumb show <scope>` for a scope's observations and budgets.
`plumb doc <name>` prints the module when that name also identifies a module.

## Exit Codes

- **`0`** means the check completed. Scientific conflicts and blocked or
  unresolved findings are valid outcomes. For example, a missing Lean sidecar
  can yield `blocked missing_asset` in a live run.
- **`1`** means a completed `check` or `audit` matched a repeatable
  `--deny <status>` filter in a finding or the audit summary.
- **`2`** means an input or validation error. Examples include a missing
  `.plumb` entry or declared data file, malformed data, failed expectations
  during `validate`, a missing or stale pin under `--locked`, a tampered or
  unpinned local referee, and an existing `--out` attempt without `--force`.
- **`3`** means an internal or I/O execution error.
