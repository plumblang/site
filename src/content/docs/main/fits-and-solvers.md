---
title: "Linear Fits & Cosmology Solvers"
shortTitle: "Linear Fits & Solvers"
chapter: 12
order: 12
section: "Verification & Tooling"
description: "Projected linear fits, emitted affine factors, CLASS and CAMB point evaluations, and Python solver parity examples."
version: "main"
---
## Linear fits and emitted factors

`validated_gls` is the method for a linear `fit`. P0316 flags an emission that cannot be expressed as an affine function of the named fitted coordinates with exact rational coefficients.

Every output inherits the observations, pins and offset used in the fit.
A view also inherits the inputs and assumptions of the emissions it selects.
For example, `q["p"] + reading` carries the calibration `reading` into any
comparison or pin that uses this output. If `reading` supplies the centre of
an observation already in the fit, using it again in the offset or an
emission blocks the fit with `circular_calibration`. Use the fitted coordinate
to propagate the measurement and its uncertainty.

An independent calibration has uncertainty too. Using its bare centre as
an offset or emission would omit that uncertainty. Plumb refuses the fit
with `unspecified_uncertainty`. Include the calibration as a fitted input,
or use a [fixed reference](/docs/main/composition-and-ladders) if the question
explicitly conditions on its centre. That choice remains in the assumptions
of each affected output.

If only one emission omits this uncertainty, the complete fit and all views
that include the emission are withheld. A separately certified view can
still be compared or pinned when it uses only unaffected outputs. An
uncertain offset affects every output.

A linear fit reports a certified interval for the minimum chi-square and its
degrees of freedom. With zero Gaussianity defect, the `qhat` receipt measures
and `q["axis_id"]` in acceptance conditions use the same Gaussian-marginalized
covariance as the minimum chi-square. With bounded shifts they enclose
the fitted coordinate over all allowed shifts. With any nonzero Gaussianity
defect, `surrogate_qhat` measures describe the minimizer of the affine
approximation. Acceptance conditions that read a fitted coordinate then
return `unresolved`. A dependent design returns
`non_identifiable`. If a covariance null direction carries a data contrast,
inspect `nullspace.contrast`. A declared `projected by B` checks the
covariance range and requires the discarded data, design, and systematic
contrasts to vanish. If the covariance was rounded, `projected by B rounding
<= r` gives the absolute error bound per covariance entry in the numerical
coordinates of the observations. It does not give the data any extra
uncertainty. Use `projected by B discard contrasts` to fit the marginal
experiment on the retained coordinates. If needed, place the rounding
allowance after `discard contrasts`. The receipt records the rank, discarded
contrasts, and any covariance rounding allowance.

`P0317` identifies split pins from one fit. Declare the needed coordinates in
one upstream view and pin that view once. `P0302` identifies a role mismatch
between a pinned axis and the consuming parameter.
`P0318` identifies invalid fit bounds, such as reversed validity endpoints or
a negative Gaussianity defect.

## CLASS thermodynamics at one cosmological point

A scope can use a CLASS calculation at one point with `backend class` or
`backend class_ede` inside its braces. In the candidate entry, bind an output
explicitly inside the selected theory. For example, this CLASS-EDE binding names
the comoving sound horizon at baryon drag:

```text
param ruler : Mpc from class_ede.drag_horizon(0.7087, 0.022606, 0.12736, 0.09, 3.54, 2.76, 0.01 Mpc)
```

The first six numbers give little *h*, physical baryon and cold-dark-matter
densities, the peak EDE fraction, log₁₀ of the critical redshift, and the
initial field angle. The final argument declares an absolute code/model
discrepancy at this point. The 0.01 Mpc value illustrates the syntax. A study
must justify its own discrepancy. A coordinate may also name a dimensionless
parameter declared with equal literal bounds in the same theory. All remaining
theory parameters, including inherited ones, need singleton bounds.

| Backend binding | Quantity | Model settings |
| --- | --- | --- |
| `class.drag_horizon(h, wb, wc, n_ur, me, error)` | Comoving drag horizon in Mpc | Flat background, `reio_parametrization = reio_none`, mass ratio *me* before an instantaneous transition at redshift 50, fixed fine-structure constant. `n_ur` counts the ultra-relativistic component separately from the massive state. |
| `class.theta_star(h, wb, wc, n_ur, me, error)` | Dimensionless angle where Thomson optical depth excluding reionization reaches one | Same public CLASS model (`reio_parametrization = reio_none`). Plumb divides the reported 100θ by 100. |
| `class_ede.drag_horizon(h, wb, wc, f, logz, theta_i, error)` | Comoving drag horizon in Mpc | Axion-like scalar with index 3, `CC_scf = 1` and `N_ur = 2.0328`. |
| `class_ede.theta_s(h, wb, wc, f, logz, theta_i, error)` | Dimensionless angle at maximum visibility | Same EDE model. The visibility maximum and unit optical depth define distinct epochs. |

Both configurations use HyRec, BBN helium, one 0.06 eV massive neutrino
and a 2.7255 K photon temperature. The public CLASS configuration uses
`reio_parametrization = reio_none` and the 2025 BBN table, and refuses
non-standard `me` or `n_ur` coordinates whenever the theory claims standard
recombination, standard `N_eff = 3.046` neutrinos, or early-LCDM compression
premises. The EDE configuration uses the 2017 BBN table. Use an
installed CLASS or CLASS-EDE executable that supports the selected
configuration, with its `external/` tables beside it. The adapter follows the
settings and output formats in the reference sources.
[CLASS reference](https://github.com/lesgourg/class_public/tree/3ad9caf3f9425cc7d6e17298e82c5b7b61f7bee3),
[CLASS-EDE reference](https://github.com/mwt5345/class_ede/tree/5a131c91d657dd9a7c6364cc45b038710f8d0d97)

```sh
plumb audit point.plumb --scope frozen --class "$CLASS_BINARY" --out point-attempt
```

`--class` uses the executable and tables on disk and records their digests
in the receipt. Supply `--class-sha256` to verify the executable against a
known digest and the tables against the reference digests. `--locked`
requires that executable pin and verifies workspace inputs. The example's
local `frozen` scope and its dependencies must already be in `plumb.lock`.

Use the bound names in ordinary predictions. Each observation keeps its
conditioning. A referee-declared `supersedes` can route a dropped premise
from a single-observation block to a unique deeper observation under that block's cut. The referee should
specify a companion block with its own cut when that statistic changes.

The receipt's `backend_point` records the reported solver version,
configuration, executable and table digests, typed outputs, and discrepancy
and print-rounding allowances. Each
comparison propagates the entire declared interval through its prediction.
An interval crossing an acceptance boundary can leave the finding unresolved.
These are backend-evaluated point diagnostics. They provide neither a whole-box
audit verdict nor a spectra likelihood. Numerical bounds remain conditional on
the stated discrepancies. The host runtime and dynamically linked system libraries
are part of the external solver trust boundary. The private cache reuses matching solver output;
`--no-cache` executes the solver again.

## CAMB thermodynamics and spectra at one cosmological point

A frozen scope authorizes these point diagnostics with `backend camb`. Place
the bindings inside the selected theory and use the bound names in predictions.

```text
param rd : Mpc from camb.drag_horizon(0.674, 0.0224, 0.12, 3.044, 1.0146666666666666, 0.000644866570625114, 0.245, 2.1e-9, 0.965, 0.054, 0.01 Mpc)
param theta : rad from camb.theta_s(0.674, 0.0224, 0.12, 3.044, 1.0146666666666666, 0.000644866570625114, 0.245, 2.1e-9, 0.965, 0.054, 0.0000001 rad)
param tt : Dimensionless from camb.lensed_tt(0.674, 0.0224, 0.12, 3.044, 1.0146666666666666, 0.000644866570625114, 0.245, 2.1e-9, 0.965, 0.054, 2000, 1e-14)
```

All bindings at a point take the same ten dimensionless coordinates in this order.

| Position | Coordinate | Domain |
| --- | --- | --- |
| 1–3 | Little *h*, physical baryon density *ω*<sub>b</sub>, physical cold-dark-matter density *ω*<sub>c</sub> | Each positive |
| 4–6 | Total *N*<sub>eff</sub>, degeneracy *g*<sub>ν</sub> of the one massive eigenstate, its physical density *ω*<sub>ν</sub> | 0 < *g*<sub>ν</sub> ≤ *N*<sub>eff</sub>, *ω*<sub>ν</sub> > 0 |
| 7 | Helium mass fraction *Y*<sub>He</sub> | 0 ≤ *Y*<sub>He</sub> < 1 |
| 8–10 | Scalar amplitude *A*<sub>s</sub> at 0.05 Mpc⁻¹, scalar tilt *n*<sub>s</sub>, reionization optical depth *τ* | *A*<sub>s</sub> and *n*<sub>s</sub> positive, 0 < *τ* < 1 |

Use decimal literals or local parameters with equal literal bounds. For a fit
made with CAMB's Python interface, read the massive species' degeneracy from
`params.nu_mass_degeneracies[0]` and its density from `params.omnuh2` after
`set_cosmology`. The latter is a physical density. Supplying a mass in eV
would change the model. Recompute both values when varying the radiation
content or neutrino prescription. [CAMB density conversion](https://github.com/cmbant/CAMB/blob/53c1f1c0208f75223cf3da2b163187deb7310f42/camb/model.py#L693-L709)
and [eigenstate allocation](https://github.com/cmbant/CAMB/blob/53c1f1c0208f75223cf3da2b163187deb7310f42/fortran/model.f90#L253-L276).

| Binding | Quantity |
| --- | --- |
| `camb.drag_horizon` | Comoving sound horizon at baryon drag in Mpc |
| `camb.theta_s` | Sound horizon angle at CAMB's recombination redshift *z*<sub>*</sub>, in radians |
| `camb.lensed_tt`, `camb.lensed_ee`, `camb.lensed_te` | Dimensionless lensed *D*<sub>ℓ</sub> = ℓ(ℓ+1)*C*<sub>ℓ</sub>/(2π), with `CMB_outputscale = 1` |
| `camb.lens_potential_pp` | Dimensionless lensing-potential power [*L*(*L*+1)]²*C*<sub>*L*</sub><sup>φφ</sup>/(2π), the `PP` column of CAMB's lens-potential output |

For the spectra, append a literal integer multipole `ell` from 2 through
9000 after the cosmological coordinates. The final argument in every
binding is a positive absolute discrepancy in the output's units. The
example values illustrate syntax. Justify these allowances for your study.

To bind a range of multipoles, name the multipole after the binding and
pass that name as the multipole argument:

```text
param tt(l in range(576, 6326)) : Dimensionless from camb.lensed_tt(
  0.674, 0.0224, 0.12, 3.044, 1.0146666666666666, 0.000644866570625114, 0.245, 2.1e-9, 0.965, 0.054, l, 1e-18)
```

`tt(l)` then reads the spectrum at multipole `l` from 576 through 6325, and
the discrepancy applies to each multipole. Reading a multipole outside the
range fails the binding's domain guard, so the check is `blocked
domain_violation`. The receipt reports each multipole
as `tt[l]`. Only `camb.lensed_tt`, `camb.lensed_ee`, `camb.lensed_te` and
`camb.lens_potential_pp` take a range. Its bounds must be integer literals with `lo` below `hi`, and
the multipoles must lie from 2 through 9000; anything else is `P0325`.

Pass a range binding to a release's band helper to get band averages.
`act_dr6_band_mean(tt, b)` from `std.cosmology.cmb.act_dr6_spectra` averages
`tt(l)` over the ACT DR6 top-hat window of row `b`, and `act_dr6_camb_power`
converts the CAMB *D*<sub>ℓ</sub> to K²:

```text
predict cmb.act_dr6_tt_bandpower(band) =
  act_dr6_tt_response(act_dr6_camb_power(act_dr6_band_mean(tt, band)), A_act)
```

TT, TE and EE share the 45 window definitions: rows 0 to 44 of
`act_dr6_cmbonly_bandpowers` give the TT windows, and rows 45 to 89 (TE)
and 90 to 134 (EE) repeat them. `act_dr6_band_mean(te, band)` and
`act_dr6_band_mean(ee, band)` therefore average `te(l)` and `ee(l)` over
the same windows.

For the Planck 2018 Plik-lite bands of `std.cosmology.cmb.plik_lite`,
`plik_lite_band_sum(tt, b)` sums `tt(l)` over band `b` with the released
per-multipole weights, giving the band's *C*<sub>ℓ</sub>, and
`plik_lite_camb_power` converts it to μK². TE and EE band `b` share TT
band `b`'s multipoles:

```text
param tt(l in range(30, 2509)) : Dimensionless from camb.lensed_tt(
  0.674, 0.0224, 0.12, 3.044, 1.0146666666666666, 0.000644866570625114, 0.245, 2.1e-9, 0.965, 0.054, l, 1e-18)
predict cmb.plik_lite_tt_bandpower(band) =
  plik_lite_response(plik_lite_camb_power(plik_lite_band_sum(tt, band)), A_planck)
```

For the joint ACT, Planck and SPT lensing bandpowers of
`std.cosmology.cmb.aps_lensing`, `aps_lensing_band_sum(pp, b)` sums `pp(L)`
over the released window of band `b`. It reads `pp` only where the window
is nonzero, which across the 38 bands is *L* = 8 through 3073, so bind at
least that range. `cmb_convergence_cl_from_pp` multiplies by π/2 to give
the convergence power *C*<sub>*L*</sub><sup>κκ</sup>:

```text
param pp(L in range(8, 3074)) : Dimensionless from camb.lens_potential_pp(
  0.674, 0.0224, 0.12, 3.044, 1.0146666666666666, 0.000644866570625114, 0.245, 2.1e-9, 0.965, 0.054, L, 1e-15)
predict cmb.aps_convergence_bandpower(band) =
  cmb_convergence_cl_from_pp(aps_lensing_band_sum(pp, band))
```

These lensing bandpowers marginalize the primary CMB spectra in their
covariance. They do not supply the response to TT, TE or EE that a joint
fit with primary CMB bandpowers needs.

CAMB sets *z*<sub>*</sub> where the optical depth **excluding reionization**
reaches one and prints 100 times the corresponding angle. Plumb divides it
by 100. Plumb runs public CLASS with `reio_parametrization = reio_none`
so `class.theta_star` uses the same unit-optical-depth convention for
*z*<sub>*</sub>. CLASS-EDE exposes the angle at peak visibility as
`class_ede.theta_s`. [CAMB recombination source](https://github.com/cmbant/CAMB/blob/53c1f1c0208f75223cf3da2b163187deb7310f42/fortran/results.f90#L2135),
[CLASS thermodynamics source](https://github.com/lesgourg/class_public/blob/3ad9caf3f9425cc7d6e17298e82c5b7b61f7bee3/source/thermodynamics.c#L3955)

The native configuration uses a flat ΛCDM background, Recfast, a 2.7255 K
photon temperature and one massive neutrino. With `share_delta_neff = F`,
CAMB uses the supplied `nu_mass_degeneracies` and `omnuh2` and assigns the
remaining *N*<sub>eff</sub> − *g*<sub>ν</sub> to massless species.
The configuration sets `accurate_reionization = T`. Thermodynamics alone
runs with `do_lensing = F` and `do_nonlinear = 0`. A spectrum runs at the
lensing accuracy of the ACT DR6 likelihood's CAMB theory, carried up to the
adapter's multipole limit of 9000: `do_lensing = T`, HMcode 2020 nonlinear
lensing (`do_nonlinear = 2`, `halofit_version = 9`), `l_max_scalar = 11050`,
`k_eta_max_scalar = 144000`, `l_accuracy_boost = 1.2` and
`do_late_rad_truncation = F`. Unlike the likelihood's theory, it uses
Recfast rather than CosmoRec, keeps CAMB's default
`min_l_logl_sampling = 5000` rather than 6000, and omits the matter-power
settings `kmax = 10` and `k_per_logint = 130`. A spectrum point takes minutes rather than seconds.
The lensing potential uses the same configuration. Plumb reads `PP` from
the [lens-potential file](https://github.com/cmbant/CAMB/blob/53c1f1c0208f75223cf3da2b163187deb7310f42/fortran/results.f90#L2956-L3000).
Its accompanying temperature and polarization spectra are unlensed.
Plumb checks their numeric format but only requires nonnegative power
for `PP` in that file. Lensed TT, EE and TE come from a separate file.
[CAMB Python configuration](https://github.com/cmbant/CAMB/blob/53c1f1c0208f75223cf3da2b163187deb7310f42/camb/model.py#L956),
[ACT DR6 likelihood CAMB settings](https://github.com/ACTCollaboration/DR6-ACT-lite/blob/880eacb40d66722eb1c32d7b5621e91662b4d808/yamls/theories/camb.yaml)

Use an installed native CAMB executable that accepts the requested settings
and reports compatible point outputs. Place
`HighLExtrapTemplate_lenspotentialCls.dat` beside it.
[CAMB reference](https://github.com/cmbant/CAMB/tree/53c1f1c0208f75223cf3da2b163187deb7310f42)

```sh
plumb audit point.plumb --scope frozen --camb "$CAMB_BINARY" --out point-attempt
```

`--camb` uses the executable and template on disk and records their digests.
Supply `--camb-sha256` to verify the executable and the reference template.
Use `--camb-template-sha256` to verify a reviewed replacement template.
`--locked` requires the executable pin and verifies workspace inputs.
The local `frozen` scope and its dependencies must already be in `plumb.lock`.

The receipt records the reported solver version, settings, binary and
template digests, and typed quantities with their print-rounding and
declared discrepancy allowances. Each finding is conditional on those
allowances at this point. In `report.md`, each spectrum range shows its
inclusive endpoints, multipole count and largest print rounding. Read
`receipt.json` for the individual values and error allowances.

The discrepancy is your claim about the solver. Plumb checks only that it
is positive, then widens each printed value *v* with print radius *p* to
[*v* − *p* − *e*, *v* + *p* + *e*]. To qualify a discrepancy *e* for a study, run the same
physical model and fixed parameters through a separately bounded reference
and show that this interval contains the reference at every spectrum and
multipole the check reads. The differences between this configuration and
a likelihood's own theory settings, listed above, can move the spectra
beyond a small allowance. Spreads between runs at different accuracy
settings, or against a finer run, do not bound the error. To bound the
error of a whole band instead, declare a band-level interval that
encloses the signed window sum and calibration. Never add a solver
discrepancy to a Gaussian covariance.

## Worked examples

### Linear fit with `emit` and downstream `pin`

The [SH0ES module](https://github.com/plumblang/plumb/blob/8003bd9a32e2114805130ee9f0bd8467b3aba04f/std/astronomy/supernovae/shoes_2022.plumb) emits two correlated quantities from the same fit. The second fit tries to use the first result as a calibration on the original data. Plumb retains the shared origin and blocks the reuse.

```plumb
fit shoes_2022_r22_summary: shoes_2022_mb_flow ~ linear(r22_summary_design) as q
  assuming calibration.shoes_2022_baseline,
      calibration.sn_standardization,
      regime.r22_kinematic_q0j0
  emit (
      absolute_magnitude: sn.m_b_pantheon_plus = q["absolute_magnitude"],
      flow_intercept: sn.flow_magnitude = q["flow_intercept"]
  )
  expect compared
  by validated_gls

fit shoes_2022_r22_refuse_reuse: shoes_2022_mb_flow ~ linear(r22_summary_design)
  assuming calibration.shoes_2022_baseline,
      calibration.sn_standardization,
      regime.r22_kinematic_q0j0
  pin absolute_magnitude from shoes_2022_r22_summary.absolute_magnitude
  expect blocked unknown_dataset_dependence
  by validated_gls
```

### CAMB point audit in `.plumb`

In a new directory, save the following as `referee.plumb`. The two **synthetic** measurements let you check the solver wiring and units. They do not represent survey results.

```plumb
role demo.ruler: Mpc
role demo.angle: rad
measurement ruler: demo.ruler = 147 +- 2 Mpc {}
measurement angle: demo.angle = 0.0104 +- 0.0002 rad {}

scope frozen {
  backend camb
  check bao: ruler accept chi2 <= 4
  check acoustic: angle accept chi2 <= 4
}
```

Beside it, save `point.plumb`. Both predictions use the same physical inputs. The last argument of each solver call bounds its numerical error in the output unit.

```plumb
theory camb_lcdm_point {
  param h in [0.674, 0.674]
  param rd: Mpc from camb.drag_horizon(
    h, 0.0224, 0.12, 3.044,
    1.0146666666666666, 0.000644866570625114,
    0.245, 2.1e-9, 0.965, 0.054, 0.01 Mpc
  )
  param theta: rad from camb.theta_s(
    h, 0.0224, 0.12, 3.044,
    1.0146666666666666, 0.000644866570625114,
    0.245, 2.1e-9, 0.965, 0.054, 1e-7 rad
  )

  predict demo.ruler = rd
  predict demo.angle = theta
}
```

### Run the point from Python

This is a fixed-point diagnostic. Read the individual findings in its receipt. A full parameter search would require evidence across the tested domain.

Set `CAMB_BINARY` to the absolute path of a reviewed CAMB executable and `CAMB_SHA256` to its expected checksum. Keep the standard `HighLExtrapTemplate_lenspotentialCls.dat` beside it. In this directory run the following Python code once to lock the inputs, evaluate the point and read the saved receipt.

```python
import json
import os
import subprocess
from pathlib import Path

subprocess.run(["plumb", "lock", "."], check=True)
out_dir = Path("runs/camb-point")
subprocess.run([
    "plumb", "audit", "point.plumb", "--locked",
    "--theory", "camb_lcdm_point", "--scope", "frozen",
    "--camb", os.environ["CAMB_BINARY"],
    "--camb-sha256", os.environ["CAMB_SHA256"],
    "--out", str(out_dir),
], check=True)
receipt = json.loads((out_dir / "receipt.json").read_text())
for name, finding in receipt["body"]["findings"].items():
    state = finding["disposition"]
    print(name, state.get("outcome", {}).get("outcome", state["disposition"]))
```

### Verifying a Python solver or MCMC likelihood with `plumb parity`

Before running a sampler, compare the score at two fixed points with an independent calculation. This example uses a synthetic speed measurement. In a separate empty directory, save `referee.plumb` and `candidate.plumb` respectively.

```plumb
role demo.speed: km/s
measurement reading: demo.speed = 300 +- 10 km/s {}
scope speeds {
  check speed: reading accept chi2 <= 4
}
```

```plumb
theory constant_speed {
  param v in [280, 360] km/s
  predict demo.speed = v
}
```

Use Python 3.10 or later. For the points 305 and 350 km/s, the expected scores are 1/4 and 25. The Gaussian log likelihoods without their normalization term are −1/8 and −25/2.

```python
import json
import subprocess
from fractions import Fraction
from pathlib import Path

subprocess.run(["plumb", "lock", "."], check=True)
speeds = [305, 350]
points = [{"v": f"{v} km/s"} for v in speeds]
Path("points.json").write_text(json.dumps(points))
output = subprocess.check_output([
    "plumb", "parity", "candidate.plumb",
    "--theory", "constant_speed", "--scope", "speeds",
    "--points", "points.json", "--json",
])
results = json.loads(output)["points"]
for v, point in zip(speeds, results, strict=True):
    expected = -Fraction(v - 300, 10) ** 2 / 2
    score = point["blocks"]["speeds::speed"]["log_likelihood"]
    assert Fraction(score) == expected
    print(v, score)
```

For CLASS or CAMB parameter scans in Python (`classy` or `camb`), compute the background quantities for the same parameter tuples, compare against `plumb parity` (or `plumb audit --class` / `--camb`), and pass your best-fit point back into `plumb audit --witness best_fit.json` for a final certified receipt.
