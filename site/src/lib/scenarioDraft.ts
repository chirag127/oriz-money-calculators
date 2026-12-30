import type { Scenario } from './scenarios'

/** Only SIP currently exposes the cloud save control. Unknown schemas never overwrite a draft. */
export function restoreScenarioDraft(
  scenario: Pick<Scenario, 'slug' | 'inputs'>,
  storage: Pick<Storage, 'setItem'>,
  base = import.meta.env.BASE_URL,
): string {
  if (scenario.slug !== 'sip') {
    throw new Error('Restoring this calculator is not supported. Your draft was not changed.')
  }
  const inputs = scenario.inputs
  const invalid = () => new Error('Saved SIP inputs are invalid. Your draft was not changed.')
  if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) throw invalid()
  const number = (key: string, min: number, max: number) => {
    const value = inputs[key]
    if (typeof value !== 'number' && typeof value !== 'string') throw invalid()
    if (typeof value === 'string' && value.trim() === '') throw invalid()
    const n = Number(value)
    if (!Number.isFinite(n) || n < min || n > max) throw invalid()
    return n
  }
  const draft = {
    monthly: number('monthly', 0, 1_000_000),
    rate: number('rate', 0, 40),
    years: number('years', 1, 50),
  }
  try {
    // One setItem replaces the complete draft, or leaves the previous value on failure.
    storage.setItem('oriz:finance:sip', JSON.stringify(draft))
  } catch {
    throw new Error('Could not save restored inputs on this device. Your draft was not changed.')
  }
  return `${base.replace(/\/+$/, '')}/calculators/sip/`
}
