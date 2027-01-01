# The car designer's guide

How to design a car that looks as if it could have existed: what holds for every car, and what made each decade look the way it did, outside and inside. It collects what we learned while the cars of Drivel were drawn, rejected and drawn again.

![The game's eight cars from the side, to one scale](drawings/family.svg)

These eight are plans, not pictures of the game. The cars in the game have since been drawn again from these plans, so "today" in the chapters means the cars before that. Every car in this book is invented.

## Chapters

1. [Basic principles](principles.md): the order of work, proportions, surfaces, windows, lamps, gaps, chrome, wheels, the cabin, and a table of what went wrong before and what put it right.
2. [The 1960s](1960s.md): small wheels, thin pillars, bright metal. With the roadster and the city car.
3. [The 1970s](1970s.md): straight edges, flat lamps, black trim. With the muscle car and the rally car.
4. [The 1980s](1980s.md): boxes, black plastic, big glass. With the hot hatch.
5. [The 1990s](1990s.md): soft bodies, clear lamps, one colour. With the drift coupe.
6. [The 2000s](2000s.md): large wheels, tight skin, high waist. With the grand tourer.
7. [The 2010s](2010s.md): sharp creases, slim lamps, big wheels. With the supercar.

Every chapter on a decade has the same parts: why cars looked like that, proportions, surfaces, windows, face, tail, trim, gaps, wheels, paint, the cabin, early and late years, what to avoid, plans for the game's own cars, and a checklist.

## How to use it

- **For a new car**: read the principles, then the one decade. Write the car in one sentence, and take its proportions from the table before you draw a line.
- **To check a car**: go through the checklist of its decade, then the last look at the end of the principles.
- **When something looks wrong** and you cannot say what: measure the proportions first, then look at the table below for a part from the wrong decade.

Dimensions are estimates of what was usual for a kind of car, unless a source is given. They are starting points, and a good eye may overrule them. Laws and dates have sources at the end of each chapter.

## The decades at a glance

| | 1960s | 1970s | 1980s | 1990s | 2000s | 2010s |
|---|---|---|---|---|---|---|
| Outline | level or falling, long tail | ruler-straight, wedges and boxes | tall glass, four straight lines | one soft arc | high waist, blunt nose | low glass, sharp tail |
| Edge radius | 4 to 12 cm | 2 to 5 cm | 2 to 3.5 cm | 3 to 10 cm | 2 to 5 cm | 1.5 to 4 cm |
| Side | swollen, one short crease | flat, one long crease | flat, one crease, rubbing strip | one soft fold | two folds, hollow between | two creases, deep hollow |
| Front pillar | 4 to 5 cm | 4 to 6 cm | 5 to 7 cm | 7 to 9 cm | 9 to 11 cm | 9 to 12 cm |
| Window edge | bright metal, rubber seal | bright, then black | black rubber | black, nearly flush | black, glued | black band, flush |
| Headlamp | round, chrome ring | round in a box, then flat and broad | ribbed rectangle | bean under a cover, clear from mid-decade | long pod with lenses | slim tray with a line of light |
| Tail lamp | small domes | flat blocks in a frame | big ribbed blocks | rounded, in bands | bright points | thin bars, deep inside |
| Bumper | chrome blade, stands clear | blade, then deep beam or black rubber | dark plastic block | painted skin | painted skin over a black lower part | part of the body, dark all round below |
| Chrome | on every edge, but thin | shrinking | almost none | none | satin, in small pieces | gloss black instead |
| Panel gaps | 5 to 7 mm | 5 to 7 mm | 4 to 5 mm | 4 to 5 mm | 3.5 to 4.5 mm | 3 to 4 mm |
| Rim, as part of the wheel's height | about 62% | 60 to 65% | 60 to 65% | about 64%, rebuilt cars 72% | 70 to 77% | 69 to 76% |
| Tyre inside the body | 3 to 6 cm | 2 to 5 cm | 1.5 to 3 cm | 1 to 2 cm | 1 to 2 cm | 0 to 1 cm |
| Dashboard | thin shelf of painted steel | padded brow, flat face | box on a shelf | one wave, middle turned to the driver | two colours and a tower | thin layers, seam and blade |
| Dials | round, white on black, bright rings | deep pits, orange hands | two large, amber or green | black, or white faces | two deep tubes | a display, or two dials |
| Steering wheel | 38 to 42 cm, thin | 34 to 40 cm, metal arms or a pad | 36 to 38 cm, square pad | 37 to 38 cm, full cushion | 36 to 38 cm, thick, keys | 35 to 37 cm, flat foot |
| Radio | an extra: knobs and a needle | push buttons, then cassette | cassette, first lit figures | tape, late discs | built in, disc slot | a page on a screen |
| Light at night | faint warm white | green, uneven | amber, orange or green | one colour for all | one colour, every key | white with one accent |

## Before the game's cars are redrawn

Each chapter ends with a plan for the cars of its decade. These things go beyond the drawing of a body:

- **Hot hatch and rally car shrink to true size.** They are about an eighth too large today. Their lengths and widths in `js/cars.js` do not match today's bodies either. Wheelbase, track, tyres, final drive, `yawIndex` and `wheelI` change with the size, so the cars will drive a little differently. Tune them with `test/validate.js`. The cabins are laid out again round the driver, not shrunk.
- **Muscle car**: the wheels stand too far inside the body. The plan asks for a track of 1.60 m in place of 1.52.
- **Supercar**: 3.6 cm lower, and both axles sit 5.5 cm closer to the nose. The distance between them stays.
- **Roadster**: the visible rim shrinks from 0.216 to 0.192 m in radius.
- **City car**: the body has a steel roof, but the sound of its cabin is worked out for canvas. Steel suits the plan. Changing it makes the cabin sound harder.
- **Drift coupe and grand tourer** keep their figures.
- **Hidden labels.** The short names of the cars in the code, in file names and in saved records should become plain words, such as `hatch` or `roadster`. Records that players have saved must survive that.

The movement of the cars still comes only from the physics. New figures go into it, and nothing is added on top.

## The drawings

They are made by short Python scripts without extra packages. `python3 drawings/1980s.py` draws the pictures of that chapter again, and `drawings/pen.py` is the pen they all share. Cars are drawn in metres, so an outline from a script is also a plan for a body.
