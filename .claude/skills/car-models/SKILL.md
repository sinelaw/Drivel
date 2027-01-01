---
name: car-models
description: How to make or reshape a car model in Drivel so that it looks like a car that could exist, without copying one. Use for any change to a car's body, proportions, windows, lamps, panel gaps, wheels or cabin.
---

# Car models that look real

The cars were rebuilt several times because they looked like rounded blobs, cartoons, or one piece of plastic in several colours. Work in the order below: detail does not rescue wrong proportions.

**Before you draw, read [the designer's guide](../../../docs/car-design/README.md)**: the basic principles, then the chapter on the car's decade. That chapter has the proportions, the lamps, trim, wheels and cabin of its time, and a plan with figures for each of the game's cars. This skill says how to build that with the tools here.

## 1. Invent a car, do not copy one

The cars are invented. They should look right for their class and decade, and no one should be able to name the car that one of them was drawn after.

- Blend two or three cars of the same class and decade: the front of one, the rear of another, the roof of a third.
- Lamps, grille and tail are what makers protect first, so design those afresh. Then change the outline: the slope of the roof, the shape of the side windows, the fender flares and the creases in the doors.
- Design the wheels yourself, and arrange the dashboard your own way. The sign on the steering wheel is the game's own.
- No badges or brand names, no model names or trims, no racing stripes, sponsors or factory colours that belong to a known car. Do not name real cars in the game, the readme or the source.
- Build the shape from scratch. Never start from a scan, a CAD file or someone's model.
- Use photographs to learn what is normal for the class: lengths, wheelbase, tyre size, how the glass and the panels sit. Do not trace one. The game's own figures are in `js/cars.js`.
- At the end, look at the side view and the face and ask which real car they bring to mind. If one comes at once, change what did it.

## 2. Proportions before detail

Measure these on photographs of the class and on the model:

- Wheel diameters between the wheels, and both overhangs.
- Front axle to the base of the windscreen: long on a GT or muscle car, short on a hatch.
- Length and position of the cabin, and height of glass against height of door. A cabin that is too small makes a car look like a toy.
- Height of the sill and the tail. Bodies that hang low and bulge at the tail look bloated.
- Lean of the side glass, and taper of nose and tail seen from above. Old cars have straight, upright cabins with crisp corners.

## 3. Edges and surfaces

- A body is a side, top, front and rear surface that meet at an edge radius (`r_ts`, `r_f`, `r_r`, `r_c`, `r_cw`). Real edges are tight: most cars here use 2 to 5 cm, and only the round old ones more.
- The top of a wheel opening has to stay on the side of the body. If the fender rounds over less than about 5 cm above it, the opening cuts into the fender's top and gapes from the front: raise the fender in `T()` there. `lips()` folds the edge inwards.
- Give long panels a crease (`ridge()`) that runs somewhere, such as along the shoulder or from a lamp. Let it fade out with `ss()`.
- Keep creases out of windows and lamps (`flat()`).

## 4. Parts, not paint

- Windows are holes with a pane set in, pillars have thickness, and a cabin shows behind the glass. A fill in the `GLASS` colour becomes such a window by itself. Leave paint, not only black trim, between the windows and the roof.
- Lamps are a dark housing (`bucket()`), lamps standing in it (`pod()`) and a cover (`Car.lamp()`).
- Round headlamps (`round_lamp()`) are a mirror bowl with a bulb, a chrome ring and ribbed glass. The bowl needs a hollow in the body: add `well()` to the front surface `F()`. The glass is made in `js/carmodel.js`.
- Tail light strips are red bars standing in a housing 5 cm deep (`strip()`), with a dim ring round its edge. Red that is not a little blue turns orange when the brakes light it.
- Louvres are slats in body colour over an open recess (`louvres()`, `Car.vent()`).
- Grilles are pressed in, with real bars. Bumpers, mirrors, handles, wipers and exhausts are separate trim parts.
- Each car needs a face and a tail of its own. Those are what people look at most, and from behind most of all.

## 5. Panel gaps

- Draw them with `Car.seam()`, which follows the body and carries a line from one drawing sheet to the next. A plain `line()` stops where its sheet ends.
- Every gap is the edge of a real panel. It closes on itself, or ends at a window, a lamp, a wheel opening or another gap. No stubs, and no two gaps side by side.
- 4.5 mm wide, and darker than the paint rather than black. Thick black lines look drawn on.
- Draw stripes before the gaps, and lamps, windows and grilles after them.

## Where things are

| What | Where |
|---|---|
| One car's shape, drawings and trim | `tools/cars/car_<id>.py` |
| The shape kit, and shared lamps and finishes | `tools/cars/kit.py`, `tools/cars/looks.py` |
| Paint, glass, wheels, and the cabin seen from outside | `js/carmodel.js` |
| The driver's cabin, cut from the same body | `js/interior.js` |
| Leather, chrome and other finishes, shapes for cabin parts, and the light in the cabin | `js/trim.js` |

In the car files, d is metres back from the nose, y out from the middle and z up from the ground. Side drawings use (d, z), top ones (d, y), front and rear ones (y, z).

Bake after each change. One car takes about a minute, and the drawings are made in the browser, so a change to `js/carmodel.js` alone needs no bake.

```
MESHOPT=/dir/with/node_modules/ python3 tools/cars/bake.py tourer
node tools/sizes.js
```

It needs numpy, scipy, scikit-image and shapely, and meshoptimizer from npm in that directory.

A new car also needs its figures in `js/cars.js`, its paint and wheels in `js/carmodel.js`, its cabin in `js/interior.js`, its id in `bake.py`, and its time in `js/menu.js`. Search for the id of an existing car to find every place.

## 6. Look at it, then look again

Tests do not see an ugly car. Take pictures in the game, and open them at full size:

```
node test/shot.js '[{"n":"car","js":"document.getElementById(`car-tourer`).click()"},
 {"n":"behind","js":"sim.start(true);for(let i=0;i<120;i++)sim.quick(1/60);sim.opt.cam=0;sim.render(1/60);document.getElementById(`hud`).hidden=true;const c=sim.car.p,R=sim.car.R,at=(x,y,z)=>[0,1,2].map(i=>c[i]+R[i*3]*x+R[i*3+1]*y+R[i*3+2]*z);sim.look(...at(-5,3,1),...at(0,0,.1),35)"}]'
```

They land in `shots/`. `at` takes metres forward, to the left and up from the middle of the car, and the last figure is the lens angle.

- Go round every changed car: straight behind, rear corner, side, front corner and above. Also the chase view, the driver's seat (`sim.opt.cam=1`) and the menu's car grid. The rear corner shows most faults.
- Compare with the photographs and with the car as it was before, side by side.
- Look for lines that stop or miss each other, jagged creases, spikes at window corners, trim that floats or sinks in, black arches past the body, and gaps in the cabin that show the road.
- Phones use drawings of half the size (1024 pixels), so thin lines must survive that. Keep the triangle count (`tris`) and the size of `js/cardata.js` near those of the other cars.
- Then run `node test/check.js` and `menu`, `touch`, `loading`, `resume` and `sea` in `test/`. The sea test measures the body.
- When you ask for a review, show before and after pictures from several sides, the rear included, and say what is still a guess.
