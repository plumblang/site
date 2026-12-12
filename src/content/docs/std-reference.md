---
title: "Standard Library (std/)"
shortTitle: "Overview"
chapter: 14
order: 14
section: "Standard Library"
description: "Published measurements, assumptions, and audit scopes across eight physics domains — ready to import or extend."
version: "latest"
---
## Comparisons using published data

- **SNO salt-phase solar neutrinos.** The module transcribes the shape-constrained charged-current, neutral-current and elastic-scattering fluxes and reconstructs their statistical covariance. A single pair of electron and muon-plus-tau fluxes meets the joint budget `chi2 <= 25`. The electron-only null conflicts over the declared flux range without a solar production normalization prior. Both results use the undistorted boron-8 shape, nominal calibration and statistical covariance only. A systematics-inclusive comparison, spectral distortions and oscillation-parameter fits require further evidence.
- **LEP-I Z line shape.** The module contains the joint LEP-I summary for the Z mass, hadronic peak cross section and hadronic-to-leptonic width ratio. At `chi2 <= 25`, the width relation admits three light neutrinos and excludes four. The comparison lets the shared mass and hadronic-to-leptonic ratio vary over five published standard deviations on either side of their central values, with $\Gamma_\nu/\Gamma_\ell$ from 1.99042 to 1.99208. The exclusion applies to an extra light species with the Standard Model Z coupling under the published extraction. The updated invisible-width inference reuses the same LEP data.
- **Fractional quantum Hall resistance.** Six Ahlers et al. bridge readings test applying the ideal 6:1 fractional-to-integer resistance ratio at finite current. With nominal statistical errors and the declared systematic bounds, 82 nA is compatible, 161.5 nA is systematics-limited, and the four readings from 326 to 1302.5 nA conflict at `chi2 <= 25`. The separate published 95% interval extrapolated to zero longitudinal resistance includes the ideal difference. The finite-current conflicts concern the current-independent prediction and are sensitive to the assumed noise scale.
- **Optical clock ratios.** The BACON closing point meets `chi2 <= 9`. Shifting Al⁺/Sr alone by $4 \times 10^{-18}$ at the same point gives $\chi^2 \approx 18.78$ with the published correlations and $\chi^2 \approx 2.97$ with only the marginal variances. This tests closure at a fixed point of the published Gaussian summary.
- **MICROSCOPE free fall.** Equal Ti/Pt free fall passes for every allowed systematic shift at `chi2 <= 4` and is systematics-limited at `chi2 <= 1`. This uses the published Earth-signal fit and the adopted systematic envelope.

### Run the SNO comparison

Save this as `sno_salt.plumb` and run `plumb check sno_salt.plumb`. The standard library supplies the data, assumptions and detector response rules.

<!-- plumb:check -->
```plumb
import std.astroparticle.solar_neutrinos

theory sno_boron8_fluxes {
  param electron_flux: cm^-2/s
  param mu_tau_flux: cm^-2/s
  assume ontology.sno_weak_response, regime.sno_boron8_undistorted, calibration.sno_salt_signal_extraction
  predict solar_neutrino.boron8_e_flux = electron_flux
  predict solar_neutrino.boron8_mu_tau_flux = mu_tau_flux
}

compare active_appearance: sno_salt_fluxes_stat ~ sno_boron8_fluxes
  at electron_flux = 1.72e6 cm^-2/s, mu_tau_flux = 3.09e6 cm^-2/s
  accept chi2 <= 25
  expect compared
  by gaussian_ldlt

compare electron_only_null: sno_salt_fluxes_stat ~ sno_boron8_fluxes
  at electron_flux in [0 cm^-2/s, 10e6 cm^-2/s], mu_tau_flux = 0 cm^-2/s
  accept chi2 <= 25
  expect conflict certified_enclosure
  by consistency_graph
```

## The Astronomical & Cosmological Distance Ladder

The ladder brings geometric and early-universe evidence for $H_0$ into one comparison network using published summaries.

```text
std.astronomy.ladder.parallax      NGC 4258 maser and LMC eclipsing binaries
std.astronomy.ladder.mw_parallax   Gaia parallaxes of Milky Way Cepheids
std.astronomy.ladder.cepheids      Cepheid period–luminosity–metallicity relation
  └── std.astronomy.supernovae.shoes_2022  SH0ES 2022 supernova distance-ladder summary

std.cosmology.recombination  Baryon–photon sound speed and drag-horizon integral
  ├── std.cosmology.cmb.planck_2018  Planck 2018 H0 and r_d
  └── std.cosmology.lss.desi_dr2_bao  DESI DR2 BAO

examples/cosmology/hubble_tension.plumb  Comparisons using the distance ladder and CMB/BAO summaries
```

### `std.astronomy.ladder.parallax`
- **Gaia sensitivity scenario.** `gaia_edr3_zp` supplies an assumed bound of 0.015 mas for sensitivity studies.
- **Functions:**
  - `parallax_from_mu(mu: mag): mas`
  - `distance_from_mu(mu: mag): Mpc`
- **Roles:** `astro.distance_megamaser : Mpc`, `astro.modulus_lmc : mag`.
- **Measurements (no `ontology` premises):**
  - `ngc4258_maser: astro.distance_megamaser` gives $7.576 \pm 0.082\text{ (stat)} \pm 0.076\text{ (sys) Mpc}$.
  - `lmc_deb: astro.modulus_lmc` gives $18.477 \pm 0.004\text{ (stat)} \pm 0.026\text{ (sys) mag}$.
- The disk-model and eclipsing-binary systematic scales are represented as separate Gaussian nuisances, each shared by uses of its anchor.

### `std.astronomy.ladder.mw_parallax`

The 67 Riess et al. (2021) Table 1 entries with usable parallaxes support comparisons between Gaia EDR3 measurements and predictions from HST Wesenheit magnitudes. The row comparison assumes fixed slopes and weights and lets one residual Gaia offset vary across the sample. The separate Table 2 absolute-magnitude and residual-offset marginals share a fit, so a joint score requires their covariance.

### `std.astronomy.ladder.cepheids`

`wesenheit_plz(mu: mag, M_H_W: mag, b_W: mag, Z_W: mag, P: d, dOH): mag` gives the near-infrared Wesenheit magnitude at a supplied distance modulus. The period term uses a 10-day pivot and the metallicity term uses the supplied abundance offset.

Breuval et al. (2024) report an SMC H-band Wesenheit period slope of $-3.31 \pm 0.05$ mag per dex of period. The fixed earlier LMC value of $-3.26$ gives $\chi^2=1$ against that scalar summary, given the LMC-informed sample selection and the SMC depth correction. The H-band and optical iron-abundance slopes are $-0.234 \pm 0.052$ and $-0.264 \pm 0.058$ mag per dex of [Fe/H]. These two fits share Cepheids, passband data and geometric anchors. A joint score requires their cross-covariance.

### `std.astronomy.supernovae.shoes_2022`
- **Assumptions:** `calibration.shoes_2022_baseline`, `calibration.sn_standardization`, `regime.low_z_cosmography`, `stat.gaussian_shoes` (plus all `std.astronomy.ladder.cepheids` exports).
- **Function:** `h0_from_mb_ab(M_B: mag, a_B): km/s/Mpc`.
- **Roles:** `astro.joint_fit_lineage`, `astro.hubble_intercept` (both `Dimensionless`), `astro.sn_ia_fiducial_mB : mag`; `shoes_2022_h0` records `cosmo.hubble_constant` from `std.cosmology.flrw`.
- **Lineage origin.** `shoes_2022_joint_fit` traces the NGC 4258 and LMC geometric anchors, Riess et al. Milky Way Cepheid inputs, the separate HST spatial-scan constraint and eight supernovae also used by Anand et al.
- **Inferences (no `ontology` premises — calibration + low-$z$ cosmography only):**
  - `shoes_hubble_flow_aB`: $0.714158 \pm 0.001769$ (`derived from shoes_2022_joint_fit`).
  - `shoes_2022_mb0`: $-19.253 \pm 0.027\text{ mag}$ (`derived from shoes_2022_joint_fit`).
  - `shoes_2022_h0`: $73.04 \pm 1.01\text{ km/s/Mpc}$ (`derived from shoes_2022_mb0, shoes_hubble_flow_aB`).
- Because `shoes_2022_mb0` and `shoes_hubble_flow_aB` share `shoes_2022_joint_fit`, Plumb refuses to treat them as independent Gaussians in a joint compare!

### `std.astronomy.ladder.trgb`

The selected NGC 4258 outer-halo tip, its extinction correction and the maser distance reproduce the published blue F814W TRGB zero point of about $-4.050\text{ mag}$. The locally linearized inference inherits the maser uncertainty. Combining this zero point with its input distance therefore requires their dependence to be accounted for.

`std.astronomy.ladder.overlap` reproduces the published Anand et al. calibrator means and tests the effect of covariance shared by supernovae in the same host. The SH0ES and Anand summaries reuse eight explosions. Their common event identities survive changes in the photometric reduction.

### `std.cosmology.recombination`
- **Explicit `ontology` and `regime` assumptions:** `ontology.cold_dark_matter`, `ontology.standard_neutrinos_neff3046`, `ontology.standard_bbn_recombination`, `regime.flat_lcdm_background`.
- **Convention:** `H100: km/s/Mpc = 100 km/s/Mpc`.
- **Functions:**
  - `baryon_photon_ratio(a, omega_b, omega_gamma)`
  - `sound_speed_over_c(a, omega_b, omega_gamma)`
  - `r_d_comoving(a_d, omega_b, omega_m, omega_r, omega_gamma, h): Mpc`

### `std.cosmology.cmb.planck_2018` and `std.cosmology.lss.desi_dr2_bao`
- **Assumptions:** `regime.template_near_fiducial`, `calibration.supplied_ruler`, `stat.gaussian_compressed` (plus all `std.cosmology.recombination` exports).
- **DESI DR2 `ALL_GCcomb` data.** `desi_dr2_axes`, `desi_dr2_values` and `desi_dr2_cov` describe the order, values and covariance of the 13 data points.
- **Inferences:**
  - `desi_dr2_bao: Vector[desi_dr2_axes, Dimensionless]`: conditioned on `fiducial_lcdm_template` (`ontology.cold_dark_matter`, `regime.template_near_fiducial`).
  - `planck_2018_base_lcdm_posterior`: shared lineage origin for Planck 2018 VI base-$\Lambda$CDM marginals, under general relativity with constant Newtonian $G$.
  - `planck_2018_rd: cosmo.drag_horizon`: $147.09 \pm 0.26\text{ Mpc}$ (`derived from planck_2018_base_lcdm_posterior`).
  - `planck_2018_h0: cosmo.hubble_constant`: $67.36 \pm 0.54\text{ km/s/Mpc}$ (`derived from planck_2018_base_lcdm_posterior`).
- **Theory & prediction:** `flat_flrw_free_ruler` with `desi_dr2_free_ruler_bridge` onto the three `bao.*` roles.
- **Scaling claim:** `desi_dr2_free_ruler_scaling` proves BAO ratios alone constrain only the product $H_0 \cdot r_d$.

### Hubble tension example
- **Theory:** `flat_lcdm_hubble_network`, which uses `assume` for `ontology.cold_dark_matter` and `regime.flat_lcdm_background`.
- **Predictions with their own `assuming` premises.**
  - The `cosmo.hubble_constant` prediction serves both records. Its premises cover standard neutrinos and BBN, constant-$G$ general relativity, SH0ES calibration and low-redshift cosmography.
  - The `cosmo.drag_horizon` prediction uses standard neutrinos and BBN and constant-$G$ general relativity.
  - `lcdm_bao` predicts the three `bao.*` ratios under `regime.template_near_fiducial`.
- `planck_vs_shoes_h0` evaluates the Hubble constant prediction and records its premises.
- **Verified comparisons:**
  - `planck_vs_shoes_h0`: certified `conflict (certified_enclosure)` ($\chi^2 = 322624 / 13117 \approx 24.60 > 16$).
  - `desi_shoes_rd_honest`: a certified shared witness meets the total $\chi^2 \le 25$ budget for DESI DR2 BAO, SH0ES $H_0$ and Planck $r_d$.

### Testing a proposal against the expansion data

The scope `std.cosmology.expansion` combines the Pantheon+ Cepheid-calibrated absolute magnitude and 20 retained supernova bins, DESI DR2 BAO, early CMB, Cooke deuterium, Aver helium, 15 correlated chronometers and the Valcin cluster age. The CMB and each abundance have separate budgets, so a model that changes recombination can still be tested against primordial abundances. The Cepheid calibrators and retained supernova bins use the same release covariance, including its signed cross terms. The scope applies the separate magnitude and shape budgets at a shared parameter point. Pairing the November R22 fit with these bins requires the covariance between the two releases. The reference model uses Fields et al. central-rate deuterium and helium responses and point-checked distance, age and acoustic-angle approximations.

Save the following as `candidate.plumb` to run the flat ΛCDM control.

<!-- plumb:check -->
```plumb
import std.cosmology.expansion

theory baseline_lcdm extends flat_lcdm_background {
}
```

```sh
plumb audit candidate.plumb --theory baseline_lcdm --scope std.cosmology.expansion
plumb doc std.cosmology
```

Use `std.cosmology` to test expansion and DES Y6 shear at one shared point. DESI DR1 growth shares tracers with DR2 BAO, so the combined scope excludes it. Run the growth, duality, same-host and expansion-swap scopes separately when their data overlap. Inspect the joint finding to see whether a common parameter point clears all budgets.

Each companion compares a candidate with a control that predicts the same observables. To run a control, import its scope and extend the corresponding theory.

| Scope | Control | Prediction |
|---|---|---|
| `std.cosmology.same_host` | `flat_lcdm_same_host` | Zero differential Cepheid and red-giant-tip corrections relative to GR |
| `std.cosmology.duality` | `flat_lcdm_duality` | Zero distance-duality tilt for transparent propagation |
| `std.cosmology.expansion.h0dn` | `flat_lcdm_h0dn` | One expansion history for the joint H0DN magnitude and Hubble rate, early CMB and DESI BAO |
| `std.cosmology.expansion.dovekie` | `flat_lcdm_dovekie` | One magnitude offset shared across both supernova samples |

The Dovekie control leaves the SH0ES magnitude comparison open. Using that reduction requires the separate `regime.r22_kinematic_q0j0` premise.

## Atoms, Heat and Materials

### `std.atomic`
- **Records of $1/\alpha$ (role `atomic.fine_structure_alpha_inv`):**
  - `parker_2018_alpha_inv` (measurement, Cs recoil): $137.035999046(27)$.
  - `morel_2020_alpha_inv` (measurement, Rb recoil): $137.035999206(11)$.
  - `fan_2023_alpha_inv` (inference, electron $g-2$): $137.035999166(15)$, conditioned on `ontology.qed_electron_moment`. It uses the same trapped-electron data as the anomaly measurement in `std.atomic.electron_moment`.
  - `alpha_codata2022: atomic.fine_structure_alpha`: $7.2973525643(11) \times 10^{-3}$, `derived from` the three records above.
- **Theories:** `universal_alpha` (one `alpha_inv`) and `universal_alpha_qed`, which extends it and declares the QED premise with `assume`.
- **Verified comparisons:**
  - `cs_vs_rb_recoil_alpha`: certified `conflict (certified_enclosure)`, $\chi^2_{\min} = 512/17 \approx 30.1$ ($5.49\sigma$).
  - `alpha_triad`: all three records conflict, and the minimal conflict core is the recoil pair.
  - `electron_moment_without_qed`: `blocked incompatible_conditioning`.
- **Variation of $\alpha$:**
  - `espresso_he0515_alpha: atomic.alpha_ratio_espresso` gives $\Delta\alpha/\alpha = 1.31 \pm 1.29\text{ (stat)} \pm 0.43\text{ (sys) ppm}$ at $z=1.1508$. The analysis assumes terrestrial isotope abundances and represents the systematic uncertainty with the Gaussian nuisance `he0515_espresso_systematic` under the published quadrature convention. Changes in isotope abundance require a separate analysis.
  - `filzinger_2023_alpha_drift: atomic.alpha_drift`: $(1.8 \pm 2.5) \times 10^{-19}\text{ /yr}$.
  - Rule `alpha_drift_from_log_slope: (atomic.alpha_log_slope, cosmo.hubble_constant) -> atomic.alpha_drift`, $\dot\alpha/\alpha = -\zeta H_0$, granting `regime.alpha_log_slope_today`.
- **Frozen scope `std.atomic.alpha_variation`:** blocks `espresso` and `clocks` (each `chi2 <= 9`) and the open phenomenon `oklo_natural_reactor`. A theory that predicts `atomic.alpha_log_slope` and `cosmo.hubble_constant` reaches the clock block through the rule.

### `std.thermo`

- **Present-day CMB temperature.** `cmb_temperature_fixsen2009` gives $2.72548 \pm 0.00057\text{ K}$, the published inverse-variance weighted mean of 16 literature measurements, including the three FIRAS methods. The weighting treats the inputs as independent. The thermometer, colour and velocity results share lineage through the FIRAS external calibrator. A joint score with the literature mean and any of those FIRAS inputs requires their cross-covariance.
- **Exact claims:** `stefan_boltzmann_lower` / `_upper` ($5.670374419 \times 10^{-8} < \sigma_{\text{SB}} < 5.670374420 \times 10^{-8}\text{ W/m}^2\text{/K}^4$), `radiation_constant_lower` / `_upper`, `molar_gas_constant_value`.
- **Heat engines** as functions of $r = T_{\text{cold}} / T_{\text{hot}}$: theories `carnot_engine`, `curzon_ahlborn_engine`, `super_carnot_engine`; condition `within_carnot`; `curzon_ahlborn_within_carnot` certifies $\eta_{\text{CA}} \le \eta_C$ and `super_carnot_refuted` is a `conflict (exact_witness)`.
- **Function:** `omega_gamma_of(T: K): Dimensionless` $= a_{\text{rad}} T^4 / (c^2 \rho_{c,100})$, for $T \geq 0$ K, used by the rule `omega_gamma_from_tcmb: (cosmo.cmb_temperature) -> cosmo.omega_gamma` (grants `regime.blackbody_photon_gas`, `calibration.codata_2022`).

### `std.materials`
- **Electrical standards:** `von_klitzing_lower` / `_upper` ($R_K \approx 25812.80746\ \Omega$), `josephson_lower` / `_upper`, and the exact `quantum_metrology_triangle` ($K_J R_K e = 2$).
- **Circular calibration:** `mu_0_codata2022` is `derived from alpha_codata2022`, so `alpha_from_mu_0_is_circular` is `blocked circular_calibration`.
- **Quantum Hall universality:** `ribeiro_palau_2015_qhe` ($(-0.9 \pm 8.2) \times 10^{-11}$, graphene against GaAs) passes `universal_quantum_hall` and excludes a host correction of 1 to 10 parts in $10^9$.
- **Superconducting gap ratio** (`materials.bcs_gap_ratio`). The Giaever–Megerle Al inference uses the extrapolated zero-temperature ratio $4.2 \pm 0.6$. The Sn and Pb comparisons use the near-1 K ratios $3.46 \pm 0.10$ and $4.33 \pm 0.10$ as zero-temperature estimates. The checks use bulk critical temperatures and take the quoted errors as Gaussian standard deviations. `lead_vs_bcs_weak` conflicts with the weak-coupling value $2\pi e^{-\gamma} \approx 3.52775$. Under the adopted Pb spectrum assumptions, `lead_strong_coupling_table_residual` bounds the interpolation’s excess over the fitted table value to 0.021–0.022. `lead_gap_reuses_spectral_input` refuses an independent comparison because the input spectrum and the calculated table gap share the same calibration.
- **Heat capacity (role `materials.diamond_cp_298k`):** `victor_1962_diamond_cp` ($6.117\text{ J/(mol K)}$). `classical_dulong_petit` ($3R$) conflicts; `debye_solid` extends it with `theta_D` and passes at $1860\text{ K}$ but conflicts at the low-temperature $2230\text{ K}$.
- **Functions:** `debye_heat_capacity(T: K, theta: K): J/mol/K`, valid for $\Theta_D / T \ge 5$, with `debye_integrand`, `debye_tail`, `debye_integral`.

## Stacking Your Own Check on `std/`

You can import any `std/` module directly without copying numbers or data files:

<!-- plumb:check -->
```plumb
import std.cosmology.cmb.planck_2018
import std.astronomy.supernovae.shoes_2022

theory common_h0 {
  param H0: km/s/Mpc
  assume ontology.cold_dark_matter, regime.flat_lcdm_background, ontology.standard_neutrinos_neff3046, ontology.standard_bbn_recombination, ontology.planck_base_gravity
  predict cosmo.hubble_constant = H0
    assuming calibration.shoes_2022_baseline, calibration.sn_standardization, regime.low_z_cosmography
}

compare custom_h0_box_check: planck_2018_h0, shoes_2022_h0 ~ common_h0
  at H0 in [65 km/s/Mpc, 75 km/s/Mpc]
  accept chi2 <= 20
  expect conflict certified_enclosure
  by consistency_graph
```
