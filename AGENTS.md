# Notes for agents

[README.md](README.md) says what is where, how to run the game and how to check it.

- All car movement comes from the physics. Never fake motion.
- `js/cardata.js`, `js/peopledata.js` and `js/grounddata.js` are generated. Change the scripts in `tools/`, not the files.
- To look at or change the spectators' bodies and poses, use `node tools/people/studio.js` (`--help` lists what it does). Then run `node test/people.js`.
- After changing game files, run `node tools/sizes.js`, or the checks on GitHub fail. It also renews the version that the game shows.

## Skills

- Making or changing a car's body, windows, lamps, wheels or cabin: read [.claude/skills/car-models/SKILL.md](.claude/skills/car-models/SKILL.md) first. It leads to [the car designer's guide](docs/car-design/README.md), which covers each decade.
