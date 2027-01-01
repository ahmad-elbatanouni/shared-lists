import { describe, expect, it } from 'vitest'
import { birthday } from './birthday'

describe('birthday countdown', () => {
  it('counts down to January 3, across the new year', () => {
    expect(birthday(new Date(2027, 0, 1, 9, 0, 0))).toEqual({ today: false, days: 1, hours: 15, minutes: 0, seconds: 0 })
    expect(birthday(new Date(2026, 11, 31))).toMatchObject({ days: 3 })
    expect(birthday(new Date(2027, 0, 2, 23, 59, 59))).toEqual({ today: false, days: 0, hours: 0, minutes: 0, seconds: 1 })
  })
  it('celebrates all day, then hides until December', () => {
    expect(birthday(new Date(2027, 0, 3, 0, 0, 0))).toEqual({ today: true })
    expect(birthday(new Date(2027, 0, 3, 23, 59, 59))).toEqual({ today: true })
    expect(birthday(new Date(2027, 0, 4))).toBeNull()
    expect(birthday(new Date(2027, 10, 30))).toBeNull()
    expect(birthday(new Date(2027, 11, 20))).toMatchObject({ days: 14 })
  })
})
