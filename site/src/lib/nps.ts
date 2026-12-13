/*
 * NPS exit split for non-government subscribers. Rule values come from
 * data/nps.json (PFRDA Exits and Withdrawals Regulations 2015, as amended),
 * never from the UI.
 */
import data from '../../data/nps.json'

export const NPS_DATA = data as {
  source_url: string
  as_of: string
  seed?: boolean
  max_lump_pct: number
  min_annuity_pct: number
  normal_exit_age: number
  small_corpus_limit: number
  premature_min_annuity_pct: number
}

export function npsExit(
  corpus: number,
  retireAge: number,
  annuityPct: number,
  annuityRatePct: number,
  d = NPS_DATA,
) {
  const premature = retireAge < d.normal_exit_age
  const small = corpus <= d.small_corpus_limit
  const minAnnuityPct = small ? 0 : premature ? d.premature_min_annuity_pct : d.min_annuity_pct
  const annuity = (corpus * annuityPct) / 100
  return {
    premature,
    small,
    minAnnuityPct,
    ok: annuityPct >= minAnnuityPct,
    annuity,
    lump: corpus - annuity,
    monthlyPension: (annuity * annuityRatePct) / 1200,
  }
}
