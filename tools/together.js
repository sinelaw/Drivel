/* Not part of the game: it is only read, by tools/types.js. Each file in js/ is checked by itself, which can't tell whether what one asks of another is there.
   Here the real cars get built, driven and steered, so a figure that physics.js or hands.js wants and cars.js doesn't have is found too. */
(function (root) {
  const CARS = root.CARS || require('../js/cars.js'), { Car } = root.Phys || require('../js/physics.js'), Hands = root.Hands || require('../js/hands.js');
  const flat = (x, y, slot, out, z) => { out.z = 0; out.nx = 0; out.ny = 0; out.nz = 1; out.mu = 1; out.crr = 0.012; out.surf = 0; out.rib = false; };
  function drive(dt) {
    for (const spec of CARS) {
      const car = new Car(spec, flat), hands = new Hands(); car.reset(0, 0, 0); car.film = (x, y) => 1; car.sea = { t: 0, level: (x, y, depth, t) => -3 };
      hands.take(car); hands.press(1, dt, 0, car); hands.steer(car, 0.5, dt, true); car.shift(2); car.rescue(dt); car.step(dt); car.hull.restore(car.hull.keep());
    }
  }
  if (typeof module !== 'undefined') module.exports = { drive };
})(typeof window !== 'undefined' ? window : globalThis);
