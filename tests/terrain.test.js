import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D, PerspectiveCamera, Vector3} from 'three'
import {below, crossings} from '../src/course.js'
import {elevation, pitch} from '../src/terrain.js'
import {ground, roadPoint} from '../src/parkway.js'
import {bend, bendCamera} from '../src/visual.js'

test('the parkway climbs from Main Avenue and descends to the Saugatuck', () => {
  const main = below.find(c=>c.id===530), river = below.find(c=>c.id===728)
  const climb = elevation(crossings[0].s) - elevation(main.s)
  assert.ok(climb > 31 && climb < 34)
  assert.ok(elevation(crossings[1].s) - elevation(river.s) > 46)
  for (let s=-120; s<6680; s++) {
    assert.ok(Math.abs(Math.tan(pitch(s))) < .075, 'grade at '+s)
    for (const lane of [-11.23,-7.57,-1.83,1.83]) assert.ok(ground(s,lane) < elevation(s))
  }
})

test('both banks open up under the deck for water, rail and cross streets', () => {
  for (const {s,width} of below) {
    for (let u=s-width/2; u<=s+width/2; u+=1.5)
      for (let x=-75; x<=65; x+=5) assert.ok(ground(u,x) < elevation(s)-5.8)
  }
  for (const {s} of crossings)
    for (const x of [-38,-20,17,29]) assert.ok(ground(s,x) < elevation(s)+5)
})

test('rendering a truck on a grade preserves its local collision and replay state', () => {
  const truck = new Object3D()
  for (const s of [450, 2500, ...crossings.map(c=>c.s)]) {
    truck.position.set(1.83,.15,-s)
    const local = truck.position.clone()
    bend(truck)
    const center = new Vector3().setFromMatrixPosition(truck.matrix)
    assert.deepEqual(center.toArray(),roadPoint(s,1.83,.15))
    assert.deepEqual(truck.position,local)
    assert.equal(truck.quaternion.w,1)
    const forward = new Vector3(0,0,-1).transformDirection(truck.matrix)
    assert.ok(Math.abs(forward.y-Math.sin(pitch(s))) < 1e-8)
    const matrix = truck.matrix.clone()
    bend(truck)
    assert.ok(truck.matrix.equals(matrix))
  }
})

test('a chase or replay camera keeps its target as the grade changes', () => {
  for (const s of [450, 1078, 2400, 5700]) {
    const cam = new PerspectiveCamera()
    cam.position.set(3,6,14-s)
    cam.lookAt(0,0,-s)
    bendCamera(cam,s)
    const target = new Vector3(...roadPoint(s,0)).sub(cam.position).normalize()
    assert.ok(cam.getWorldDirection(new Vector3()).distanceTo(target) < 1e-8)
  }
})
