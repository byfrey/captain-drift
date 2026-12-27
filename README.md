# Captain Drift

A space game in your browser. Fly yourself, or train a captain who flies for you.

**Play: https://byfrey.github.io/captain-drift/**

![A fight in the asteroid field](docs/game.png)

## Modes

- **Quick game:** 15 stages, 3 bosses. Points fill a bar, a full bar lets you pick one of three upgrades.
- **Story:** 25 missions, 5 bosses. Missions pay scrap, and the upgrades you buy with it stay.
- **Train your captain:** he flies for a minute, you give him three tips: dodge more, aim better, attack more. Then he flies the same course again and you see what changed.
- **Screensaver:** lean back, an expert flies.

There are three difficulties. Nightmare opens after a win on Hard.

## Controls

| Key                    | What it does                             |
| ---------------------- | ---------------------------------------- |
| W, S or up, down       | Gas, brake and reverse                   |
| A, D or left, right    | Turn, also while you fly forward or back |
| Space or a mouse click | Fire straight ahead                      |
| 1 to 3, R              | Pick an upgrade, reroll                  |
| 1 to 7                 | Give your captain a tip while he flies   |
| P, Escape              | Pause, leave                             |

Your progress stays in your browser. There is no account, no tracking and no server.

## How the captain thinks

He has the same controls as you: steer, gas, brake, fire ahead. Several times a second he looks at 21 short routes and rates each one: danger, distance to the target, distance to the edge, restlessness and pickups. Seven numbers between 0 and 1 say how much each reason counts, how well he aims and when he fires. A tip moves these numbers. If you show him how to fly, he moves them until your own choices become the likeliest ones.

There is no machine learning library in here. It all fits in [`src/engine/captain.ts`](src/engine/captain.ts).

## Run it yourself

You need Node 22 or newer.

```bash
npm install
npm run dev
```

`npm run check` runs formatting, types and tests. `npm run build` writes the finished page to `dist/`.

## Code

- `src/engine`: rules, levels, upgrades and the captain. No browser needed, so the tests fly real games. The same seed always gives the same flight.
- `src/ui`: drawing on a canvas, menus and input. No framework and no image files.

## License

[MIT](LICENSE)
