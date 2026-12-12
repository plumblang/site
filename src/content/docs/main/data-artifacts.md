---
title: "Data Artifacts & Tables"
shortTitle: "Data Artifacts"
chapter: 6
order: 6
section: "Language & Data"
description: "Loading CSV, JSON, and FITS data files, covariance matrices, finite table folds, and inline tables."
version: "main"
---
## `artifact` — External Raw Data Files

Give each external file a path relative to the project folder. Use `Axes` to
name the rows, `CSV` or `Table` for values, and `CSV` or `Matrix` for
covariance. Start with the [three-file CSV example](/docs/main#check-your-first-dataset-in-60-seconds).

```plumb
artifact my_axes  : Axes   from "data/my.axes.json"   rows 3
artifact my_table : Table  from "data/my.table.json"  axes my_axes rows 3
artifact my_cov   : Matrix from "data/my.cov.json"    axes my_axes
-- Optional: declare nuisances already baked into a covariance matrix:
artifact full_cov : Matrix from "data/full.cov.json"  axes my_axes includes zp_cal
```

### Record an external reduction

When an external script produced a file, record its SHA-256 and the SHA-256
of each raw input on the output artifact. Replace these example digests with
the hashes of your exact files.

```plumb
artifact bins: Axes
  from "bins.json"
  rows 1

artifact counts: CSV[Dimensionless]
  from "counts.csv"
  axes bins
  layout table
  producer from "reduce.py" sha256
      "ef4b31108b7aaebad544f89d0ff673fdd9538026850987678e57fdfe8e6fd66b"
  input "samples.txt" sha256 "6f50d1619aec8d87cfda85a39fc9a71a7c270dd263d26a610b5c86c04fb70592"
```

Use one `producer` and at least one `input`. Give each a distinct relative
path and a distinct digest of 64 lowercase hexadecimal digits. Add `from`
to either kind of pin when you supply that file in the project. Plumb checks
those bytes and includes them in `plumb lock`. Here `reduce.py` is required.
The `samples.txt` pin records an archived input. Plumb neither opens nor
downloads files named without `from`.

Plumb never executes the producer. Matching hashes establish byte identity
only. They cannot establish that the script generated the output or that its
method is valid. Declare the assumptions and checks on the reduction in
Plumb. See [the receipt](/docs/main/verdicts-and-receipts#save-and-inspect-a-receipt)
for how to trace the output back to these pins.

### Strict JSON Schemas for Data Artifacts

JSON artifacts reject duplicate keys and unknown fields. An optional
`"$schema"` string enables editor completion and validation. Use the schema
for [Axes](https://raw.githubusercontent.com/plumblang/plumb/main/schemas/v1/axis_manifest.schema.json),
[Table](https://raw.githubusercontent.com/plumblang/plumb/main/schemas/v1/table.schema.json),
or [Matrix](https://raw.githubusercontent.com/plumblang/plumb/main/schemas/v1/matrix.schema.json).

Write numbers in tables and matrices as finite JSON numbers or exact strings
such as `"67.4"` and `"1/3"`. Plumb parses both forms exactly. A `Table` or
`Matrix` can supply `axis_manifest_sha256` to verify the exact bytes of its
`Axes` file. Omit it to bind the data to the declared `Axes` automatically.
Plumb still checks row labels and order. In a matrix, list any nuisances
already included in the covariance under `includes`. Leave the field out
when there are none.

**1. `Axes` (`plumb.axis_manifest/v1`):**
```json
{
  "schema_version": "plumb.axis_manifest/v1",
  "id": "demo_3",
  "items": [
    {"id": "r1", "role": "demo.flux", "unit": "mag", "coordinate": "z=0.1"},
    {"id": "r2", "role": "demo.flux", "unit": "mag", "coordinate": "z=0.2"},
    {"id": "r3", "role": "demo.flux", "unit": "mag", "coordinate": "z=0.3"}
  ]
}
```
Two fields connect a row to the model side:
- `"role"` names a **visible `role`** (see below). Role names are case-sensitive. Plumb checks the full declared name first, such as `"demo.flux"`. If a bare name such as `"flux"` has no full match, it may match the last segment of exactly one visible role. Use the qualified name when several roles share that segment. Lookup-only manifests used solely by tables or CSV files may omit `"role"`; omitting it on an observable or fit axis, or naming an unknown or ambiguous role, gives `P0302`. A role whose dimension differs from the observable's unit gives `P0301`.
- `"coordinate"` supplies the row's coordinates. Use `"z=0.1"` for one coordinate or `"x=1 m, y=2 s"` for two. Each value can carry its own unit, independently of the row's observable unit. An untyped table cell whose column matches a coordinate key inherits that coordinate's unit. A matching arm can use both values, as in `demo.speed(x, y) = x / y`.

When a role declares coordinates, **every** row of that role must supply exactly those keys, once each, in any order. Units must match each coordinate's dimension. This also applies to masked rows and predictions that ignore the coordinate.

Use `coordinates` on an `Axes` artifact to document the source labels. For example, a catalogue may print `R/R0.3=0.5` for a dimensionless ring radius.

```plumb
role ring.scaled_radius
role ring.speed(ratio: ring.scaled_radius): km/s

artifact rings: Axes from "rings.json"
  coordinates (ratio: ring.scaled_radius from "R/R0.3")
```

This maps the printed key to `ratio` and leaves the row ID, table column names and data bytes intact. List all coordinates on the axis, omitting `from` where the names already coincide. Each source key must occur once. If the measured role has a coordinate signature, the axis must agree with it by both name and physical role. Tables and matrices aligned with the same vector must agree on the coordinate declarations, even when they use identical manifest bytes.

A label mapping asserts that the source already measures that quantity. Use a rule for a change of physical coordinate.

**2. `Table` (`plumb.table/v1`):**
```json
{
  "schema_version": "plumb.table/v1",
  "id": "demo_values",
  "columns": ["z", "m_B"],
  "rows": [
    {"label": "r1", "values": {"z": 0.1, "m_B": "18.50"}},
    {"label": "r2", "values": {"z": 0.2, "m_B": 20.10}},
    {"label": "r3", "values": {"z": 0.3, "m_B": 21.05}}
  ]
}
```

**3. `Matrix` (`plumb.matrix/v1`):**
```json
{
  "schema_version": "plumb.matrix/v1",
  "id": "demo_cov",
  "labels": ["r1", "r2", "r3"],
  "entries": [
    [0.01, 0.002, 0.002],
    [0.002, 0.01, 0.002],
    [0.002, 0.002, 0.01]
  ]
}
```

## Vector and matrix expressions

A literal such as `[2 m, 3 m]` is a vector. A literal such as `[[2, 1], [0, 3]]` is a matrix with one vector per row. Vectors are nonempty. All elements carry the same physical dimension, and all matrix rows have equal length. Use `v[i]` for a vector element and `M[i][j]` for a matrix entry. Indices start at zero and must be dimensionless integers. A non-point index enclosure gives `blocked domain_violation` if it contains no valid integer index and `unresolved` if it contains at least one. An invalid exact index gives `blocked domain_violation`. Vector and matrix expressions are evaluated strictly, so every element must be in domain, and provenance and assumptions propagate from the whole vector or matrix.

If an `if` condition is undecided and only one branch has an invalid index, the result is `unresolved`.

A pinned `Matrix` artifact can be indexed in stored row and column order. Its labels and square dimensions must match the declared axis manifest. Use `Matrix[unit]` to specify the common element unit in an expression. A bare `Matrix` has dimensionless entries when used this way.

A two-dimensional `FITS` image or a `CSV layout matrix` artifact can also be used in matrix expressions. Declare the row axis first and the column axis second for a rectangular matrix. In a FITS image, `NAXIS1` is the number of columns. Plumb uses the exact values of the decoded binary64 entries. Give the artifact one element unit or omit it for dimensionless entries.

Use `len(v)` for the vector length, `len(M)` for the number of matrix rows, `dot(u, v)` for the dot product of equal-length vectors, and `matvec(M, v)` when the vector length matches the number of columns. Use `transpose(M)` to exchange rows and columns. Products multiply the element units. Add and subtract arrays of the same shape and dimension element by element. Multiply an array by a scalar on either side, or divide an array by a scalar.

<!-- plumb:check -->
```plumb
def position = [2 m, 3 m]
def transfer = [[2, 1], [0, 3]]

claim first_component : matvec(transfer, position)[0] == 7 m
  expect conditional_result
  by exact_rational
```

## Interpolating tables

Use `interp_linear(table, "x_column", "y_column", x)` for the piecewise-linear interpolant. Use explicit column units in a pinned `Table` declaration, in header order. Inline tables have dimensionless columns. The input must carry the coordinate column's dimension. The answer carries the value column's dimension. Both functions require at least two rows with strictly increasing coordinates in table order. The grid includes both endpoints. A coordinate enclosure entirely outside the grid gives `blocked domain_violation`. If it crosses a grid boundary, Plumb needs a tighter enclosure to decide whether interpolation is defined. The result can remain `unresolved`.

For an input interval, linear interpolation encloses the values at both ends and at every knot inside the interval. An optional fifth argument to `interp_linear` gives a nonnegative error bound in the value column's units. Plumb widens the enclosure by that amount on both sides. Use `interval_enclosure` when the answer has width, or `exact_rational` when you can certify a single rational value.

Use `interp_monotone(table, "x_column", "y_column", x)` when monotonicity is the premise you can justify. The values in the table must be nondecreasing or nonincreasing. At a knot the answer is the tabulated value. Between knots it encloses all monotone continuations through the two neighboring values. For example, a typed limit in `Table[GeV, cm^2]` can enclose a cross-section limit between tabulated masses when the published limit is justified to be monotone there. If the enclosure straddles a comparison threshold, the check is unresolved.

Plumb treats repeated uses of such an enclosure as independent, so they do not cancel. This also applies to enclosures from a nonzero linear interpolation error bound. When both sides of a comparison use the same coordinate column, that column counts as shared data.

<!-- plumb:check -->
```plumb
table calibration(input, response)
  | low => 0, 1
  | mid => 2, 3
  | high => 4, 6

claim linear_midpoint : interp_linear(calibration, "input", "response", 1) == 2
  expect conditional_result
  by exact_rational

claim monotone_enclosure : 1 <= interp_monotone(calibration, "input", "response", 1) <= 3
  expect conditional_result
  by interval_enclosure
```

## Finite Artifact Sums and Products

Use `sum` or `prod` to fold over an inline table or typed table artifact in a
claim, definition, or prediction. Declare one unit per column in the artifact
type, in the JSON `columns` order. For the `z` and `m_B` columns above, write
`Table[Dimensionless, mag]`.

```plumb
artifact my_axes: Axes from "data/my.axes.json" rows 3
artifact my_table: Table[Dimensionless, mag]
  from "data/my.table.json"
  axes my_axes
  rows 3

claim magnitude_checksum: sum(r in my_table, r["m_B"]) == 59.65 mag
  by exact_rational

claim normalized_product: prod(r in my_table, r["m_B"] / r["m_B"]) == 1
  by exact_rational
```

The column units are declarations supplied by the author from the data release. The numeric JSON contains no column units to check them against. Each cell is scaled by its declared column unit.

When the source prints a column in scaled units, such as a peak flux in units of $10^{-8}$ erg cm$^{-2}$ s$^{-1}$ or $10^9 A_s$, keep the printed numbers in the data file and write the scale in front of the column's unit: `Table[Dimensionless, keV, 1e-8 erg/cm^2/s]`, `CSV[1e-9 Dimensionless]` or `Matrix[1e-16 erg^2/cm^4/s^2]`. Write a positive decimal scale, a space and the unit or `Dimensionless`, without `*`; reciprocal units stay unambiguous, as in `1e-3 1/s`. Every read of the column gives the exact physical quantity, so a printed `49.9` in a `1e-8 erg/cm^2/s` column reads as `4.99e-7 erg/cm^2/s`. The scale is part of the declared type: changing it changes the program digest, and diagnostics and `plumb doc` show it. Scaled units are allowed only among the element types of a `Table`, `CSV`, `FITS` or `Matrix` artifact. Everywhere else, use the plain unit (`P0112`). A vector observable on the same manifest can read a column in its `value` expression, for example `value my_table["m_B"]`. The column is converted from its declared unit to the observable unit. A vector's `select mask covariate` may read typed columns on the same manifest. Coordinate thresholds and comparison bindings must carry the column's physical dimension. Reading an observed response to select rows gives `blocked unconsumed_bias`, including when another declaration names the same column or the compared profile supplies the response. The row binder exposes the column names with those fixed units, so adding a redshift to a magnitude is a dimension error. Products require a dimensionless body, such as the ratio above. Sums and products traverse the exact manifest row order, and nested folds are supported within the evaluation budget. Table row labels, the axis digest and every declared column are checked before evaluation, including columns the expression does not use. The axis manifest must use one uniform row unit spelling.

Use `exact_rational` for exact checks and `interval_enclosure` for certified bounds on sums such as `sum(r in spectrum, ln(r["ratio"]) + sqrt(r["ratio"]) / pi)`. A bare `Table` needs column types before it can be folded. The table must contain at least one row and column. Each fold table may contain at most 65,536 cells, each numeric cell may contain at most 1,024 bytes, and the parsed numerators and denominators together may contain at most 16,777,216 bits. A claim has a shared evaluation budget of 750,000 expression steps, including nested folds, and expands at most 4,096 definition calls. A claim that exceeds either limit is `unresolved work_limit`.

A passing checksum certifies arithmetic on the supplied central values. With `interval_enclosure`, the reported endpoints bound numerical error. Statistical uncertainty propagation requires an explicit error model and the applicable covariance, including its off-diagonal entries. Fold inputs retain their shared data lineage when claims are used downstream. Use `plumb check --locked` to verify that source and data still match their recorded pins.

## Inline `table` — Small Tables Directly in `.plumb`

For small symbolic or exact rational tables (e.g., particle quantum numbers), you can declare an inline `table`:

```plumb
table sm_generation(mult, Y)
  | Q_L => 6, 1 / 6
  | u_c => 3, -2 / 3
  | d_c => 3, 1 / 3
  | L_L => 2, -1 / 2
  | e_c => 1, 1
```

## Look up a row or use its position

Use `lookup(r in readings where r["run"] == run and r["channel"] == channel, r["voltage"])` to select a single row by its measured coordinates or keys. The expression after the comma can use the selected row, the surrounding variables, and another lookup. For example, a sum over events can look up each event's calibration by run. Each column keeps its declared units.

Plumb checks the predicate on every row. Zero possible matches give `blocked domain_violation`. Two or more definite matches give the same result, even if another row is undecided. If an undecided predicate prevents Plumb from determining whether exactly one row matches, the result is `unresolved`.

Use `len(readings)` for the exact row count and `readings[i]["voltage"]` for an ordered read. The first row is at index zero. A negative, fractional, or out-of-range index gives `blocked domain_violation`. The index must be dimensionless, and an interval that does not determine one exact index gives `unresolved`.

These expressions work with inline tables and typed table artifacts. For CSV data, declare `CSV[...]` with `layout table` and one unit per header column, in header order. Inline tables use declaration order, and artifacts use their manifest order.

<!-- plumb:check -->
```plumb
table samples(time_s, voltage_v)
  | start => 0, 2
  | middle => 1, 4
  | end => 3, 8

def voltage_at_end: V =
  lookup(r in samples where r["time_s"] == 3, r["voltage_v"] * 1 V)

def area: V*s =
  sum(i in range(0, len(samples) - 1),
    (samples[i + 1]["time_s"] - samples[i]["time_s"]) * 1 s
    * (samples[i]["voltage_v"] + samples[i + 1]["voltage_v"]) * 1 V / 2)

claim endpoint: voltage_at_end == 8 V
  expect conditional_result
  by exact_rational

claim trapezoids: area == 15 V*s
  expect conditional_result
  by exact_rational
```

Integer folds visit `lo` through `hi - 1` in ascending order. Both bounds must be exact, finite, dimensionless integers. Reversed bounds give `blocked domain_violation`. Equal bounds give an empty sum of zero or an empty product of one. The range is limited to 65,536 terms, and product bodies must be dimensionless. The example computes the trapezoid sum on the stated samples. A bound on the physical integral requires separate information about the signal between samples.
