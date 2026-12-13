---
title: "Checkers & Diagnostics"
shortTitle: "Checkers & Diagnostics"
chapter: 10
order: 10
section: "Verification & Tooling"
description: "Built-in claim and comparison checkers, published exclusion contours, and plain-English fixes for diagnostic codes."
version: "main"
---
## When you can omit `by`

<!-- plumb:check -->
```plumb
claim conversion: 1 km == 1000 m
  expect conditional_result

role demo.length: m
measurement reading: demo.length = 5 +- 1 m
theory fixed { predict demo.length = 6 m }
compare agreement: reading ~ fixed
  accept chi2 <= 1
  expect compared
```

`conversion` uses `exact_rational`. Plumb recognises closed comparisons of rational quantities, including unit conversions with rational scales, integer powers, unguarded arithmetic definitions and conjunctions with `and`.

`agreement` uses `gaussian_ldlt`. Compare one measurement with explicit Gaussian errors (σ, covariance or precision) against a theory or named prediction. Fix every theory parameter with `at` and give one upper cut on `chi2` or, for a scalar, `abs(pull)`. The bindings and cut must be closed rational expressions. Measurements and σ can also come from direct table columns. Here χ² is exactly 1, so changing `<=` to `<` gives a conflict.

Plumb never supplies a noise model, assumption or threshold. Other cases need an explicit method (`P0106`), including symbolic or interval proofs, Lean proofs, fits, coordinate-dependent predictions, bounded shifts and parameter searches. The selected checker has the same evidence requirements as an explicit check. A refusal or inconclusive result never triggers a second method. `plumb fmt` preserves the omission. `plumb show`, `plumb trace` and the receipt’s `checker_id` identify the checker.

To give a comparison a name, put it in a top-level definition and select
`by exact_rational` explicitly when you use it as a claim.

<!-- plumb:check -->
```plumb
def same_length(a: m, b: m) = a == b
claim equivalent: same_length(1 km, 1000 m)
  expect conditional_result
  by exact_rational
claim locally_equivalent: let distance = 1 km in same_length(distance, 1000 m)
  expect conditional_result
  by exact_rational
```

A claim can bind a value before its comparison or named predicate with `let`.
A predicate expresses a condition. For a numerical indicator use
`if a == b then 1 else 0`. Write the comparison directly inside
`if` and `when` guards.

## Built-In Claim Checkers (`claim ... by <method>`)

| Method | Best for | What it certifies |
| --- | --- | --- |
| `exact_rational` | Exact arithmetic, table lookups, ordered row access, finite sums and products, and `and` conjunctions | Exact rational arithmetic, including top-level and table-quantified `and` conjunctions. |
| `exact_enumeration` | Finite discrete checks (e.g., Bell/CHSH local vertices) | Exhaustive exact evaluation over finite sets. |
| `exact_symbolic` | Polynomial, radical-field, and domain-guarded transcendental identities | Symbolic equality/inequality in exact polynomial/radical form, symbolic `deriv`, and domain-checked `exp`/`ln`/`sqrt` reductions. |
| `exact_scaling` | Structural non-identifiability (`forall s in (0, inf), invariant prediction under ...`) | Exact multiplicative scaling invariance (even through integrals like `I_flat`). |
| `exact_witness` | Existential or counterexample witnesses (`witness x = ...`) | Exact evaluation of the supplied witness point. |
| `sos_certificate` | Polynomial lower bounds `forall x in [a, b], forall y in [0, inf), p(x, y) >= m` with `p` at most quadratic in `y` | The exact minimum, located at a rational critical point and certified by exact Sturm-sequence and discriminant checks. It is not a general sum-of-squares search: other shapes, more variables or an irrational minimizer are `unresolved`. |
| `finite_monotone_bound` | Theory correspondence on finite intervals (`T supports cond(...)` / `T conflicts cond(...)`) | Certified finite-domain enclosure and monotone error bounds. |
| `interval_enclosure` | Inequalities involving `sin`/`cos`/`tan`, `sinh`/`cosh`/`tanh`, `atan`/`asin`/`acos`, `log10`/`ln`/`exp`/`sqrt`, `let`, `if`, `deriv`, `certified_root`, `pi`, `pc` | Outward-rounded interval bounds, including table folds and reads whose row selection is determined throughout the input enclosure. When the whole `forall` box is undecided, Plumb bisects it into cells; integrals need `certified_quadrature`. Top-level and `forall`-quantified `and` conjunctions (outside `exists`) check each conjunct separately. |
| `exact_quadrature` | Exact polynomial integrals | Exact integration of polynomial integrands. |
| `certified_quadrature` | Transcendental integral bounds at a point or over a finite `forall` parameter box | Adaptive integration panels and parameter cells with outward-rounded enclosures. A cell those enclosures leave undecided is retried with Taylor models in the parameters, so a rule and the integral it approximates keep their shared dependence; a cell where the claim fails throughout is reported as a counterexample. |
| `ode_residual` | A proposed approximate solution (surrogate) of an ODE system, at a point or over a finite `forall` parameter box | The residual bound and a uniform error bound between the surrogate and the unique true solution, from Taylor-model cells and a logarithmic-norm Grönwall bound. |
| `ode_enclosure` | Bounds on the solution of an ODE that a stated premise certifies, read as `<premise>.<state>(t, p, ...)` | An interval enclosure of the claim with each read replaced by the surrogate plus every offset within the premise's error bound. It trusts the cited premise, which `ode_residual` discharges. |
| `asymptotic_ratio` | Limit ratios with explicit remainder premises | Asymptotic limit ratio verification. |
| `lean` | External machine-checked Lean 4 proofs and counterproofs | Verifies a sidecar proof (`by lean "proofs/file.lean"`), local Lake theorem (`by lean theorem Mod.thm from lake "formal" module Mod`), or explicit counterproof (`by lean refute ...`) against the generated target and checks the axioms it depends on. |

In a quantified `interval_enclosure` or `certified_quadrature` claim, Plumb splits the parameter box into cells and each cell must satisfy the comparison. A certified violation on a cell gives a conflict. If the search reaches its limit of 1,024 cells, or 16,384 quadrature panels, before Plumb decides the whole box, the claim returns `unresolved work_limit`. A cell that remains undecided after 40 bisections returns `unresolved bound_too_loose`. Use an explicit error inequality to check the accuracy of a quadrature result over a box.

With `interval_enclosure`, an outer `forall` over a table can give each row its own interval bounds. The row boxes share the cell budget. A conflict names the failing case in enumeration order, starting at one. The [CPL distance example](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/cosmology/cpl_gl8_bernstein.plumb) uses this form to tile a Bernstein ellipse and bound the error of the eight-point Gauss–Legendre rule.

The [CPL age example](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/cosmology/cpl_gl8_age.plumb) bounds the same rule with quadratic-weighted Chebyshev moments and a cutoff-tail estimate. The [CPL early-distance example](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/cosmology/cpl_gl8_early_distance.plumb) checks the branch of the massive-neutrino square root on both integration panels. Both examples check the ellipse contour and use the argument principle to extend the bound through the interior.

### Certify an ODE surrogate

An `ode` proposition states that a closed-form surrogate tracks the solution of an initial value problem:

```plumb
-- Degree-8 Taylor polynomial of exp(-k t).
def decay_hat(t, k) = 1 - k * t + (k * t)^2 / 2 - (k * t)^3 / 6 + (k * t)^4 / 24 - (k * t)^5 / 120 + (k * t)^6 / 720 - (k * t)^7 / 5040 + (k * t)^8 / 40320

claim decay_certificate: forall k in [0.5, 1],
  ode t in [0, 1] { y' = -k * y from 1 approx decay_hat(t, k) } residual <= 0.00003, error <= 0.0001
  by ode_residual
```

Each equation `y' = F from y0 approx s` names a state `y`, its right-hand side `F`, its initial value `y0` at the start of the interval and the surrogate `s`. Separate equations with commas. Write `y' = F from y0 within d0 approx s` when the initial value is only known to within `d0`: the claim then covers every solution that starts within `d0` of `y0`, so `d0` adds to the initial error the certificate starts from. `F` can read the time variable, every state and the enclosing `forall` parameters. A `def ... when` guard that reads a state must hold on the whole tube within `error` of the surrogates, because that is where the certificate evaluates `F`. The surrogate can read the time variable and the parameters. The initial value, its tolerance and both bounds can only read the parameters. `F` has the dimension of the state per unit of the time variable. The residual bound has that dimension too, and the error bound has the dimension of the state.

The `residual <= eps, error <= delta` after `}` applies to every state. A surrogate can state its own bounds instead, `y' = F from y0 approx s residual <= eps, error <= delta`, which states of different dimensions need (`P0301` otherwise). Bounds that apply to no surrogate are `P0105`, and a surrogate without bounds is `P0106`.

A solution with a sharp transition is easier to approximate in pieces. Declare the system once without surrogates, then list contiguous pieces `on [a, b] { y approx s, ... }`, each followed by its own bounds:

```plumb
claim decay_in_two_pieces: forall k in [0.5, 1],
  ode t in [0, 2] { y' = -k * y from 1 }
  on [0, 1] { y approx decay_hat(t, k) } residual <= 0.00003, error <= 0.0001
  on [1, 2] { y approx decay_hat(1, k) * decay_hat(t - 1, k) } residual <= 0.0001, error <= 0.001
  by ode_residual
```

Every piece gives a surrogate for every state. The pieces must tile the interval in order with exactly equal ends. Write surrogates either inline on every equation or in `on` pieces, not both (`P0110`).

The claim holds when, for every parameter point in the box, the system has a unique solution on the interval and every component stays within `error` of its surrogate. Plumb certifies this in three steps:

- It differentiates each surrogate exactly and encloses its residual, the surrogate's derivative minus `F` evaluated on the surrogates, on adaptively split cells of the time-parameter box. Every enclosure must lie within `residual`.
- It bounds the logarithmic norm (the largest row sum of the Jacobian of `F`, counting the diagonal entry with its sign and the others by magnitude, each scaled by the ratio of the error bounds) over the tube within `error` of the surrogates. For a single state, it can also split the tube across the state axis to tighten an inconclusive contraction bound.
- It chains a Grönwall bound across the cells, starting from the surrogates' miss at the initial values. The bound, as a fraction of each state's `error`, must stay strictly below 1. The true solution therefore never leaves the tube, which also proves that it exists and is unique.
- With pieces, each piece starts from the error certified at the end of the previous piece plus the jump between the two surrogates at the knot.

| Result | Meaning |
| --- | --- |
| `conditional_result` | Both bounds hold over the whole box. The receipt records `cells`, `log_norm.hi` and, for each state `y`, `residual.y.hi`, `initial_defect.y.hi` and `error.y.hi`. With pieces it also records `piece.k.cells` and `piece.k.error_fraction.hi` for each piece `k`, counted from 0. |
| `conflict` | The residual at a certified point exceeds `residual`, a surrogate misses an initial value (anywhere within `d0` of `y0`) by more than `error`, or a surrogate jumps at a knot by more than the previous piece's certified error plus `error`. The detail names the state and the point. |
| `blocked domain_violation` | The interval or a parameter range is unbounded or empty, a bound is not a positive exact number, the pieces do not tile the interval, or `F` is undefined or has no bounded Jacobian on the tube (`sqrt(y)` at zero, a pole, `abs` at its kink). Without a Lipschitz bound, the solution need not be unique. |
| `blocked unsupported` | A surrogate or `F` cannot be differentiated (for example, it reads a table row selected by a varying value). |
| `unresolved work_limit` | A fixed work limit ran out: 4,096 cells (across all pieces, enclosing the residual or refining the Grönwall bound), 750,000 lowering steps, 4,096 definition calls, or the symbolic differentiation nesting limit (96 input levels, 128 output levels). Simplify the surrogate, shrink the box, or split into more pieces. |
| `unresolved bound_too_loose` | The Grönwall bound reached `error` on some piece, or `exp(mu h)` could not be enclosed. Tighten the surrogate, split into more pieces, or declare a larger `error`. |

Discharge a `numerical` premise that states the same `ode` proposition. Its consumers then rest on the checked bound instead of an unproved approximation. Lean cannot check `ode` goals.

### Use a certified solution downstream

A claim checked `by ode_enclosure` reads the solution that a stated `ode` premise certifies. Write `<premise>.<state>(t, p, ...)`: the time comes first, then one argument for each `forall` parameter of the premise, in order.

```plumb
claim survival_today: forall k in [0.5, 1],
  0.36 < numeric.decay_surrogate.y(1, k) < 0.61
  by ode_enclosure
```

Plumb replaces each read by the surrogate of the piece that contains `t`, plus an offset anywhere within that piece's `error`, and checks the claim as an interval enclosure over the offsets. Reads of one state with the same arguments share one offset, because they are the same value of the solution. The claim cites the premise, so its verdict rests on the premise and `plumb axioms` lists it as discharged or open.

A conflict requires a point or region of the physical inputs where the claim
fails across the entire certified error range. For example, a value enclosed
in `[0.47, 0.48]` proves `y > 0.46` and contradicts `y > 0.49`. That
enclosure alone leaves `y > 0.475` unresolved. Choosing one possible
numerical error cannot establish a counterexample.

When two reads resolve to the same state, premise, arguments and pieces,
their difference is exactly zero wherever both reads are defined. Plumb
recognizes equivalent exact times such as `q`, `q + 0` and `2 * q / 2`.
Two independent inputs with equal ranges still represent distinct times. A direct
comparison of these reads records `difference` in the receipt. The domain
checks and the premise still apply. A bound on a state value alone gives
no bound on its derivative.

- The time is an exact constant or an expression of exact constants and the claim's `forall` variables, such as `y(0.5 / k, k)`. Plumb encloses it once over those variables' boxes, and the enclosure must lie inside the `ode` interval; an open end of the interval is excluded.
- When the enclosure crosses knots, each time reads the earlier piece whose span contains it, with that piece's own offset, so the receipt lists one `read.k` per piece, marked `on [a, b]`. The pieces must cover the enclosure without gaps. At a knot, the earlier piece's bound applies.
- Each error bound the claim reads must be a nonnegative exact number.
- Each parameter argument is an exact constant or a `forall` variable of the claim. Its range must lie inside the premise's box.
- You can bind a read with `let` and use the resulting value. Keep the read itself outside the body of a `let`, fold, lookup or derivative. A local alias cannot supply a missing derivative bound.

| Result | Meaning |
| --- | --- |
| `conditional_result` | The claim holds for every solution the premise admits. The receipt records each distinct read and its error bound as `read.k`, counted from 0. |
| `conflict` | The claim fails throughout the certified error range at a physical input or within a region of inputs. |
| `unresolved` | The enclosure leaves both outcomes possible, or the search reached its work limit. |
| `blocked domain_violation` | A time's enclosure leaves the `ode` interval or meets a gap between pieces, or a parameter range leaves the premise's box. |
| `blocked unsupported` | A time has no enclosure over the claim's boxes, an error bound is not a nonnegative exact number, a parameter is neither a constant nor a `forall` variable, or a read sits under a binder. |

Only an `ode_enclosure` claim can read a certified state, and such a claim must read at least one (`P0207`). A claim of this kind can discharge another `numerical` premise, for example the error it propagates to an observable, which a `bounded` systematic then assumes.

### External solver certificates

A stiff solver, an emulator or an AI agent can propose a surrogate, but Plumb never runs it. The proposer writes the surrogate's coefficients, its parameter box and its claimed bounds as table data. The `.plumb` module reads them and states the `ode` claim. Then `ode_residual` checks every number again with outward-rounded arithmetic. A wrong or over-optimistic proposal gives a conflict or an unresolved result, never a pass.

- Write the surrogate as a finite sum over coefficient rows, for example `sum(r in coefficients, r["c"] * chebyshev(r["i"], u))` with `u` the time mapped onto `[-1, 1]`. `chebyshev` expands to exact polynomials, so `deriv` is exact.
- Keep the degree modest. The work grows with the size of the expanded surrogate, and the cell budget is fixed. Degree 10 in time and 4 in one parameter certifies in a few seconds.
- Claim a residual with a safety margin over the measured one (twice is typical). Estimate `error` from the same chained bound with a padded logarithmic norm.
- Carry the certified error to observables with an `ode_enclosure` claim, or with `forall` offsets bounded by `error` around the surrogate when an expression must cancel them by hand. Then declare the result as a `bounded` systematic and attach it to the theory's prediction with `shared <bounded> along 1`, not to the observation and not as variance. Declare one systematic per separately certified error: two predictions that share a systematic are assumed to shift together.

[`examples/cosmology/ode_surrogate/`](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/cosmology/ode_surrogate/quintessence.plumb) certifies a thawing-quintessence trajectory from a SciPy-fitted Chebyshev surrogate, bounds `w_phi` today and compares the resulting `Omega_phi` with a reading, with the propagated surrogate error carried by the prediction. Its producer script pins its Python, NumPy and SciPy versions and reproduces the committed data exactly. [`bounded_projection.plumb`](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/cosmology/ode_surrogate/bounded_projection.plumb) checks the same `Omega_phi` error under `consistency_graph` across two blocks that share `lam`: the error widens what one block allows by its half-width, cancels against a reading that carries it, and blocks a rule that reads the shifted prediction. [`peebles.plumb`](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/cosmology/ode_surrogate/peebles.plumb) certifies a two-piece Chebyshev surrogate for Peebles hydrogen recombination across the visibility maximum from a stated Saha-start premise and encloses the acoustic angle with `certified_quadrature`.

See [Lean 4 Integration](/docs/main/lean) for external proofs, counterproofs, and Mathlib/Physlib reuse.

## Built-In Compare Checkers (`compare ... by <method>`)

| Method | Best for | What it certifies |
| --- | --- | --- |
| `gaussian_ldlt` | Point comparisons with Gaussian noise and shared Gaussian nuisances | Checks positive definiteness and evaluates $\chi^2$ with shared nuisances. Large and decimal covariance blocks support certified enclosures with bounded offsets. |
| `bounded_gaussian` | Point comparisons with Gaussian noise + deterministic `bounded` systematics | Exact $LDL^T$ combined with box/vertex evaluation over bounded systematics (`compared`, `conflict`, or `systematics_limited`). |
| `consistency_graph` | Multi-observable networks over compact parameter boxes (`at p in [lo, hi]`) | Bounds on the joint minimum $\chi^2$ and a shared parameter witness when certified. For a proven conflict, see `conflict_cores`. |
| `gaussian_bound` | Scalar Gaussian upper/lower bound tests (e.g., Bell/CHSH without post-selection) | Certified Gaussian bound comparison. |
| `postselected_bound` | Post-selected Bell/CHSH tests (`select truncate latent coincidence(efficiency = eta)`) | Enforces Larsson's post-selected local bound $4/\eta - 2$ before testing. |
| `published_null_test` | Comparing a theory against a published null interval/bound | Certified null-bound test. |
| `exclusion_contour` | Testing a prediction against a published upper limit or a scalar `published_interval` | Membership in the released set, including its endpoints. |

For Gaussian comparisons, covariance blocks with more than 64 rows and decimal CSV covariance matrices produce a certified interval in `measures["chi2"]` with endpoints `lo` and `hi`. For a joint budget `chi2 <= B`, an upper bound at or below `B` establishes agreement and a lower bound above `B` establishes conflict. A bound that straddles the budget can leave the result `unresolved bound_too_loose`, as can a covariance too close to singularity to certify. Shared Gaussian uncertainties enter once per declared nuisance. Bounded offsets retain their declared ranges.

When this search over a parameter box reaches its box limit, Plumb encloses the residuals of the remaining boxes with Taylor models: polynomials in the parameters with a rigorous remainder. They keep cancellations, such as `exp(x) * exp(-x)` or a near-singular combination of rows, that plain interval bounds lose. A Taylor-model bound can exclude every remaining box, which gives a conflict, or propose a parameter point, which must still pass the ordinary check at that point. A `certified_root` inside the model keeps its dependence on the parameters in the same way. The receipt then records `search.escalation = taylor_model`. Budgets, tolerances and search limits stay the same, and a function the models cannot enclose, such as `ln` over a range that contains zero, leaves the result as it was. When the interval search excludes every box but the lower endpoint `measures["chi2"]["lo"]` clears the budget by at most 1, or by a twentieth of the budget when that is larger, Plumb encloses the whole parameter box with the same Taylor models and, while the margin stays that thin, its four lowest-scoring boxes, keeping whichever lower bound is tighter. The conflict stays the same, the lower endpoint can only rise, and the receipt records `search.margin_recovery = taylor_model`.

`noise gaussian(precision = P)` applies the same comparison to a released inverse covariance. Plumb refuses mismatched axes and matrices it proves asymmetric or non-positive-definite. For dense inputs it reports certified bounds on the precision-weighted score. Operations that need an explicit covariance block, such as stacking observations, can return unresolved when the block exceeds the conversion budget.

## Fix a diagnostic

Run `plumb explain <CODE>` for details about a diagnostic you encountered.

| Code | Name | Quick fix |
| --- | --- | --- |
| `P0107` | `Juxtaposition` | Insert `*` between a number and an identifier or call (`2 * pi`, not `2 pi`). |
| `P0108` | `MixedChain` | Keep comparison chains monotonic (`0 <= x <= 1`) or join with `and`. |
| `P0109` | `LooseUnit` | Attach exponents directly to the unit (`2 kpc^2`) or parenthesize (`(2 kpc)^2`). |
| `P0110` | `MalformedGoal` | Put a theory name or application before `supports` or `conflicts`, followed by the tested condition. In an `ode` proposition, place surrogates either inline on every equation or in `on` pieces, not both. |
| `P0112` | `InvalidScaledUnit` | Write a scaled column unit as a positive decimal, a space and a unit, as in `1e-8 erg/cm^2/s`, and only among a `Table`, `CSV`, `FITS` or `Matrix` artifact's element types. |
| `P0120` | `UnresolvedName` | Check spelling/qualification or add the missing `import`. A `...` role, prediction target, or rule input must be a declared `role`. |
| `P0121` | `DuplicateDefinition` | Rename the colliding symbol (watch out for `std.core` constants like `c`, `h`, `G` when `import std.core` is active — or use selective imports!), or keep one claim discharging each premise. |
| `P0123` | `UnknownAssumptionKind` | Declare one of `ontology`, `regime`, `numerical`, `calibration`, `statistical` or `mathematical`. Plumb records tested parameter domains automatically. |
| `P0124` | `UnknownUnit` | Use a symbol from the unit table in `plumb doc language`. For unlisted prefixes, write the scale explicitly, as in `1e-3 s`. |
| `P0125` | `InvalidUnitDeclaration` | Only `std.core` declares units. Outside it, write the scale as a quantity, as in `201.168 m`. |
| `P0207` | `MethodGoalMismatch` | Pick a verification method matching your goal shape (see tables above). Only a `mathematical` or `numerical` premise may declare `states` or be discharged. A discharging claim must prove the premise's exact proposition; standard library premises are discharged only inside the standard library. Certified ODE state reads (`<premise>.<state>(...)`) are allowed only in `ode_enclosure` claims, which must contain at least one. |
| `P0301` | `DimensionMismatch` | Fix unit arithmetic so both sides of `==`, `<=`, `+`, `-`, or parameter/return annotations have matching physical dimensions. Also raised when an observable's unit, a prediction or rule arm, a parameter's default box, or a member that replaces an inherited one does not have the dimension it must. |
| `P0302` | `RoleMismatch` | Compare observables with matching roles, or connect a theory via an inline prediction. Also raised when an axis manifest row names a role that is not declared (or a bare name several roles share), an observable or fit axis manifest omits `role`, an arm is labelled with a role that is not a target, or a target has no arm. |
| `P0303` | `InvalidArgument` | Pass a value the function accepts, such as a whole-number `chebyshev` degree from 0 to 64. |
| `P0304` | `UnfilledHole` | Replace each `?` with an expression. Check the expected units and the physical meaning of any suggested local. |
| `P0312` | `BoundedInCovariance` | Give bounded shifts their own `bounded` or `shared` stage and use `bounded_gaussian` or `consistency_graph`. |
| `P0315` | `NuisanceDoubleCounted` | Do not declare `shared u` on an observable whose covariance already `includes u` (or duplicate `shared u`). |
| `P0321` | `PredictionWithoutLineage` | Add `derived from <inputs>` to every `benchmark`. |
| `P0322` | `OntologyInMeasurement` | Move `ontology` assumptions off `measurement`; declare the model-conditioned quantity as `inference ... conditioned on ... requires ...`. |
| `P0323` | `InvalidSupersession` | Declare `supersedes` on a `measurement` or `inference` that replaces a different `measurement` or `inference`, naming only assumptions from that observation's `conditioned on ... requires` clause. In a scope replacement budget, list each observation once and use one fixed upper cut on the group’s `chi2`. |
| `P0324` | `InvalidComposition` | Mark each replacement with `override` and name an existing member or predicted role. Use `relax` only for a premise granted by the parent or an active parent prediction. |
| `P0325` | `InvalidBackendRange` | Bind a multipole range only from `camb.lensed_tt`, `camb.lensed_ee`, `camb.lensed_te` or `camb.lens_potential_pp`, as `param tt(l in range(lo, hi))`, with integer literal bounds, `lo` below `hi`, multipoles from 2 through 9000, and the binder passed once as the multipole argument. |
| `P0330` | `DependencyCycle` | Break the circular dependency in imports, `def`s, observables, predictions, rules, `extends`, or `scope after`. |
| `P0341` | `CandidateShadowing` | Give a candidate declaration or import alias a name distinct from the referee and standard library. |
| `P0342` | `CandidateForbiddenItem` | Keep observations, rules, acceptance budgets and the audit scope in the referee library. A candidate claim may discharge only candidate premises. |
| `P0343` | `CandidateAssumptionNamespace` | Declare each new candidate premise under `<family>.cand.<name>`. |
| `P0401` | `RowCountMismatch` | Match the `rows N` pin on `artifact` with the actual number of rows in the JSON file. |
| `P0402` | `ArtifactHashMismatch` | File bytes differ from `plumb.lock`; verify the change and re-run `plumb lock`. |
| `P0403` | `HashHole` | A required file is absent from the lockfile. For a locked check or CI replay, verify the file and run `plumb lock .` to record it. |
| `P0404` | `InvalidDataArtifact` | Supply complete bytes in the declared format. For a Git LFS pointer, run `git lfs pull`. |
| `P0405` | `ArtifactShapeMismatch` | Check covariance dimensions, manifest identity and axis order. |
| `P0406` | `ReleaseRowConflict` | Check the release statement, object catalogue, duplicate IDs and metadata for repeated rows. |
| `P0407` | `InvalidFoldTable` | Supply a nonempty typed `Table` with matching axes, complete numeric columns and values within the fold resource limits. |

## Worked checker examples

### Published exclusion contour (`by exclusion_contour`)

The [dark sirens example](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/astronomy/dark_sirens.plumb) checks two trial values against the published interval. The third comparison removes the distance-equivalence premise used in the reduction.

```plumb
compare dark_sirens_allow_trial_hubble: gwtc5_des_dark_hubble ~ gr_population_trial
  at hubble = 70 km/s/Mpc
  expect compared
  by exclusion_contour

compare dark_sirens_disfavor_large_hubble: gwtc5_des_dark_hubble ~ gr_population_trial
  at hubble = 100 km/s/Mpc
  expect conflict declared_budget_exceeded
  by exclusion_contour

compare changed_gw_propagation_needs_new_selection: gwtc5_des_dark_hubble ~ population_conditioned_trial
  at hubble = 70 km/s/Mpc
  expect blocked incompatible_conditioning from ontology.gw_em_distance_equivalence
  by exclusion_contour
```

### Joint consistency over a parameter box (`by consistency_graph`)

In the [Hubble network example](https://github.com/plumblang/plumb/blob/889bfd71a3d3ee8cb52894e93be7c763e7100e7f/examples/cosmology/hubble_tension.plumb), Plumb checks whether one choice of parameters can meet the joint budget for all three inputs.

```plumb
compare desi_shoes_rd_honest: desi_dr2_bao, shoes_2022_h0, planck_2018_rd ~ flat_lcdm_hubble_network
  at H0 in [66, 73.4] km/s/Mpc, r_d in [145, 149] Mpc, Omega_m in [0.256, 0.32]
  accept chi2 <= 25
  expect compared
  by consistency_graph
```
