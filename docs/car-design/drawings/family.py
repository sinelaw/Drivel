"""The eight cars of the game on one sheet and to one scale, taken from the drawings of the decades. python3 family.py draws it again."""
import importlib
from pen import *


def family():
    S = Sheet('family', 1200, 1130, "The game's eight cars from the side as this book plans them, to one scale, from the sixties to the twenty-tens"); k = 108
    m = {y: importlib.import_module(y) for y in ('1960s', '1970s', '1980s', '1990s', '2000s', '2010s')}
    cars = (('1960s', 'Roadster', '3.92 × 1.24 m', 3.92, m['1960s'].roadster), ('1960s', 'City car', '2.97 × 1.33 m', 2.97, m['1960s'].city),
            ('1970s', 'Muscle car', '5.01 × 1.34 m', 5.01, m['1970s'].muscle), ('1970s', 'Rally car', '3.92 × 1.12 m', 3.92, m['1970s'].wedge),
            ('1980s', 'Hot hatch', '3.86 × 1.39 m', 3.86, m['1980s'].hatch), ('1990s', 'Drift coupe', '4.45 × 1.27 m', 4.445, lambda v: m['1990s'].coupe(v, '#1f6f6b', True)),
            ('2000s', 'Grand tourer', '4.70 × 1.36 m', 4.70, m['2000s'].gt), ('2010s', 'Supercar', '4.54 × 1.16 m', 4.543, m['2010s'].supercar))
    for i, (when, name, size, L, draw) in enumerate(cars):
        x, y = 35 + 600 * (i % 2), 240 + 275 * (i // 2); v = View(S, x, y, k); v.ground(-.1, 5.15); v.shade(.1, L - .1); draw(v)
        S.text(x, y - 185, f'{when}: {name}', 23, INK, 'start', True); S.text(x + 545, y - 185, size, 19, SOFT, 'end')
    S.save()


if __name__ == '__main__': family()
