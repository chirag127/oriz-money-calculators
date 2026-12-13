import { describe, expect, it } from 'vitest'
import { calculateEMI } from './finmath'
import { calculateGST } from './gst'

describe('calculateGST', () => {
  // Worked example of the CBIC tax-invoice form: value 1000 at 18% intra-state = CGST 90 + SGST 90.
  it('adds 18% intra-state', () =>
    expect(calculateGST(1000, 18, 'add')).toEqual({
      base: 1000,
      gst: 180,
      total: 1180,
      cgst: 90,
      sgst: 90,
      igst: 0,
    }))
  it('extracts from inclusive', () => expect(calculateGST(1180, 18, 'remove').base).toBe(1000))
  it('inter-state is IGST', () => expect(calculateGST(1000, 5, 'add', true).igst).toBe(50))
  it('0% gives zero tax', () =>
    expect(calculateGST(999.99, 0, 'remove')).toEqual({
      base: 999.99,
      gst: 0,
      total: 999.99,
      cgst: 0,
      sgst: 0,
      igst: 0,
    }))
  it('rejects negatives', () => expect(() => calculateGST(-1, 5, 'add')).toThrow())
})
describe('calculateEMI 0% rounding', () => {
  it('rounds the EMI at 0%', () => expect(calculateEMI(100000, 0, 3).emi).toBe(2778))
})

import gstData from '../../data/gst.json'

describe('gst.json', () => {
  it('has as_of and slabs', () => {
    expect(gstData.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(gstData.slabs_pct).toEqual([0, 5, 18, 40])
  })
  it('splits odd paise intra-state', () => {
    const r = calculateGST(100.01, 5, 'add')
    expect(r.cgst + r.sgst).toBeCloseTo(r.gst, 2)
  })
})
