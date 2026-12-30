import { describe, expect, it } from 'vitest'
import { restoreScenarioDraft } from './scenarioDraft'

describe('restoring a saved SIP at the build base', () => {
  for (const base of ['/', '/money/tools', '/money/tools/']) {
    it(`preserves inputs and returns the destination for ${base}`, () => {
      let saved = ''
      const destination = restoreScenarioDraft(
        { slug: 'sip', inputs: { monthly: 0, rate: 0, years: 2 } },
        { setItem(key, value) { expect(key).toBe('oriz:finance:sip'); saved = value } },
        base,
      )
      expect(destination).toBe(`${base.replace(/\/+$/, '')}/calculators/sip/`)
      expect(JSON.parse(saved)).toEqual({ monthly: 0, rate: 0, years: 2 })
    })
  }
  it('does not return a navigation target when saving the draft fails', () => {
    expect(() => restoreScenarioDraft(
      { slug: 'sip', inputs: { monthly: 1000, rate: 0, years: 3 } },
      { setItem() { throw new Error('blocked') } },
      '/money/tools/',
    )).toThrow('Could not save restored inputs')
  })
})
