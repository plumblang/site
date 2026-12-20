---
title: "Declarations"
shortTitle: "Declarations"
chapter: 5
order: 5
section: "Language & Data"
description: "Reference for conventions, assumptions, roles, measurements, inferences, theories, rules, claims, comparisons, and scopes."
version: "main"
---
## `convention` — Exact Adopted Constants

```plumb
convention c    : m/s = 299792458 m/s "SI 2019 exact definition"
convention H100 : km/s/Mpc = 100 km/s/Mpc "Reference Hubble scale"
```

Conventions are exact point values (no uncertainty propagated). Use `measurement` for a measured quantity and `inference` for an adjusted constant. In `std.core`, `m_e_codata2022` and `G_codata2022` carry their published marginal uncertainties and input lineage.

To convert Planck lengths to metres, derive the length from $\sqrt{\hbar G/c^3}$ and propagate the uncertainty in $G$.

## `assumption` — Typed Epistemic Premises

Give every assumption a name and one of six lowercase kinds. The kind after the colon determines what the premise can justify. A name such as `regime.linear` does not supply a kind or grant the premise.

- `ontology` — postulates physical entities or couplings (forbidden on raw `measurement`!)
- `regime` — validity regime (flat FLRW, weak field, low redshift, etc.)
- `numerical` — numerical error bound (quadrature, surrogate, truncated series, etc.)
- `calibration` — telescope/detector/anchor calibration model
- `statistical` — likelihood or error distribution assumption
- `mathematical` — mathematical regularity or remainder premise

```plumb
assumption ontology.cold_dark_matter   : ontology "Pressureless cold dark matter."
assumption regime.low_z_cosmography    : regime
assumption numeric.distance_quadrature : numerical "Gauss-Legendre error stays below 1e-6."
assumption calibration.hst_wfc3        : calibration
assumption stat.gaussian_errors        : statistical
assumption math.smooth_integrand       : mathematical

-- Optional: state the proposition a verified claim (Lean or built-in) proves:
assumption math.hypercharge_sum : mathematical "Multiplicity-weighted hypercharges sum to zero."
  states sum(f in sm_family_charges, f["d3"] * f["d2"] * f["Y"]) == 0

-- A claim that discharges one stated premise proves its proposition:
claim grav_u1 discharges math.hypercharge_sum
  by lean "particle/proofs/grav_u1.lean"

assumptions statistical {
  stat.gaussian_clock "Gaussian laboratory clock uncertainty"
  stat.independent_clocks "Independent laboratory clock readings"
}
```

Use `assumptions <kind> { ... }` to group assumptions of one kind. Each entry keeps its full name and can carry a short description.

A `mathematical` or `numerical` premise can state the proposition it assumes with `states <proposition>`. A passing claim of the same proposition discharges it: write `discharges <premise>` on the claim, in the premise's module or in a module that imports it (see [Build a derivation tower across files](/docs/main/composition-and-ladders#build-a-derivation-tower-across-files)). A claim that discharges one premise can leave out its proposition, `claim <name> discharges <premise>`, and then proves exactly what the premise states. Write `claim <name>: <proposition> discharges <premise>, ...` to discharge several premises with one proof or to keep the proposition next to the proof. The `discharges` clause can stand anywhere among the claim's other clauses before `by`. Each premise has one discharging claim. Until the claim passes, the premise stays an open assumption.

Use `numerical` for the error of a numerical method and `regime` for the physical limit a calculation assumes. Only the numerical bound can be discharged directly. `plumb axioms` groups both kinds under open premises until they are resolved (see [What a result rests on](/docs/main/verdicts-and-receipts#what-a-result-rests-on-plumb-axioms)).

## `artifact` and Inline `table`

External raw data files (`Axes`, `Table`, `Matrix`, `CSV`, `FITS`), finite table folds, and inline `table` declarations are documented in [Data Artifacts](/docs/main/data-artifacts).

## `role` — What a Quantity Is

A `role` identifies a measurable quantity by name. For example, $D_M/r_d$ and $D_H/r_d$ are distinct roles with the same dimension. Observables record roles. Predictions and rules produce them. A role has an optional unit and description and defaults to `Dimensionless`.

```plumb
role cosmo.hubble_constant: km/s/Mpc "Present-day expansion rate H0."
role cosmo.redshift
role cosmo.rate(z: cosmo.redshift): km/s/Mpc

roles bao {
  d_m_over_r_d(z: cosmo.redshift) "Transverse comoving distance over drag horizon"
  d_h_over_r_d(z: cosmo.redshift) "Hubble distance over drag horizon"
}
```

`roles <prefix> { ... }` adds the prefix to each entry, giving `bao.d_m_over_r_d` and `bao.d_h_over_r_d` above. Use `plumb list roles` to find standard roles and their coordinate signatures.

In `cosmo.rate(z: cosmo.redshift)`, `z` names the input and `cosmo.redshift` identifies its physical meaning and dimension. A coordinate must name a declared role. Importing that role under an alias preserves its identity. A scale factor and a redshift are both dimensionless, yet a scale factor cannot supply this input.

## `nuisance` and Top-Level `bounded`

```plumb
-- Synthetic shared Gaussian nuisance for a magnitude zero-point.
nuisance zp_phot : mag ~ gaussian(sigma = 0.015 mag)
  assuming calibration.synthetic_photometric_offset, stat.gaussian_errors

-- Synthetic deterministic bound for a common magnitude shift.
bounded ceph_metal_sys : abs(delta) <= 0.020 mag
  assuming calibration.synthetic_metallicity_shift
```

## `measurement`, `inference`, and `benchmark`

All three declare observables with shape `<role>`, `<role> as <unit>`, or `Vector[<axes_artifact>, <unit>]`:

- `<role>` takes its unit from the declared role. `<role> as <unit>` states the unit, which may be any unit of the role's dimension (a `Mpc` role recorded in `kpc`); another dimension is `P0301`.
- `Vector[<axes_artifact>, <unit>]` has one row per item of the axis manifest, and every row names its own declared role.

- Use **`measurement`** for empirical data. It cannot carry `ontology` assumptions (`P0322`).
- Use **`inference`** for a model-conditioned or derived summary. Declare any required `ontology` assumptions with `conditioned on ... requires ...`.
- Use **`benchmark`** for a reference value or synthetic prediction. Name its inputs with `derived from ...` (`P0321`).

A `benchmark` declares an observable. Inside a theory, `predict` maps the theory to a role. Both can supply the model side of a comparison. In the example below, `benchmark.table` is an opaque source tag. Only the word at the start of the declaration introduces the benchmark.

<!-- plumb:check -->
```plumb
role lab.ratio
assumption stat.lab: statistical "Gaussian reading error."
measurement reading: lab.ratio = 2 +- 0.1 assuming stat.lab
benchmark reference: lab.ratio {
  value 2
  derived from benchmark.table
}
theory fixed { predict lab.ratio = 2 }
compare against_reference: reading ~ reference
  accept chi2 <= 1
  expect compared
  by gaussian_ldlt
compare against_theory: reading ~ fixed
  accept chi2 <= 1
  expect compared
  by gaussian_ldlt
```

Write a scalar Gaussian reading as `value +- sigma Unit` so one unit applies to both numbers. Append `assuming` to name the statistical premise. Omit the unit for a dimensionless quantity. Add a braced block after the reading when you need extra clauses such as `conditioned on`, `derived from`, or `bounded`.

```plumb
measurement length: lab.length = 2.4 +- 0.1 m assuming stat.gaussian_errors
```

Available stages inside an observable block (order matters — it is the forward model from physical truth to recorded data):

```plumb
inference example_obs : Vector[my_axes, mag] {
  value          my_table["m_B"]
  transform      x => x - 0.012 mag
  shared         zp_phot along ones
  shared         ceph_metal_sys along 1
  bounded        local_dust : abs(delta) <= 0.02 mag along my_table["dust"]
  noise          gaussian(cov = my_cov) assuming stat.gaussian_errors
  select         mask covariate my_table["z"] > 0.05
  derived from   upstream_anchor
  conditioned on fiducial_fit requires ontology.cold_dark_matter, regime.near_fiducial
    valid when abs(predicted / fiducial - 1) <= 0.1
  assuming       calibration.synthetic_photometric_offset
}
```

Key stage notes:
- `noise` supports `gaussian(sigma = <expr>)`, `gaussian(cov = <matrix>)`, `gaussian(precision = <matrix>)`, `published_null(sigma = <expr>, p_value = <p>)`, `published_limit(confidence = <p>)`, and `published_interval(lower = <quantity>, upper = <quantity>, level = <p>) assuming <construction>`. Post-selected coincidence efficiency is declared with `select truncate latent coincidence(efficiency = <eta>)`.
- `select` supports:
  - `select mask covariate <pred>` — ignorable selection on independent covariates (e.g., `my_table["z"] > 0.05`).
  - `select model coordinate curve["rest_energy"] == wimp.rest_energy` selects the tabulated row at the compared theory's predicted rest energy.
  - `select truncate observed <pred>` — non-ignorable outcome selection (e.g., `select truncate observed x < 24.5 mag`, where `x` is the implicit variable denoting the current observed value at that stage, or a table column like `my_table["m_B"] < 24.5 mag`).
- **Stage order:** `transform`, `bounded`, and `select` are applied in declared order (for example, placing `transform x => x - 0.012 mag` before vs after `select truncate observed x < 24.5 mag` changes which rows survive, and a `transform` after a `bounded` stage scales that systematic!). `noise` and `shared` Gaussian nuisances commute in the pooled covariance.
- `supersedes <observation> when not <assumptions>` marks a deeper-tier `measurement` or `inference` that replaces a compressed summary when an audited candidate does not satisfy one of the listed assumptions. Each listed assumption must appear in the summary's `conditioned on ... requires` clause, and neither side may be a `benchmark` (`P0323`). On a scope block, `when <routed observations> accept chi2 <= <number>` sets the cut for the complete replacement group. For tier routing under audit, see [Verdicts & Receipts](/docs/main/verdicts-and-receipts).
- `derived from benchmark.common` names an opaque data source. Reusing the same tag across observations blocks an independence assumption. Reusing it across a model and its observation blocks circular calibration.
- Use `CSV layout table` with a header and one axis. The optional `labels "id"` and `objects "object_id"` pins check row identities against the manifest. Use comma (default) or space as the delimiter. Fields may be double-quoted. Inside quotes, delimiters are literal and `""` represents one quote. Each record occupies one line. `layout matrix` reads numeric rows, and `layout count_prefixed` reads the dimension followed by its square in entries. Declare matrix axes in order. A square CSV covariance can name its common axis once. Nonzero decimal covariance entries must fit the normal binary64 range.
- A `FITS` artifact reads a finite binary32 or binary64 primary image, a fixed-width `BINTABLE`, or a losslessly tiled image. Use `hdu 2` for the first extension or `hdu "EXTNAME"` to select by extension name. The default is the primary image if populated, or the sole extension if the primary is empty. A binary table has one axis, scalar numeric columns (`B`, `I`, `J`, `K`, `E`, or `D`) and fixed-width ASCII columns. Use `labels` and `objects` to verify identities. To fold over a FITS or CSV table, declare one unit per numeric data column in header order, omitting columns pinned as labels or objects, as in `FITS[mag, Dimensionless]`. Use `axes A` for an image vector and `axes A, A` for a square covariance. Tiled images support `NOCOMPRESS`, `GZIP_1`, `GZIP_2`, and integer `RICE_1`. FITS image axes follow row-major data order.
- Declare a catalogue of stable object IDs with `catalogue sky: "Survey object identifiers"`. Declare a data release with `release dr1: "First public data release" objects sky`. Bind an Axes artifact to it with `release dr1`. Each manifest item may give an `object` string from that catalogue. Rows with the same ID in the same release must agree on role, unit, coordinate and object. A release can declare `covariance C` over a manifest covering all its registered rows. A scalar can name the entire release in `derived from dr1`.
- Comparisons report shared release rows as `Duplicate`, repeated lineage as `SharedLineage`, common catalogue objects as `SharedObjects`, and nonzero cross-covariance between disjoint release rows as `ReleaseCoupled`. The receipt records the class, count and up to eight identifiers.
- A **lineage-only** `inference` (no `value` stage) can represent a shared posterior origin (like `planck_2018_base_lcdm_posterior` in `std.cosmology.cmb.planck_2018`) so downstream marginals (`planck_2018_h0`, `planck_2018_rd`) share a common `derived from` parent and cannot be combined as independent Gaussians.

In a published upper-limit curve, the quantity being limited can be a scalar model parameter. Declare the scan coordinate on the axis itself. For instance, the LZ and XENONnT axes in `std.astroparticle.dark_matter_recoil` use `coordinates (rest_energy: wimp.rest_energy from "m_chi_c2")`.

Suppose `curve` is a `Table[GeV, cm^2]` on axis `scan`. The candidate’s rest energy selects the row. This example requires the reference halo assumption used to infer the limit.

```plumb
inference upper_bound: Vector[scan, cm^2] {
  value curve["upper_limit"]
  select model coordinate curve["rest_energy"] == wimp.rest_energy
  noise published_limit(confidence = 0.9)
  conditioned on recoil_fit requires regime.reference_halo
}
```

When the axis or role declares coordinates, the selected table column must name one of those coordinates and the model must supply its declared role. The column and manifest must agree in physical units on every row, including rows outside the selected point.

A candidate that predicts `wimp.rest_energy = 9000 MeV` selects the 9 GeV row, even with a separate binding `at wimp_rest_energy = 40 GeV`. An imported alias denotes the same role. The role must have one certified value across the supplied point or box, and the selection must identify exactly one row. With `exclusion_contour`, an off-grid prediction yields `unassessed no_applicable_checker`. Selecting an observed response column through an alias of the same table yields `blocked unconsumed_bias`.

For a deliberate lookup at a user-supplied energy, write `select mask covariate curve["rest_energy"] == query_energy` and bind `at query_energy = 40 GeV`.

## `def` — Pure Functions & Expressions

```plumb
def E_flat(z : Dimensionless, Omega_m : Dimensionless) : Dimensionless =
  sqrt(1 + Omega_m * ((1 + z)^3 - 1))

def I_flat(z : Dimensionless, Omega_m : Dimensionless) : Dimensionless =
  integral(u in range(0, z), 1 / E_flat(u, Omega_m))
```

A user declaration with a built-in name, such as `def range`, shadows the built-in in its lexical scope.

Add `when` before `=` to state where a definition applies. The guard can read the
function's parameters and, inside a theory, the theory's members. It uses the
same comparisons and logic as `if`, including chained comparisons and units.

<!-- plumb:check -->
```plumb
def fractional_radius(r: km): Dimensionless when 3630 km < r < 5600 km =
  r / 6371 km

claim middle_mantle: forall r in [4000 km, 5000 km], fractional_radius(r) < 1
  expect conditional_result
  by interval_enclosure
```

Plumb checks the guard before using the definition, including calls from other
definitions, predicates, and predictions. A guard proved false produces
`blocked domain_violation`. If Plumb cannot certify that the guard holds over
the input range, it reports `unresolved bound_too_loose`. For example, a
comparison can remain unresolved when its parameter box straddles a guard
boundary even though a proposed witness satisfies the guard. Narrow the input
range or use an `if` branch that establishes the required bound. In a
`consistency_graph` comparison, Plumb tightens integrals and certified roots in
an undecided guard and then splits the parameter box. A guard proved false on
part of the box reports `unresolved bound_too_loose` for that subbox, and a box
that still needs splitting after `max_validated_boxes` subboxes reports
`unresolved work_limit`. A supplied witness never replaces this check over the
whole box.

A `def ... when` guard checks each call. A rule's [`valid when` clause](#rule--reviewed-role-to-role-maps) checks the input roles supplied to that rule.

A parameter typed `Function[argument units..., result unit]` takes a definition
by name: a top-level `def`, a member definition or backend range binding of the
calling theory, or a theory's `Function` parameter. Plumb checks the call as if
the definition's body were written at the call site with that name in place of
the parameter, so guards, certificates and refusals are those of the written-out
form. Inside a theory the name reads the compared theory's member, including a
member a child theory replaces.

<!-- plumb:check -->
```plumb
def window_sum(D: Function[Dimensionless, Dimensionless], lo, hi): Dimensionless =
  sum(l in range(lo, hi), D(l))
def triangular(l) when l >= 0 = l * (l + 1) / 2

claim first_four: window_sum(triangular, 0, 4) == 10
  expect conditional_result
  by exact_rational
claim negative_multipole: window_sum(triangular, -1, 1) == 0
  expect blocked domain_violation
  by exact_rational
```

Supported expression forms:
- Arithmetic: `+`, `-`, `*`, `/`, `^`, unary `-`
- Comparisons & logic: `==`, `!=`, `<`, `<=`, `>`, `>=`, `and`, `or`, `not`
- Built-in constants & math: `pi`, `inf`, `ones` and the functions in [Expressions, Built-In Functions & Control Forms](/docs/main/language#expressions-built-in-functions--control-forms)
- Indexing: `my_table["col_name"]`
- Binders & aggregations: `integral(u in range(a, b), body)`, `sum(row in my_table, body)`, `prod(...)`, `let x = e1 in e2`, `if cond then e1 else e2`

Circular functions take an angle. For example, `sin(90 deg)` is exactly `1`, and one degree equals 3600 arcseconds. `tan(a)` requires an angle range free of poles. The principal inverse functions `asin`, `acos`, and `atan` return angles. The hyperbolic functions `sinh`, `cosh`, and `tanh` take and return dimensionless values.

Use `deriv(x, e)` for a partial derivative with respect to an independent scalar coordinate. Its unit is the unit of `e` divided by the unit of `x`. For example, `deriv(a, sin(a)) * 1 rad` equals `cos(a)`. Through an `integral`, `deriv` differentiates under the integral sign and adds the terms from limits that depend on `x`. A derivative at a pole, a domain hole, an unresolved branch boundary, or a point where the arguments of `max` or `min` are equal cannot be certified.

Integration limits may depend on parameters in predictions and `certified_quadrature` claims. Plumb encloses the integral for each parameter assignment, including assignments that reverse the limits. Use consecutive `forall` binders with finite intervals to check a bound over a parameter box.

<!-- plumb:check -->
```plumb
claim decay_integral : forall a in [1, 2],
  integral(x in range(0, a), exp(-x)) < 0.9
  expect conditional_result
  by certified_quadrature
```

Use `certified_root` when a model defines a coordinate implicitly. The bracket endpoints must be strictly ordered with compatible units. Plumb checks that the residual has a derivative of one strict sign throughout the bracket and that the endpoint values enclose zero. An endpoint may itself be the root. For parameter boxes these conditions must hold for every assignment in the box being evaluated. The result encloses all corresponding roots. Its width can reflect parameter variation as well as numerical precision.

<!-- plumb:check -->
```plumb
def implicit_coordinate(p : Dimensionless) =
  certified_root(x in range(1, 2), x^6 + p * x^3 - 18)

claim coordinate_bound : forall p in [1, 2], 1.4 < implicit_coordinate(p) < 1.7
  expect conditional_result
  by interval_enclosure
```

Root enclosures can be used in interval claims and theory predictions checked by `consistency_graph`. Use a bracket on which the residual is differentiable with a derivative bounded away from zero. The residual may contain integrals with constant limits, which Plumb differentiates under the integral sign, refining the integration panels and subdividing the bracket together. If that slope still has both signs when the root's work limit runs out, the check is `unresolved work_limit`; narrow the bracket. A residual that is undefined at a point Plumb samples in the bracket gives `blocked domain_violation`, and a residual that exhausts the evaluation budget gives `unresolved work_limit`. An integral whose limits move with the root variable is refused as `blocked unsupported`; substitute `t = a + (b - a) * u` to integrate over fixed limits. Plumb currently requires an explicit formula if you need derivatives of the root as a function of other parameters.

## `theory` — Parameters, Assumptions, Definitions, and `extends`

```plumb
theory flat_lcdm {
  param H0 in [50, 90] km/s/Mpc
  param Omega_m
  param r_d : Mpc
  assume ontology.cold_dark_matter, regime.flat_lcdm_background
  def H_at(z : Dimensionless) : km/s/Mpc = H0 * E_flat(z, Omega_m)
}
```

- Start every theory or mixin parameter with `param`. Write `param x` for a dimensionless parameter or `param x: Unit` for a typed parameter. To give it a default box, write `param x in [lo, hi]`, `param x in [lo, hi] Unit`, or `param x: Unit in [lo, hi]`. A `consistency_graph` comparison uses the default box when it has no explicit `at` binding for that parameter.
- `assume <assumption>, ...` lists the premises the theory itself vouches for.
- `def` members are functions and constants of the theory.

Use `where` to restrict the domain jointly across parameters. This CPL prior requires their sum to stay below zero.

```plumb
theory cpl_prior {
  param w0 in [-3, 1]
  param wa in [-3, 2]
  where w0 + wa < 0
}
```

All `where` clauses must hold. Predicates can read theory parameters and definitions, use chained comparisons, and combine comparisons with `and`, `or`, and `not`. Compared quantities must have compatible units. In `consistency_graph`, the clauses restrict the parameter boxes. Plumb certifies each reported witness against all clauses and reports `blocked domain_violation` for a parameter value fixed with `at` (or `--fix`) outside the domain or a domain it can prove empty. Lean goals, proofs, and refutations use the clauses as hypotheses.

## Extending a theory

Use `extends` to change a theory while keeping its other predictions and constraints.

```plumb
theory early_shift extends flat_lcdm {
  param eps : Dimensionless in [0, 0.1]
  assume ontology.cand.early_shift
  override def H_at(z : Dimensionless) : km/s/Mpc = (1 + eps) * H0 * E_flat(z, Omega_m)
}
```

The child inherits the parent's parameters, definitions, assumptions, predictions and `where` clauses. Additional clauses restrict the domain further. A cycle in the `extends` chain gives `P0330`.

- Use `param`, `def` or `predict` for a new declaration. Replacing an existing one requires `override`. A missing target or an implicit replacement gives `P0324`. Replace each member or role at most once.
- `override param` can change a parameter box or let a fixed scalar vary. `override def` can change a definition or fix a parameter. Preserve the argument count and dimensions of the inherited member (`P0301`).
- After `override def` fixes a parameter, remove its `at` binding from claims and comparisons. A comparison can still use `at` for a separate prediction coordinate with the same name.
- `override predict instrument.distance = reading` replaces the prediction for that role, including its premises. For a group, write `override predict group_name { ... }`. Every role in the group must already have a prediction. Put new roles in a separate `predict` declaration.
- An inherited prediction reads the child's members. If a replacement changes a dependency, even through a helper or a sibling role, the prediction loses its inherited `assuming` premises. Restricting a parameter to a subinterval with the same type and backend preserves those premises. Plumb compares the bounds after unit conversion.
- Write `relax premise, bundle` inside the child to withdraw assumptions granted by the parent or its active predictions. The withdrawal also applies to inherited predictions and further descendants. The child cannot grant the same premise at the same time. A later descendant can explicitly restore it with `assume` or a prediction's `assuming` clause.

An inherited `where` clause can also depend on a replaced member. Suppose `base` declares a parameter `cap` and a definition `cutoff`. The two qualified names have different meanings.

- `base.cap` reads the parameter on the selected theory, even if an intermediate theory fixed it with `override def`.
- `base.cutoff` uses the formula declared in `base`. Parameters in its formula or its validity condition still read their values on the selected theory.

When a prediction calls a definition on a sibling theory, that definition uses the sibling's own parameter values. A missing value stays unresolved. See [the calibrated range example](/docs/main/composition-and-ladders#when-a-calibration-depends-on-the-tested-range).

In a frozen audit, changing a trusted ancestor's dependencies or relaxing a premise can remove the authority to use its grants. Any premise asserted by the candidate needs scope permission. Conditioning may then require a different observation supplied by the referee.

<!-- plumb:check -->
```plumb
assumption regime.fixed_offset : regime
role instrument.distance : m

theory fixed_offset {
  param offset in [0, 0] m
  assume regime.fixed_offset
  def reading = 10 m
  predict instrument.distance = reading
}

theory fitted_offset extends fixed_offset {
  override param offset in [-1, 1] m
  override def reading = 10 m + offset
  relax regime.fixed_offset
}

theory calibrated_offset extends fitted_offset {
  override predict instrument.distance = reading + 0.1 m
}

measurement distance : instrument.distance = 10.5 +- 0.1 m {}
compare check_offset : distance ~ fitted_offset
  accept chi2 <= 1
  expect compared
  by consistency_graph

compare check_calibration : distance ~ calibrated_offset
  at offset = 0.4 m
  accept chi2 <= 1
  expect compared
  by gaussian_ldlt
```

Use the child's name in `compare`, `audit`, or another `extends` declaration. An audit's complexity accounts for free parameters, charged numeric literals, and withdrawn assumptions.

## Assumption bundles and mixins

`assumptions early = regime.background, calibration.ruler` names a list of premises. The list may contain other bundles. Use a bundle anywhere an assumption list is accepted, including `assume`, prediction `assuming`, rule `requires` and `grants`, observable conditioning and supersession, `scope allow`, and `relax`. Import a bundle by name with `import my_module (early)` or qualify it as `my_module.early` after importing the module. Plumb expands bundles at the point of use and counts each premise once. In an audit, candidate grants from a bundle need the same scope permission as premises written directly in the candidate.

A `mixin` packages parameters, definitions, theory-wide assumptions, and predictions. Write `include <mixin>` inside a theory or another mixin. Mixins can be imported like other declarations. Their predictions and definitions can refer to members of the theory that includes them, with dimensions checked in that theory. A comparison can name the resulting theory or one of its named prediction groups, such as `T.grp`.

- The same mixin contributes its members once, even when included along several paths. Two distinct mixins in one theory cannot declare the same member or predict the same role.
- Use mixins for independent components. An inclusion cannot silently replace an inherited member or prediction. Write any `override` or `relax` in the host theory. A direct replacement of a mixin member or role also requires `override`.
- A host member cannot shadow a module definition read by the mixin. Give the member a distinct name.
- A mixin prediction loses its premises if a replacement changes a member or sibling role it reads. Narrowing the same parameter box preserves its premises.
- A candidate's included assumptions and prediction premises require scope permission. The audit prices parameters and numeric literals introduced by the inclusion.
- Bundles and mixins must have acyclic dependencies (`P0330`).

## `predict` — From a Theory to Roles

Write `predict <role> = <expression>` inside a theory to supply a value for that role. A named group can predict several roles together.

```plumb
theory background extends flat_lcdm {
  predict cosmo.hubble_constant = H0
    assuming regime.low_z_cosmography

  predict lcdm_bao assuming regime.template_near_fiducial {
    bao.d_m_over_r_d(z) = c * I_flat(z, Omega_m) / (H0 * r_d)
    bao.d_h_over_r_d(z) = c / (H0 * E_flat(z, Omega_m) * r_d)
    bao.d_v_over_r_d(z) = (z * d_m_over_r_d(z)^2 * d_h_over_r_d(z))^(1/3)
  }
}
```

- Every target is a declared role, every arm is labelled with one target (by its full path or its last segment), and every target has exactly one arm (`P0302`, `P0121`).
- An arm's body has the dimension of its role (`P0301`).
- Coordinates bind **by name**, even when there is only one. A row labelled `a=0.5` cannot supply a binder `z`, even with `at z = 0.5`. Omit all binders for a prediction independent of the coordinates.
- An `at z` binding supplies a local coordinate when the prediction takes `z` as an argument. If the same check also needs an independent theory parameter named `z`, give them distinct names. Plumb refuses an ambiguous binding with `axis_mismatch`.
- For a role with a coordinate signature, write the binders in declaration order. A scalar observation with no row coordinates needs an explicit `at` value for each binder. One `at` binding may serve multiple arms only for the same coordinate role. A role call must supply every declared coordinate, even when the chosen prediction is constant. Pass a binder of the required role, a value produced by that role or a named fixed value such as `d_v_over_r_d(z = 0.106)`.
- For a role without a signature, one matching row coordinate may share an arm with other binders supplied by `at`. With several row coordinates the names must match the arm's binders exactly, in any order. Duplicate names, unexpected keys and incompatible units block the comparison. A row without coordinates can use matching `at` bindings. When forwarding a binder positionally to a role without a signature, its label must match the receiving binder. Give both roles coordinate signatures to establish a shared physical meaning across different labels.
- An arm may read a sibling role by its last segment or full path, as a value or applied to binders (`d_m_over_r_d(z)`). A binder or theory parameter of the same name takes precedence; write the full path to read the role.
- A prediction's `assuming` clause satisfies `conditioned on ... requires` and enters the ledger only when that prediction is evaluated.
- Append `shared <bounded> along <weight>` to an arm when the prediction itself is only known to within a worst-case bound, for example the certified error of a surrogate: `predict cosmo.omega_de = omega_hat(lam) shared surrogate_error along 1`. The weight is an exact dimensionless number. The systematic's bound has the role's dimension, and its `assuming` premises enter the ledger with the prediction. `bounded_gaussian`, `gaussian_ldlt`, `consistency_graph` and `exclusion_contour` carry the shift with the opposite sign to an observation's, so the same systematic on both sides cancels. A rule or another arm of the theory that reads the shifted role gives `blocked unconsumed_bias`: declare the propagated systematic on the prediction of the role you compare instead.

## `rule` — Reviewed Role-to-Role Maps

A rule derives roles from other roles independently of the theory. `requires` lists premises that must already hold. `grants` lists premises the rule contributes when applied.

```plumb
rule alpha_drift_from_log_slope: (atomic.alpha_log_slope, cosmo.hubble_constant) -> atomic.alpha_drift
  grants regime.alpha_log_slope_today
  = -alpha_log_slope * hubble_constant

rule brans_dicke_ppn: (gravity.scalar_tensor_omega) -> gravity.ppn_gamma_minus_one
  requires regime.unscreened_solar_system
  grants regime.ppn_metric
  = -1 / (2 + scalar_tensor_omega)

rule product_from_background : (cosmo.hubble_constant, cosmo.drag_horizon) -> cosmo.h0_rd, cosmo.rd_over_h0
  {
    cosmo.h0_rd = hubble_constant * drag_horizon
    cosmo.rd_over_h0 = drag_horizon / hubble_constant
  }
```

A rule can limit its numeric domain with one or more `valid when` clauses after `requires` and `grants`. Each clause compares a declared input role to a numeric literal of the same dimension. For a dimensionless input, `valid when mod(input, 1) == 0` requires an exact integer. A continuous interval containing nonintegers fails this guard. For example, a rule with a lifetime input can specify a closed interval:

```plumb
rule local_response: (neutron.total_mean_life) -> bbn.helium_mass_fraction
  requires ontology.sbbn_beta_decay, regime.yeh_2023_local_helium
  valid when total_mean_life >= 868.4 s
  valid when total_mean_life <= 888.4 s
  = yeh_2023_helium(total_mean_life)
```

Plumb checks the inputs supplied by the selected prediction or rule chain on each selected row. Every bound must hold over the entire declared comparison box, even if a proposed witness satisfies it. A failed or uncertifiable bound produces `blocked domain_violation`. Guarded inputs require scalar expressions with known dimensions throughout. Use the compared theory's parameters and unqualified members. Coordinate-taking arms, implicit table rows, and theory-qualified member references cannot certify an input bound. A `def` called from an input expression must also satisfy any guard declared with `when`.

Inside an arm each input role is in scope by its last segment or full path. Arms follow the same coordinate rules as prediction arms.

To compare a redshift prediction with values indexed by scale factor, write the conversion explicitly. This example assumes a positive scale factor normalized to one today and uses a toy linear distance law.

<!-- plumb:check -->
```plumb
role epoch.scale_factor
role epoch.redshift(a: epoch.scale_factor)
role demo.distance(z: epoch.redshift): m
role demo.length(a: epoch.scale_factor): m

def redshift_at(a): Dimensionless when a > 0 = 1 / a - 1

rule convert: (demo.distance) -> epoch.redshift, demo.length {
  epoch.redshift(a) = redshift_at(a)
  demo.length(a) = distance(redshift(a))
}

theory model { predict demo.distance(z) = z * 1 m }
measurement observed: demo.length = 1 +- 0.1 m
compare point: observed ~ model at a = 1/2
  accept chi2 <= 1
  expect compared
  by gaussian_ldlt
```

Here `redshift(a)` has role `epoch.redshift`. Passing `a` directly, even as `distance(z = a)`, fails the role check (`P0302`). A coordinate with the wrong dimension gives `P0301`.

For a role without a theory prediction, Plumb looks for a chain of up to six rules whose starting inputs the theory can predict. Each evaluated rule's grants enter the ledger and count toward conditioning. The receipt records the chain in `bridge_id`.

- A prediction of the theory always outranks a rule.
- No chain: `blocked missing_bridge`. Two chains (two predictions of the same theory onto the role, or two rules that both reach it): `blocked ambiguous_bridge` — Plumb never picks one for you.
- Rules must not form a cycle (`P0330`).

## `condition`

```plumb
-- Condition defines a reusable correspondence requirement over any theory `T : Theory`
condition weak_field_limit(T : Theory, delta : Dimensionless) =
  forall x in (0, delta], 0 <= T.support_ratio(x) - 1 <= (1 - delta)^(-1/2) - 1
```

## `claim` and `compare`

**`claim`** verifies pure mathematical, symbolic, quadrature, scaling, or Lean-certified statements:

```plumb
claim scaling_degeneracy :
  forall s in (0, inf), invariant background.lcdm_bao under (H0, r_d) -> (s * H0, r_d / s)
  expect conditional_result
  by exact_scaling

claim my_identity : 1 + 1 == 2
  expect conditional_result
  by exact_rational

-- Sidecar Lean 4 proof (target generated by `plumb lean goal`, scaffolded by `plumb lean init`):
claim grav_u1 : sum(f in sm_family_charges, f["d3"] * f["d2"] * f["Y"]) == 0
  assuming math.sm_three_weyl_families
  by lean "particle/proofs/grav_u1.lean"

-- Existing local Lake project theorem:
claim balance : 1 / 2 + 1 / 2 == 1
  by lean theorem Model.balance from lake "formal" module Model

-- Explicit Lean 4 counterproof (verifies ¬P and reports `conflict`):
claim impossible : 1 == 0
  expect conflict
  by lean refute "proofs/impossible.lean"
```

A claim can discharge stated premises, including premises declared in an imported module. Write `discharges <premise>, ...` among its clauses before `by`:

```plumb
claim rvm_expansion_positive: forall z in [0, 2], forall om in [0.2, 0.4], forall nu in [-0.01, 0.01], rvm_e2(z, om, nu) > 0
  discharges math.cand.rvm_expansion_positive
  by interval_enclosure
```

Claims can also test theory-condition correspondence (`T supports cond(...)` / `T conflicts cond(...)`), supply explicit `witness x = ...`, and declare `assuming ...`.

An `ode` proposition states that closed-form surrogates track the solution of an initial value problem within a residual and an error bound. Check it `by ode_residual` (see [Certify an ODE surrogate](/docs/main/checkers-and-diagnostics#certify-an-ode-surrogate)):

```plumb
-- Taylor polynomials of sin t and cos t for x' = v, v' = -x.
claim oscillator:
  ode t in [0, 1] {
    x' = v from 0 approx t - t^3 / 6 + t^5 / 120 - t^7 / 5040,
    v' = -x from 1 approx 1 - t^2 / 2 + t^4 / 24 - t^6 / 720 + t^8 / 40320
  } residual <= 0.00003, error <= 0.0001
  by ode_residual
```

A surrogate can carry its own `residual <= eps, error <= delta`. Surrogates can also come in contiguous pieces after a system declared without them, `ode t in [0, 2] { y' = -y from 1 } on [0, 1] { y approx s0 } residual <= eps, error <= delta on [1, 2] { y approx s1 } residual <= eps, error <= delta`.

**`compare`** tests one or more observables against a model: a `theory` (each observed role is produced by the theory's one prediction onto it, or by a chain of rules), a named prediction group (which must target every observed role), another observable `obs1 ~ obs2`, or a `condition`:

```plumb
-- Point evaluation with exact `at` bindings
compare single_point : obs_a ~ my_theory
  at     H0 = 70 km/s/Mpc, Omega_m = 0.3
  accept chi2 <= 16
  expect compared
  by gaussian_ldlt

-- Joint multi-observable consistency over a compact parameter BOX (`in [lo, hi]`)
compare network_check : obs_a, obs_b, obs_c ~ my_theory
  at     H0 in [60, 80] km/s/Mpc, r_d in [140, 155] Mpc, Omega_m = 0.3
  accept chi2 <= 25
  expect compared
  by consistency_graph
```

Supported `accept` budgets include `chi2 <= B`, `chi2 < B`, and `abs(pull) <= B` (and reversed forms like `B >= chi2`). Always supply a dimensionless budget; dimensional budgets are refused. Under `consistency_graph`, a budget's threshold must be fixed: reading `chi2`, `pull`, `p_value`, or `excess` is refused.

Notes on `compare` bindings and multi-observable comparisons:
- `at` only needs to bind parameters the evaluated arms actually read. Under `consistency_graph`, a parameter left unbound takes the default box its theory declares (`name in [lo, hi]`).
- For a unitful interval in `at`, write either a trailing shared unit (`name in [lo, hi] Unit`) or a unit on each endpoint (`name in [lo Unit, hi Unit]`), matching theory parameter boxes. Do not attach units both inside and after the brackets.
- A comparison against a theory resolves each observed role separately, so the observables may record distinct roles and units, and several observables of one role share one prediction (under `gaussian_ldlt`, `bounded_gaussian`, and `consistency_graph`).
- Naming a prediction as the model selects that prediction even when its theory has another prediction onto the same role.
- Run `plumb fmt <file>...` to normalize layout and decimal spelling. Scientific notation such as `2.1e-5` keeps its exponent. A declaration wider than 100 columns breaks at operators, call arguments, list commas, `let` bindings, `if`/`else` branches and `ode` equations; quoted statements move to their own line but are never split. Comments stay where you wrote them.

## Scopes and audit policies

```plumb
scope hubble_audit {
  check first_check
  check second_check after first_check
  open cluster_lensing "Cluster lensing still needs a check."
  note sample "The sample covers the northern field."
}
```

If `first_check` fails to pass, Plumb blocks `second_check` pending that upstream result. An `open` entry adds an unassessed obligation. Use `note [name] "text"` for a caveat that appears in the receipt and leaves coverage and the verdict unchanged.

When an equation is missing, name the kind of link, its input roles and its output role.

- Use `physical` for an unknown physical relation, such as the effect of an altered force on stellar luminosity.
- Use `measurement` for an unknown response of an instrument, selection procedure or estimator. Even with a known brightness change, the effect on a fitted distance may be unknown.

```plumb
role stars.brightening: mag
role ladder.distance_shift: mag
assumption regime.fixed_sample: regime "The same stars enter both fits."

scope calibration {
  open reduction: measurement (stars.brightening) -> ladder.distance_shift requires regime.fixed_sample "How does the fitted distance respond to a change in individual stellar magnitudes?"
}
```

`requires` is optional. The roles and premises must exist. `plumb discover` follows this possible dependency in either direction and labels the question. An `open` entry supplies no value and grants no premise. Even predicting the output directly leaves this question open. To close it, the referee must replace the entry with a reviewed calculation and check.

A referee can freeze observations, acceptance budgets, and audit policies before selecting a theory. A block can depend on a structural claim or another block in the same scope. In a multi-observation block, `obs.chi2` names the score for that observation and `chi2` names the joint score.

```plumb
scope distance_tests {
  baseline reference_theory
  limit price <= 3, free_parameters <= 3
  alpha 0.05
  allow calibration.reviewed
  check anchor: local_distance accept chi2 <= alpha
  check pair: local_distance, distant_distance
    accept local_distance.chi2 <= 9, distant_distance.chi2 <= 4, chi2 <= 10
    after anchor
}
```

For a single published limit or interval, write `check endpoint: observation by exclusion_contour`. Its published endpoints supply the acceptance criterion. Plumb compares the predicted enclosure (or point value when parameters are fixed via `plumb audit --fix`) against the published endpoints; a box that straddles an endpoint remains unresolved. Plumb evaluates each endpoint block individually, lists evaluated block IDs in `global_joint.measures["joint.endpoints"]`, and builds the joint Gaussian score from Gaussian blocks only.

Frozen scope policies:
- `baseline <theory>` — sets the reference theory used to measure a candidate's added `free_parameters` (when the candidate extends the baseline) and `dropped_assumptions`.
- `limit price <= N, free_parameters <= M` — caps candidate complexity (`price = free_parameters + numeric_literals + dropped_assumptions`) and added free parameters. `plumb fmt` normalizes each limit onto its own `limit ...` clause.
- `alpha <p>` sets a decimal upper-tail probability strictly between zero and one. A block with `accept chi2 <= alpha` uses the χ² critical value for its selected Gaussian rows. Each row contributes one degree of freedom at a candidate point. This calibrates the block's acceptance region. The audit still searches the declared parameter box for a common point. Write a numeric cut to set a fixed budget.
- `accept q_dmap <= <number>` adds a cut on the difference between the overall minimum χ² and the sum of the minima of the scope's blocks. Declare at least two observation check blocks in that scope. The cut requires certified bounds for a complete, independent partition and is unresolved if the bounds straddle the threshold or the partition cannot be certified.
- `share witness with <scope>` also audits the linked scope against the same theory. Use a qualified path for an imported scope. A comma-separated list links several scopes. Links can be followed transitively and must be acyclic. Every linked scope keeps its own checks and conditioning policies. The audit also checks their budgets at one common parameter assignment.
- `allow <assumptions>` authorizes the listed library premises when a candidate theory or one of its `predict` mappings asserts them under audit. Conditioned audit blocks automatically admit a `mathematical` or `numerical` library premise discharged by a passing library claim.

In a linked audit, the primary scope's `baseline` and `allow` declarations determine the reported complexity and `price`, and each scope applies its own `limit`s using its own baseline, authorized assumptions, and observation checks.
Plumb checks for accommodation and unused parameters against each linked scope's own baseline, so a parameter inherited from the primary baseline can still count as added against a companion baseline.

A candidate can declare its theory and referee immediately after the imports. Use the imported scope's full name.

```plumb
import std.atomic

audit proposal against std.atomic.alpha_variation
```

Define `theory proposal` in the same module. Both `plumb check` and `plumb validate` evaluate the candidate's claims and the frozen scope.

## Run a named experiment

Give each experiment its own name when testing several questions in one file.
Here the first audit searches a parameter range and the second tests a
specific value of the same parameter.

```plumb
theory light_time {
  param offset in [-1, 1]
  predict gravity.ppn_gamma_minus_one = offset assuming regime.ppn_metric
}

audit mechanism: light_time against std.gravity.cassini {
  free offset
}

audit null: light_time against std.gravity.cassini {
  fix offset = 0
}
```

Save this as `test.plumb`. Run `plumb experiments test.plumb` to see the
questions, then `plumb audit test.plumb --case null`. Use the same
`--case` with `plumb goals` or `plumb axioms`. A file with one experiment
also works with `plumb check`. This checks the file's own claims, comparisons
and fits alongside the experiment. In a locked library, `plumb validate` runs
every named experiment and verifies those independent expectations.
`plumb audit --case` reports the selected scope alone. A passing scope
cannot establish a separate claim in the candidate file.

- `fix` restricts the trial within the theory's declared bounds. A conflict at
  that point alone cannot exclude the entire mechanism.
- `free` lists the coordinates that can vary. If you list any, list them all.
  Leave out a fixed coordinate or a parameter whose bounds coincide. Omitting
  the list leaves every varying coordinate available to the search.
- `witness from "seed.json" sha256 "<digest>"` proposes a search point.
  Use the file's 64 lowercase SHA-256 digits and a relative path under
  the module's directory. The file maps parameter names to quoted values
  with units where needed. A repeated fixed coordinate must agree exactly
  after unit conversion. For example, a witness may repeat `1 km` as
  `1000 m`.
  A witness alone never restricts the search domain.
- `published fit <name>` identifies the source fit for a study's overlap
  analysis. It grants no assumptions or evidence.

The receipt identifies the experiment, theory, fixed and unfixed coordinates,
and any witness digest and published fit. Changing the case selects a
separate attempt even if the resulting scores happen to agree.

## Fit and emit quantities

A linear fit declares its observation vector and a design matrix whose first axis names parameters and whose second axis names observations. Inside the fit, index a parameter by its axis item ID.

```plumb
fit ladder: magnitudes ~ linear(design) as q
  emit (anchor: sn.absolute_magnitude = q["M_B"])
  accept chi2 <= 12
  by validated_gls
```

Each emitted label has a declared role. An emission can include exact affine combinations of the parameter coordinates. To emit a role with a coordinate signature, project a named design parameter of the same role directly, as in `q["bin_a"]`. The fitted row retains its physical coordinates in the joint result, scalar exports and views. A named `view label(axis_a, axis_b)` groups emitted labels in the stated order.

A scalar observation that takes its value directly from an export of the same role retains the export's coordinates. Averaging values at different locations cannot establish a single location. Downstream fits must preserve the coordinates whether they take the export as an observation or pin it to a design parameter.
