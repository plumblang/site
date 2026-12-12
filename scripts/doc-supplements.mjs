// Curated worked examples appended to reference pages during `npm run sync`.
// Examples with different source and release syntax are parameterized by edition.

function excerpt(source, first, after, { inclusive = false } = {}) {
  const start = source.indexOf(first);
  const stop = after ? source.indexOf(after, start + 1) : source.length;
  if (start < 0 || stop < start) throw new Error(`Missing source example ${first}`);
  return source.slice(start, inclusive ? stop + after.length : stop).trim();
}

export const leanExamples = (read) => {
  const etherington = read('examples/cosmology/etherington_duality_lean.plumb');
  const claim = excerpt(etherington, 'claim etherington_reciprocity', '\n\n');
  const theory = excerpt(etherington, 'assumption math.cand.etherington_reciprocity:', '\n}', { inclusive: true });
  return `
## Worked examples

### Closed rational sidecar (\`Rat\`)

Save the claim in \`balance.plumb\`:

\`\`\`plumb
claim balance: 1 / 2 + 1 / 2 == 1
  expect conditional_result
  by lean "balance.lean"
\`\`\`

Inspect the exact target with \`plumb lean goal balance.plumb --claim balance\`, then save the proof term in \`balance.lean\`:

\`\`\`lean
by decide +kernel
\`\`\`

Run \`plumb check balance.plumb\`. Closed rational claims check offline against Lean's \`Std\` without needing Mathlib.

### Universal algebraic theorem (\`OrderedField\`) discharged into an audit

The [distance-duality example](https://github.com/plumblang/plumb/blob/main/examples/cosmology/etherington_duality_lean.plumb) connects a Lean theorem to the assumption used by a zero-tilt prediction. Here are the declarations from that module. The full example also supplies the definitions, imports and Lake project.

\`\`\`plumb
${claim}

${theory}
\`\`\`

Read the \`states\` clause to see the mathematical obligation. The observational test still depends on the physical assumptions in \`assuming\`.

### Real-valued theorem (\`Real\` with Mathlib)

Claims using \`sqrt\`, \`exp\`, \`ln\`, trigonometric functions, \`pi\`, \`pc\`, or Mathlib's \`deriv\` lower to \`Real\`:

\`\`\`plumb
claim exp_deriv:
    forall x in [1, 2],
      exp(ln(x)) == x and deriv(x, exp(x / 2)) == exp(x / 2) / 2
  by lean "proofs/exp_deriv.lean"
\`\`\`

Point \`PLUMB_LEAN_OLEAN_CACHE\` at a prebuilt Mathlib \`.lake/packages\` or build directory so Plumb reuses it read-only offline:

\`\`\`sh
PLUMB_LEAN_OLEAN_CACHE=/path/to/mathlib-project/.lake plumb check model.plumb
\`\`\`

### Explicit counterproof (\`by lean refute\`)

Add \`refute\` after \`by lean\` to prove the negation (\`¬P\`). A verified counterproof reports \`conflict\` (\`exact_witness\`); a failed counterproof is \`blocked\`, never \`conflict\`:

\`\`\`plumb
claim false_square: forall x in [1, 2], x * x == 0
  expect conflict exact_witness
  by lean refute "proofs/false_square_counter.lean"
\`\`\`

\`\`\`lean
by
  intro h
  have h1 := h 1 (by decide) (by decide)
  norm_num at h1
\`\`\`
`.trim();
};

export const fitsAndSolversExamples = (read, main) => {
  const parameter = main ? 'param ' : '';
  const neutrinos = main ? '1.0146666666666666, 0.000644866570625114,\n    ' : '';
  const shoes = read('std/astronomy/supernovae/shoes_2022.plumb');
  const fits = excerpt(shoes, 'fit shoes_2022_r22_summary:', 'fit shoes_2022_r22_refuse_reuse:');
  const refusal = excerpt(shoes, 'fit shoes_2022_r22_refuse_reuse:', '\n  by validated_gls', { inclusive: true });
  return `
## Worked examples

### Linear fit with \`emit\` and downstream \`pin\`

The [SH0ES module](https://github.com/plumblang/plumb/blob/main/std/astronomy/supernovae/shoes_2022.plumb) emits two correlated quantities from the same fit. The second fit tries to use the first result as a calibration on the original data. Plumb retains the shared origin and blocks the reuse.

\`\`\`plumb
${fits}

${refusal}
\`\`\`

### CAMB point audit in \`.plumb\`

In a new directory, save the following as \`referee.plumb\`. The two **synthetic** measurements let you check the solver wiring and units. They do not represent survey results.

\`\`\`plumb
role demo.ruler: Mpc
role demo.angle: rad
measurement ruler: demo.ruler = 147 +- 2 Mpc {}
measurement angle: demo.angle = 0.0104 +- 0.0002 rad {}

scope frozen {
  backend camb
  check bao: ruler accept chi2 <= 4
  check acoustic: angle accept chi2 <= 4
}
\`\`\`

Beside it, save \`point.plumb\`. Both predictions use the same physical inputs. The last argument of each solver call bounds its numerical error in the output unit.

\`\`\`plumb
theory camb_lcdm_point {
  ${parameter}h in [0.674, 0.674]
  ${parameter}rd: Mpc from camb.drag_horizon(
    h, 0.0224, 0.12, 3.044,
    ${neutrinos}0.245, 2.1e-9, 0.965, 0.054, 0.01 Mpc
  )
  ${parameter}theta: rad from camb.theta_s(
    h, 0.0224, 0.12, 3.044,
    ${neutrinos}0.245, 2.1e-9, 0.965, 0.054, 1e-7 rad
  )

  predict demo.ruler = rd
  predict demo.angle = theta
}
\`\`\`

### Run the point from Python

This is a fixed-point diagnostic. Read the individual findings in its receipt. A full parameter search would require evidence across the tested domain.

Set \`CAMB_BINARY\` to the absolute path of a reviewed CAMB executable and \`CAMB_SHA256\` to its expected checksum. Keep the standard \`HighLExtrapTemplate_lenspotentialCls.dat\` beside it. In this directory run the following Python code once to lock the inputs, evaluate the point and read the saved receipt.

\`\`\`python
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
\`\`\`

### Verifying a Python solver or MCMC likelihood with \`plumb parity\`

Before running a sampler, compare the score at two fixed points with an independent calculation. This example uses a synthetic speed measurement. In a separate empty directory, save \`referee.plumb\` and \`candidate.plumb\` respectively.

\`\`\`plumb
role demo.speed: km/s
measurement reading: demo.speed = 300 +- 10 km/s {}
scope speeds {
  check speed: reading accept chi2 <= 4
}
\`\`\`

\`\`\`plumb
theory constant_speed {
  ${parameter}v in [280, 360] km/s
  predict demo.speed = v
}
\`\`\`

Use Python 3.10 or later. For the points 305 and 350 km/s, the expected scores are 1/4 and 25. The Gaussian log likelihoods without their normalization term are −1/8 and −25/2.

\`\`\`python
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
\`\`\`

For CLASS or CAMB parameter scans in Python (\`classy\` or \`camb\`), compute the background quantities for the same parameter tuples, compare against \`plumb parity\` (or \`plumb audit --class\` / \`--camb\`), and pass your best-fit point back into \`plumb audit --witness best_fit.json\` for a final certified receipt.
`.trim();
};

export const checkerExamples = (read) => {
  const sirens = read('examples/astronomy/dark_sirens.plumb');
  const hubble = read('examples/cosmology/hubble_tension.plumb');
  return `
## Worked checker examples

### Published exclusion contour (\`by exclusion_contour\`)

The [dark sirens example](https://github.com/plumblang/plumb/blob/main/examples/astronomy/dark_sirens.plumb) checks two trial values against the published interval. The third comparison removes the distance-equivalence premise used in the reduction.

\`\`\`plumb
${excerpt(sirens, 'compare dark_sirens_allow_trial_hubble:', 'compare bright_siren_result_reuses_gw170817:')}
\`\`\`

### Joint consistency over a parameter box (\`by consistency_graph\`)

In the [Hubble network example](https://github.com/plumblang/plumb/blob/main/examples/cosmology/hubble_tension.plumb), Plumb checks whether one choice of parameters can meet the joint budget for all three inputs.

\`\`\`plumb
${excerpt(hubble, 'compare desi_shoes_rd_honest:')}
\`\`\`
`.trim();
};
