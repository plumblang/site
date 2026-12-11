import { readFileSync } from 'node:fs';
import { SITE } from '../config/site';

const examples = [
  {
    id: 'cosmology',
    field: 'Cosmology',
    question: 'How fast is the universe expanding?',
    detail: 'Planck infers the expansion rate from the cosmic microwave background under flat ΛCDM. SH0ES uses nearby stars and supernovae. Can one value of H₀ fit both?',
    path: 'examples/cosmology/hubble_tension.plumb',
    code: `compare planck_vs_shoes_h0:
  planck_2018_h0, shoes_2022_h0
    ~ flat_lcdm_hubble_network
  at H0 in [60, 80] km/s/Mpc,
     r_d = 147.09 Mpc, Omega_m = 0.3
  accept chi2 <= 16
  expect conflict certified_enclosure
  by consistency_graph`,
    verdict: 'Conflict',
    result: 'Minimum χ² ≈ 24.60 > 16',
    explanation: 'Assuming independent Gaussian errors, the estimates differ by 4.96σ. Even the best fit exceeds the chosen χ² limit of 16. The check leaves the cause open.',
  },
  {
    id: 'quantum',
    field: 'Quantum',
    question: 'Which photons made it into the count?',
    detail: 'Weihs and colleagues recorded 14,700 pairs of photons in a Bell test. Both detectors had to fire for a pair to count. Could that selection affect the result?',
    path: 'examples/quantum/bell_chsh.plumb',
    code: `compare weihs_naive:
  weihs_1998 ~ chsh_bound(
    local_hidden_variables.chsh_max)
  accept excess <= 5
  expect blocked unconsumed_bias
    from weihs_1998.select
  by gaussian_bound`,
    verdict: 'Blocked',
    result: 'Selection effect unaccounted for',
    explanation: 'Plumb stops the comparison. If we explicitly assume the detected pairs represent all pairs, the result conflicts with the local hidden-variable bound.',
  },
  {
    id: 'particle',
    field: 'Particle',
    question: 'Are the two muon g−2 tests independent?',
    detail: 'The 2025 world average lies 5.76σ from the 2020 Standard Model prediction and 0.60σ from the 2025 prediction.',
    path: 'examples/particle/muon_g2.plumb',
    code: `compare muon_vs_both_branches:
  a_mu_exp ~ joint(
    a_mu_sm_2020, a_mu_sm_2025)
  accept chi2 <= 9
  expect blocked unknown_dataset_dependence
  by gaussian_ldlt`,
    verdict: 'Blocked',
    result: 'Unknown correlation',
    explanation: 'Both tests use the same measurement, and the predictions share inputs. Plumb reports the separate results but blocks the joint fit until their dependence is specified.',
  },
  {
    id: 'gravity',
    field: 'Gravity',
    question: 'Is a pulsar’s orbit shrinking as predicted?',
    detail: 'The Hulse–Taylor binary loses energy to gravitational waves. Comparing its orbital decay with general relativity requires a correction for motion through the Milky Way.',
    path: 'std/orbital.plumb',
    code: `compare b1913_timing_check:
  b1913_corrected_timing
    ~ b1913_quadrupole
  accept chi2 <= 1
  expect systematics_limited
  by consistency_graph`,
    verdict: 'Systematics limited',
    result: 'χ² can fall below 1',
    explanation: 'The central correction leaves χ² above 16.82. Allowing the correction to vary within the assumed bounds brings χ² below 0.011. The conclusion depends on that choice.',
  },
];

export const FIELD_EXAMPLES = examples.map((example) => {
  const filename = example.path.split('/').pop()!;
  const download = `/examples/${filename}`;
  const source = readFileSync(`public${download}`, 'utf8');
  // The display can reflow the comparison, but must track the released module.
  const compact = (s: string) => s.replace(/\s+/g, '');
  if (!compact(source).includes(compact(example.code))) {
    throw new Error(`Update the homepage excerpt for ${example.path}`);
  }
  return {
    ...example, filename, source, download,
    href: `${SITE.project.githubUrl}/blob/${SITE.releaseTag}/${example.path}`,
  };
});
