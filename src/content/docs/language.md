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
- Identifiers use ASCII letters, digits, and `_` (cannot start with a digit).
- Qualified names join identifiers with `.` (e.g., `ontology.cold_dark_matter`, `std.core.c`).
- Numbers support integers (`42`), decimals (`73.04`), and scientific notation (`6.67430e-11`). Use `inf` for infinity.
- Always write explicit `*` between a number and an identifier or function call (`2 * pi`, never `2 pi` — juxtaposition is rejected as `P0107`).
- Attach unit exponents directly to the unit (`2 kpc^2`), or parenthesize the whole quantity (`(2 kpc)^2`). Writing `2 kpc ^ 2` with spaces is rejected (`P0109`).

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

## Built-In Units (Closed Table)

Plumb accepts the unit symbols in this table. For a prefix absent from the table, write the scale explicitly, such as `1e-12 s` for a picosecond.

`std.core` declares every symbol's exact scale and the authority it follows, for example `unit pc = 648000 / pi * 1 AU "IAU 2015 Resolution B2 exact definition."`; a `units { ... }` block declares several, one per line. Run `plumb doc units` or `plumb list units` to print each scale and its source, or `plumb doc std.core` to read the declarations. Every scale is an exact rational times a power of pi. Units with the same power of pi, such as `km` and `AU`, convert by an exact rational; a conversion across a factor of pi, such as `m` to `pc` or `deg` to `rad`, needs that factor in the expression for an `exact_rational` check, as in `1 pc * pi == 648000 AU`. Units cannot be declared outside `std.core`: `unit` or `units` there gives `P0125`.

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
