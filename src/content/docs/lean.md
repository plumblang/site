---
title: "Lean 4 Integration"
shortTitle: "Lean 4 Integration"
chapter: 11
order: 11
section: "Verification & Tooling"
description: "Verifying proofs and counterproofs over rational, ordered-field, and real targets while reusing local Lake and Mathlib builds."
version: "latest"
---
## Supported targets

Use `by lean` to check a mathematical claim or refutation in Lean 4:

- **Closed rational comparisons** (exact rational arithmetic, unit quantities,
  integer powers, `def` calls, and row counts, indexed reads, sums and products
  over inline tables) lower to `Rat` and check offline with `Std`.
- **Quantified or symbolic algebraic claims** (`forall`, `exists`, theory
  parameters, `if`/`let`, boolean connectives, and polynomial `deriv`) lower to
  universal ordered-field targets that hold over the reals and check offline
  with `Std`. Empty intervals are refused.
- **Real-valued claims** involving `sqrt`, `exp`, `ln`, `log10`, trigonometric
  or hyperbolic functions, `pi`, `pc`, fractional powers, or Mathlib's `deriv`
  lower to `Real` and require a prebuilt Mathlib library configured in
  `PLUMB_LEAN_OLEAN_CACHE`.

## Sidecars, Lake projects & refutations

Run `plumb lean goal model.plumb --claim balance` to see the exact statement.
Use `by lean "proofs/balance.lean"` with a tactic body or a complete module
that declares `theorem plumb_checked`.
`plumb lean init model.plumb --claim balance` creates a sidecar with the
proposition in a `-- Target:` comment. To use a theorem in a Lake project,
write `by lean theorem Model.balance from lake "formal" module Model`. Add
`refute` after `by lean` (`by lean refute "proofs/counter.lean"` or
`by lean refute theorem Mod.disproof from lake "formal" module Mod`) to verify
the negation and report `conflict` (`exact_witness`). See the
[worked examples](/docs#plug-in-your-existing-lean-4-proof-in-60-seconds)
and [the Etherington distance-duality audit](https://github.com/plumblang/plumb/blob/main/examples/cosmology/etherington_duality_lean.plumb).

## Toolchains, kernel replay & verdicts

Plumb tries the project's declared Lean 4 toolchain and falls back to an
available installed toolchain if needed. For a Lake proof, it reuses local
`.lake` builds and packages read-only in the sandbox without rebuilding
Mathlib or Physlib, and builds offline. Compiled `.lake/` files never enter
`plumb.lock`. Use `plumb doctor --lean` to inspect toolchain and cache status.

Lean checks that the proof establishes the generated statement. Plumb
replays the theorem's dependency closure in the Lean kernel and verifies
the axiom report. The permitted axioms are `Classical.choice`, `Quot.sound`
and `propext`. A proof that relies on `sorry` or another axiom is blocked.

Theory `where` clauses, including inherited clauses, become hypotheses of the Lean target. Plumb refuses proofs and refutations of claims over a provably empty `where` domain with `blocked domain_violation`.

| Result | Meaning |
| --- | --- |
| `conditional_result` | The proof passed. The receipt records the actual `toolchain`, proof inputs and axioms, plus `declared_toolchain` and `lake_packages` when available. |
| `conflict` | A `by lean refute` counterproof verified the negation (`exact_witness`) using only permitted axioms. A failed counterproof is `blocked`, never `conflict`. |
| `blocked missing_asset` | The Lean sidecar or project proof sources are unavailable. Check the path. |
| `blocked unsupported` | Plumb cannot express a theory’s `where` clause as a Lean hypothesis. |
| `blocked domain_violation` | The claim is outside the supported fragment (or has an empty interval or a provably empty `where` domain), or Lean rejected the proof, statement or axioms. Read the finding detail. |
| `blocked backend_unavailable` | Plumb could not find a usable Lean backend or required `PLUMB_LEAN_OLEAN_CACHE` library for a `Real` target, or Lean could not start inside the macOS sandbox (for example because `plumb` itself runs inside another sandbox). Run `plumb doctor --lean`. |
| `unresolved timeout` | Verification ran out of time. Set `PLUMB_LEAN_TIMEOUT_SECS` to change the 120-second timeout. |

Declare `assumption math.balance: MathematicalPremise states <proposition>`
and write `discharges math.balance` on the claim to use a
verified claim as a premise (a refuted claim cannot discharge a premise). The
proof must establish the same proposition. A `NumericalApproximation` that
states its error bound can be discharged the same way. A claim that discharges
one premise can leave out its proposition, `claim <name> discharges <premise>`,
and proves exactly what the premise states. Use `plumb trace` or
`plumb axioms` to see the proof's assumptions and axioms in downstream checks.

## Worked examples

### Closed rational sidecar (`Rat`)

Save the claim in `balance.plumb`:

```plumb
claim balance: 1 / 2 + 1 / 2 == 1
  expect conditional_result
  by lean "balance.lean"
```

Inspect the exact target with `plumb lean goal balance.plumb --claim balance`, then save the proof term in `balance.lean`:

```lean
by decide +kernel
```

Run `plumb check balance.plumb`. Closed rational claims check offline against Lean's `Std` without needing Mathlib.

### Universal algebraic theorem (`OrderedField`) discharged into an audit

Quantified polynomial and rational-function claims lower to universal ordered-field targets and can discharge a `MathematicalPremise` used by an empirical theory (excerpted from [`etherington_duality_lean.plumb`](https://github.com/plumblang/plumb/blob/main/examples/cosmology/etherington_duality_lean.plumb)):

```plumb
import std.cosmology.duality
import std.cosmology.propagation
import std.cosmology.lcdm

def emitted_luminosity(rate: s^-1, energy: J): W = rate * energy
def observer_area_distance(da: m, z): m = (1 + z) * da
def bolometric_flux(rate: s^-1, energy: J, z, da: m): W/m^2 =
  rate / (1 + z) * (energy / (1 + z)) / observer_area_distance(da, z)^2
def conserved_dl(da: m, z): m = (1 + z)^2 * da

claim etherington_reciprocity:
    forall z in [0, inf), forall da in (0 m, inf),
    forall rate in (0 s^-1, inf), forall energy in (0 J, inf),
    emitted_luminosity(rate, energy) / bolometric_flux(rate, energy, z, da)
      == conserved_dl(da, z)^2
  by lean theorem Etherington.reciprocity_and_tolman
    from lake "cosmology/formal/etherington" module Etherington

assumption math.cand.etherington_reciprocity: MathematicalPremise
  "Metric reciprocity with conserved photons gives d_L = (1 + z)^2 d_A."
  states forall z in [0, inf), forall da in (0 m, inf),
    forall rate in (0 s^-1, inf), forall energy in (0 J, inf),
    emitted_luminosity(rate, energy) / bolometric_flux(rate, energy, z, da)
      == conserved_dl(da, z)^2
  discharged by etherington_reciprocity

theory conserved_metric_photons extends flat_lcdm_background {
  predict propagation.tilt = 0
    assuming regime.flat_lcdm_background, ontology.cold_dark_matter,
             regime.template_near_fiducial, math.cand.etherington_reciprocity
}
```

### Real-valued theorem (`Real` with Mathlib)

Claims using `sqrt`, `exp`, `ln`, trigonometric functions, `pi`, `pc`, or Mathlib's `deriv` lower to `Real`:

```plumb
claim exp_deriv:
    forall x in [1, 2],
      exp(ln(x)) == x and deriv(x, exp(x / 2)) == exp(x / 2) / 2
  by lean "proofs/exp_deriv.lean"
```

Point `PLUMB_LEAN_OLEAN_CACHE` at a prebuilt Mathlib `.lake/packages` or build directory so Plumb reuses it read-only offline:

```sh
PLUMB_LEAN_OLEAN_CACHE=/path/to/mathlib-project/.lake plumb check model.plumb
```

### Explicit counterproof (`by lean refute`)

Add `refute` after `by lean` to prove the negation (`¬P`). A verified counterproof reports `conflict` (`exact_witness`); a failed counterproof is `blocked`, never `conflict`:

```plumb
claim false_square: forall x in [1, 2], x * x == 0
  expect conflict exact_witness
  by lean refute "proofs/false_square_counter.lean"
```

```lean
by
  intro h
  have h1 := h 1 (by decide) (by decide)
  norm_num at h1
```
