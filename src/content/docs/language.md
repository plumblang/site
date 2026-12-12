---
title: "Syntax, Units & Expressions"
shortTitle: "Syntax & Units"
chapter: 4
order: 4
section: "Language & Data"
description: "Lexical rules, module imports, the closed table of physical units, built-in functions, derivatives, and roots."
version: "latest"
---
## Lexical Rules & Comments

- Line comments start with `--` and run to the end of the line.
- Identifiers use ASCII letters, digits, `_` and the Greek letters below. A digit cannot start a name. Separate tokens with spaces, tabs or line breaks.
- Qualified names join identifiers with `.` (e.g., `ontology.cold_dark_matter`, `std.core.c`).
- Numbers support integers (`42`), decimals (`73.04`), and scientific notation (`6.67430e-11`). Use `inf` for infinity.
- Always write explicit `*` between a number and an identifier or function call (`2 * pi`, never `2 pi` — juxtaposition is rejected as `P0107`).
- Attach unit exponents directly to the unit (`2 kpc^2`), or parenthesize the whole quantity (`(2 kpc)^2`). Writing `2 kpc ^ 2` with spaces is rejected (`P0109`).

### Mathematical identifiers

You can write `def ρ(Ω_m, α, θ) = Ω_m + α * θ`. With `plumb lsp`, type `\Omega`, accept the completion for `Ω`, then type `_m`. Shortcuts such as `\alpha`, `\rho` and `\theta` work only in the editor.

Each part between underscores can be a single Greek letter followed by optional digits, as in `σ8`, `Ω_Λ` or `H_α`. Write `Ω_m` for a subscript and `Ω * m` for a product. Plumb rejects `Ωm`. The allowed letters are `α β γ δ ε ζ η θ ι κ λ μ ν ξ π ρ σ τ υ φ χ ψ ω` and `Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω`.

Names are case-sensitive. Formatting preserves their exact spelling without Unicode normalization. `α` and `alpha` differ, and `π` is separate from the built-in `pi`. Plumb rejects combining marks, invisible characters and lookalikes such as the ohm sign `Ω` (U+2126) and micro sign `µ` (U+00B5). Use Greek `Ω` (U+03A9) and `μ` (U+03BC) as variables, as in `2 * Ω`. Write `1 Ohm` and `1 um` for units. Module and external theorem paths stay ASCII.

## Imports

Place `import` statements at the top of a file, before any declarations.

```plumb
-- Import everything exported by a module
import std.core
import std.cosmology.cmb.planck_2018
import std.cosmology.lss.desi_dr2_bao

-- Selective import (only specific names, with optional `as` alias)
import std.astronomy.ladder.parallax (lmc_deb, lmc_deb_sys as lmc_anchor_scale)
import std.gauge (sm_family_charges, math.sm_three_weyl_families)
```

Workspace modules resolve relative to the workspace root (e.g., `import helpers.models` loads `helpers/models.plumb`). Standard library modules always begin with `std.` and cannot be shadowed by workspace files.

- Imports are **transitive** and **diamond-safe** (if module `C` imports `B` which imports `A`, `C` sees `A`'s exports, and importing both `A` and `B` deduplicates cleanly without `P0121`).
- Selective imports accept simple and dotted names. Each selection also loads the declarations it depends on. References to parameters and binders resolve in their local scope. An alias after `as` is a single identifier.
- Unselected exports remain available as `module.name`, and conflicting wildcard imports report `P0121` until you use a qualified name or a selective import.
- Importing a module makes its declarations available. Reference upstream checks through `derived from` or `scope ... after` to make their results prerequisites.

## Standard library units

The table below lists the symbols shipped with Plumb. Run `plumb list units` or `plumb doc units` to see their scales and sources. Write unlisted prefixes explicitly, such as `1e-12 s` for a picosecond. Only `std.core` can declare units. A `unit` or `units` declaration in your project gives `P0125`. For a reference scale specific to your model, declare a `convention`.

Read the declarations with `plumb doc std.core`. The coherent base units are `m`, `s`, `kg`, `A`, `K`, `mol`, `arcsec` and `mag`. A derived unit gives its name, its dimension in those base units, an exact scale and an authority. For example, the parsec has dimension `m` even though its definition uses astronomical units.

```plumb
unit pc "parsec": m = 648000 / pi * 1 AU "IAU 2015 Resolution B2 exact definition."
```

A `units { ... }` block groups declarations. Scales may refer to other units and exact `std.core` conventions in any order. Each scale must reduce to a positive rational times an integer power of `pi` and have the declared dimension. Circular definitions are refused. An explicitly selected library (`--std`) can add derived symbols in its locked `std.core`. It must retain the shipped symbols and their dimensions. If a workspace uses these additional units, pass the same `--std <dir>` to `plumb fmt`, `plumb lock` and `plumb check` so they all read the same unit declarations.

When two units carry the same power of `pi`, such as `km` and `AU`, their conversion factor is rational. For an `exact_rational` check across a factor of `pi`, include that factor in the expression, as in `1 pc * pi == 648000 AU`.

| Dimension | Allowed unit symbols |
| --- | --- |
| Dimensionless | `1` (use `Dimensionless` in type annotations) |
| Length | `m`, `cm`, `mm`, `km`, `um`, `nm`, `fm`, `AU`, `pc`, `kpc`, `Mpc` |
| Time | `s`, `ms`, `us`, `ns`, `d` (day), `yr` (Julian year), `Gyr` |
| Frequency | `Hz`, `kHz`, `MHz`, `GHz` |
| Mass | `kg`, `g`, `Msun` |
| Energy | `J`, `erg`, `eV`, `meV`, `keV`, `MeV`, `GeV`, `TeV` |
| Force / Power / Pressure | `N`, `W`, `Pa` |
| Area / Cross-section | `barn`, `mbarn`, `ubarn`, `nbarn`, `pbarn`, `fbarn` |
| Spectral flux density | `Jy`, `mJy`, `kJy` |
| Electromagnetism | `A`, `C`, `V`, `Ohm`, `T`, `gauss` |
| Amount | `mol` |
| Magnitude | `mag` |
| Temperature | `K`, `mK`, `uK` |
| Angle | `arcsec`, `mas`, `uas`, `deg`, `rad` |

Join compound unit symbols without spaces, as in `km/s/Mpc`, `kg*m^2/s`, or `m/s^2`. Write reciprocal units as `1/yr` or `yr^-1`, for example `2 1/yr` or `2 yr^-1`.

## Expressions, Built-In Functions & Control Forms

- **Elementary functions:**
  - `abs(x)`, `sqrt(x)`, `min(a, b)`, `max(a, b)`, `mod(a, b)`
  - `chebyshev(n, x)`: the Chebyshev polynomial of the first kind T_n(x) for an exact integer degree `n` from 0 to 64 (`Dimensionless -> Dimensionless`). A literal degree outside that range is a compile error (`P0303`); a degree read from a table or definition that is not such an integer refuses the check (`domain_violation`). Plumb expands it into exact rational coefficients, so a sum over a coefficient table is an exact polynomial that `deriv` differentiates exactly.
  - `exp(x)`, `ln(x)`, `log10(x)`, `sinh(x)`, `cosh(x)`, `tanh(x)` (`Dimensionless -> Dimensionless`)
  - `sin(a)`, `cos(a)`, `tan(a)` (`Angle -> Dimensionless`; pass a dimensionless phase as `sin(p * 1 rad)`)
  - `atan(x)`, `asin(x)`, `acos(x)` (`Dimensionless -> Angle`; divide by `1 rad` for a dimensionless radian count)
- **Table expressions** use `len(t)` to count rows, `t[i]["col"]` to read a column at a zero-based row index, and `lookup(r in t where predicate, expression)` to select exactly one matching row.
- **Local lexical bindings:** `let y = e in b` (nonrecursive; `e` resolves in the outer scope, `b` in the extended scope, shared within the same evaluation environment).
- **Piecewise expressions:** `if p then a else b` (mandatory `else`; `p` must be a comparison/boolean predicate; both arms must have compatible scalar dimensions; derivative/quadrature kernels enforce local smoothness across branch boundaries).
- **Symbolic derivatives:** `deriv(x, e)` differentiates with respect to an independent scalar coordinate `x` (formal parameter, quantified variable, integral variable, or typed theory parameter) before call-site substitution, with dimension `dim(e) / dim(x)`.
- **Folds & integrals:** `sum(r in tbl, ...)` and `prod(r in tbl, ...)` iterate over rows. Use `sum(i in range(lo, hi), ...)` or `prod(i in range(lo, hi), ...)` for integer coordinates. `integral(u in range(lo, hi), ...)` integrates over a continuous interval.
- **Bracketed roots:** `certified_root(x in range(lo, hi), residual)` encloses the unique zero of a scalar residual and returns a quantity in the units of the bracket.

### Drafting an expression with `?`

Write `?` in place of an expression you still need to supply. For example, in
`def travel(t : s, speed : m/s) : m = ? * t`, Plumb reports `P0304` at the
question mark and suggests `speed` because the missing factor needs units of
velocity. Replace `?` with `speed` and run `plumb check draft.plumb` again.

`plumb --json check draft.plumb` and the `result` of a `plumb serve` check
include `diagnostics[].hole`. The language server shows the same information
on hover and in `data.hole`. Look for `expected_type`, `expected_unit`, the
enclosing `signature`, the target physical `role`, visible `locals` and
type-matching `candidates`. A target role describes the whole prediction.
An inner factor may need different units. Unknown fields are `null`, as
when neither factor of `? * ?` has a known dimension.

Check the physical meaning yourself before using a candidate. Every hole
blocks checking and scoring, even in an unused definition or imported module.
