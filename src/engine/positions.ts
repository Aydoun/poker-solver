export type Position = 'BTN' | 'SB' | 'BB' | 'UTG' | 'HJ' | 'CO'

/** Position names for a six-player table, clockwise from the button. */
const SIX_MAX_POSITIONS: readonly Position[] = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO']

export const POSITION_NAMES: Record<Position, string> = {
  BTN: 'Button',
  SB: 'Small blind',
  BB: 'Big blind',
  UTG: 'Under the gun, first to act',
  HJ: 'Hijack',
  CO: 'Cutoff',
}

export function positionOf(seat: number, button: number, seatCount: number): Position {
  if (seatCount !== SIX_MAX_POSITIONS.length) throw new Error('Positions need a six-player table')
  return SIX_MAX_POSITIONS[(seat - button + seatCount) % seatCount]!
}
