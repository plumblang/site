---
title: "CLI Reference & Exit Codes"
shortTitle: "CLI Reference"
chapter: 13
order: 13
section: "Verification & Tooling"
description: "Every command, flag, and exit code for checking, auditing, formatting, tracing, and inspecting Plumb modules."
version: "main"
---
## Commands

Use `--json` for machine-readable CLI output. On `check`, `audit`, `discover`, `coverage`, `forecast`, `requirements`, `why`, `expand`, `impact`, `goals` and `axioms`, static errors (syntax, type, audit-policy, lock, or validation errors) emit a structured JSON error report (`status: "error"`, `exit_code: 2` — or `3` for I/O/internal failures — and `diagnostics: [...]`) to stdout and commands with a diagnostic output directory also write `<dir>/diagnostics.json` atomically. For `forecast`, `--out` saves only a successful prospective evaluation and is available only on the CLI.

| Command | Purpose |
| --- | --- |
| `plumb init [dir] [--template basic \| data \| audit \| laboratory \| lean]` | Create a starter project. |
| `plumb check <file.plumb> [--locked] [--out <dir>] [--force]` | Run a module's checks. Use `--locked` to verify pinned inputs and `--force` to replace an existing output attempt. |
| `plumb audit <file.plumb> --scope <name> [--theory <name>] [--locked] [--out <dir>] [--force]` | Test a theory against a frozen scope and emit `audit_summary`. |
| `plumb requirements [file.plumb] [--case <name> \| --theory <name> --scope <name>]` | Inspect a frozen scope with `--scope` alone or list a candidate's obligations, bridges and open goals. Add `--template` to `--scope` alone for an unfilled scalar candidate on stdout. |
| `plumb why <receipt.json \| file.plumb> --obligation <id>` | Explain an exact finding and trace its blockers. A live run also accepts `--case` or `--theory` and `--scope`. |
| `plumb goals <file.plumb> [--scope <name>] [--theory <name>] [--locked]` | List the open goals of a check or audit, grouped by kind. With `--json`, print `{"status": ..., "open_goals": [...]}`. |
| `plumb parity <file.plumb> --theory <name> --scope <name> --points <file.json> [--locked] [--std <dir>]` | Export exact per-block $\chi^2$ and Gaussian log-likelihood at fixed parameter points for external MCMC/fitter parity checks. |
| `plumb fmt <file.plumb>... [--check] [--std <dir>]` | Format one or more `.plumb` modules into canonical layout. |
| `plumb library pack <name> [--out <tar>]` | Export a locked library with its dependencies and report the archive SHA-256. |
| `plumb library list [name] [--from <source>] [--sha256 <hex>]` | Inspect an installed library, locked folder or tar. Verify an archive against a trusted digest before reading it. |
| `plumb library add <name> <source> [--sha256 <hex>]` | Install from a local folder or tar. Only archives accept `--sha256`. Review the local scope before `plumb lock --review-libraries`. |
| `plumb lock [path] [--check \| --review-libraries] [--std <dir>]` | Generate or verify `plumb.lock` (or `std/lock.json` for `std`), automatically pinning referenced `.lean` proofs and local Lake inputs. |
| `plumb validate [path]` | Verify lockfiles, strict JSON schemas, every module, and every `expect`. |
| `plumb axioms <file.plumb> [--theory <name>] [--scope <name>] [--obligation <name>] [--locked]` | Group the assumptions a module, audit or obligation rests on into discharged, postulates, empirical floor, open premises and tested domain. |
| `plumb trace <receipt.json> [--obligation <name>]` | Print the full transitive assumption, bias, and discharged-premise/Lean-axiom chain for a receipt. |
| `plumb compare <left.json> <right.json>` | Run the comparability gate across two receipts. |
| `plumb diff <old.json> <new.json>` | Describe changes to evidence, study policy, provenance and packaging. |
| `plumb replay <receipt.json> [--target <file.plumb>]` | Verify a locked attempt offline with fresh results. |
| `plumb expand <file.plumb> [--theory <name>]` | Inspect resolved theories, quantities and dependencies. |
| `plumb forecast <file.plumb> --study <study.plumb>` | Verify a prospective Gaussian test, its power and declared sample overlap. |
| `plumb coverage <file.plumb> --scope <name>` | Audit the selected theories on a shared input snapshot and index their results by observation. |
| `plumb discover [file.plumb]` | Find related observations and missing inputs. Search by `--role`, `--observation` or `--scope`. |
| `plumb impact <file.plumb> --symbol <name>` | Trace possible dependents and inspect their current findings. |
| `plumb show <receipt.json \| checker \| module \| scope>` | Inspect a receipt, checker, standard library module or scope. |
| `plumb list <units \| roles \| modules \| scopes \| checkers> [--filter <q>]` | List entries, optionally filtering by substring. |
| `plumb explain <CODE>` | Explain a diagnostic code (e.g., `plumb explain P0315`). |
| `plumb lean goal <file.plumb> [--claim <name>]` | Print the Plumb-generated Lean 4 theorem target for the selected claim. |
| `plumb lean init <file.plumb> --claim <name> [--force]` | Scaffold a sidecar `.lean` proof file for a `by lean "..."` claim. |
| `plumb cache status` | Show the private cache location, build ID, and cached entry counts. |
| `plumb cache clean [--all]` | Clear cached certificates, scope packs, checked module results, and audit results (add `--all` to also clear cached Lean proof builds). |
| `plumb data fetch [--all \| <module>...]` | Download and verify pinned standard-library data files into the local cache (`--all` fetches every file; naming modules or scopes fetches only their dependencies). |
| `plumb data path` | Print the local content-addressed data cache directory (`--json` includes configured mirrors and cached totals). |
| `plumb data clean` | Clear downloaded standard-library data files from the local cache. |
| `plumb doctor [--lean]` | Show Plumb’s version. Use `--lean` for backend and cache diagnostics. The JSON report includes those diagnostics with either spelling. |
| `plumb doc [topic \| module \| --all \| --search <q> \| --llms]` | Read or search the guide and print standard library modules. `plumb doc units` lists every unit with its std.core scale and authority. |
| `plumb lsp` | Start the editor language server over standard input and output. See the [editor setup](/docs/main/editors). |
| `plumb serve` | Answer verification and inspection requests as JSON lines over standard input and output, keeping checked modules warm between requests. See [above](/docs/main/verdicts-and-receipts#a-long-lived-checker-for-agents-plumb-serve). |

Use `plumb show <scope>` for a scope's observations and budgets.
`plumb doc <name>` prints the module when that name also identifies a module.

### Filtering outcomes

Use repeatable `--deny` filters on `plumb check` or `plumb audit`.
Any match gives exit code `1`. The report and receipt remain unchanged.
The same names work in the `deny` array of `plumb serve`.

```sh
plumb audit candidate.plumb --scope std.cosmology.expansion --deny empirical_conflict --deny undetermined --deny policy_rejected
```

| Filter | Matches |
| --- | --- |
| `conflict`, `blocked`, `unassessed`, `out_of_scope`, `non_identifiable` | A finding with that disposition. |
| `contradicted`, `incomplete`, `unaffected`, `accommodation` | The primary or any secondary scientific status. |
| `unresolved`, `systematics_limited` | A finding or any scientific status with that result. |
| `empirical_conflict`, `undetermined` | The corresponding `audit_summary.empirical` result. |
| `unused_parameters` | At least one unused added parameter. |
| `surplus_inconclusive` | At least one baseline has an inconclusive parameter, even alongside confirmed accommodation. |
| `open_premises` | A nonzero open premise count in `axiom_summary`. |
| `policy_rejected` | Any failed study limit, including a companion's limit. |
| `price_exceeded`, `free_parameters_exceeded` | A failed limit on the selected metric in any active scope. |

The example requires empirical agreement and enforces any declared study
limits. Agreement can still depend on bounded systematics, accommodate
a baseline conflict or rest on open premises. Add the corresponding
filters when a study requires those checks too.

## Exit Codes

- **`0`** means the check completed. Scientific conflicts and blocked or
  unresolved findings are valid outcomes. For example, a missing Lean sidecar
  can yield `blocked missing_asset` in a live run. A completed `diff` exits
  with `0` even when it finds changes. A reproduced attempt also exits with `0`.
- **`1`** means a completed `check` or `audit` matched a repeatable
  `--deny <filter>` condition, or a completed `replay` produced a different body.
- **`2`** means an input or validation error. Examples include a missing
  `.plumb` entry or declared data file, malformed data, failed expectations
  during `validate`, a missing or stale pin under `--locked`, a tampered or
  unpinned local referee, and an existing `--out` attempt without `--force`.
- **`3`** means an internal or I/O execution error.
