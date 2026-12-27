import { MathUtils } from 'three'
import { X, Z, below, crossings, mile, origin } from './course.js'
import { elevation, relief } from './terrain.js'

// All static geometry takes heights relative to the same road as the vehicles.
export const roadPoint = (s,x,h=0) => [X(s,x), elevation(s)+h, Z(s,x)]
export const bankColumns = [-195,-135,-90,-58,-38,-26,-20,-17,7.6,11,17,29,49,81,126,185]
const { smoothstep } = MathUtils
const junctions = [
  [(17.58-origin)*mile-75, (17.58-origin)*mile+170],
  [(20.65-origin)*mile-270, (20.65-origin)*mile+282],
]

// The left carriageway is centred at -9.4 m. Start each bank beyond the
// outside shoulder, leaving space for the signs and the modelled ramp loops.
export function ground(s,x) {
  const distance = Math.abs(x+4.7)-4.7
  let mix = smoothstep(distance,7.6,17)
  for(const [a,b] of junctions) {
    const apron = 1-smoothstep(Math.max(a-s,s-b),0,55)
    mix *= 1-apron*(1-smoothstep(distance,122,160))
  }
  const deck = elevation(s)
  let y = deck-.08 + mix*(relief(s,x)+.08)
  for(const arch of crossings) {
    const limit = deck + 4.7 + .4*Math.max(0,Math.abs(s-arch.s)-8)
    y = Math.min(y,limit)
  }
  for(const crossing of below) {
    const edge = Math.abs(s-crossing.s)-crossing.width/2
    if(edge > 18) continue
    const cut = (1-smoothstep(edge,4,18))*(1-smoothstep(Math.abs(x+4.7),72,95))
    y += cut*Math.min(0,elevation(crossing.s)-6.3-y)
  }
  return y
}
