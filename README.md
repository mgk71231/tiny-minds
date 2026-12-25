# tiny minds

**This AI has 24 brain cells. Remove two and it forgets what a 7 is.**

### [Play it now](https://mgk71231.github.io/tiny-minds/) (nothing to install)

[![Two cells are cut out of a small neural network and it stops recognising the number 7](assets/demo.gif)](https://mgk71231.github.io/tiny-minds/)

Four games with AIs small enough to understand, break and beat. Plain JavaScript, no dependencies, no server, no API key.

| | |
|---|---|
| **[Operate](https://mgk71231.github.io/tiny-minds/)** | Cut cells out of a real neural network until it forgets one number and keeps the rest. Every result is a link. |
| **[Teach](https://mgk71231.github.io/tiny-minds/teach.html)** | Invent three symbols, draw each three times. A network trains on them in your browser, then you give it an exam. |
| **[Breed](https://mgk71231.github.io/tiny-minds/breed.html)** | Start with springs that fall over, evolve something that sprints, and send it to a friend to race. The whole animal fits in the URL. |
| **[Outsmart](https://mgk71231.github.io/tiny-minds/predict.html)** | Press left or right as randomly as you can. The guess is sealed before you press. |

## What we found while cutting it open

The network has 4,978 numbers in it. It reads 94.4% of the 500 test digits shown in the page, and 92.3% of all 1,500 digits it never trained on.

- **9 hangs by a thread.** Removing one particular cell drops it from 92% to 10%. The same cut takes 8 from 88% to 32%, while the other eight digits still average 94.5%.
- **5 is the hardest to erase.** It takes three cuts. Every other digit goes in one or two.
- **One cell does almost nothing.** Take out cell 21 and overall accuracy moves by less than one point.

"Forgets" means the AI reads at most 20% of that digit correctly while the other nine still average at least 75%. The fewest-cuts numbers come from trying every combination, and the test suite tries them all again. They describe this one trained network, not neural networks in general.

## Take the parts

Each AI is one file with no dependencies. Copy it into your own project.

```js
import { Oracle } from './core/oracle.js';
const o = new Oracle();
o.guess;        // 'L' or 'R', decided before you press
o.press('R');   // { hit: true, guess: 'R' }
```

```js
import { Learner } from './core/learner.js';
const s = new Learner(3);                          // three kinds of drawing
for (let i = 0; i < 170; i++) s.step(examples);    // [{ x: Float32Array(196), y: 0 }, ...]
s.predict(drawing);                                // [0.02, 0.95, 0.03]
```

| File | What it does |
|---|---|
| `core/net.js` | Runs a network with any set of cells removed |
| `core/learner.js` | Learns new drawings from a few examples |
| `core/walkers.js` | Physics, evolution and creatures that fit in a link |
| `core/oracle.js` | Predicts left or right from habits |

## Run it yourself

```sh
npm start    # then open http://localhost:8000
npm test     # needs Node 20 or newer, installs nothing
```

To retrain the brain, see the note at the top of `train/train.py`.

## Good first contributions

- A digit you can erase with an unusually pretty cut: open an issue with the link.
- The fastest creature you can breed: post its link.
- A strategy that keeps the Oracle under 45% over many games.
- A fifth tiny mind.

## Standing on

- The left/right game is [Scott Aaronson's](https://scottaaronson.blog/?cat=4) idea; [elsehow/aaronson-oracle](https://github.com/elsehow/aaronson-oracle) is the well-known web version.
- Teaching a classifier in the browser was made popular by Google's [Teachable Machine](https://teachablemachine.withgoogle.com).
- Evolving walkers go back to Karl Sims' [Evolving Virtual Creatures](https://course.ccs.neu.edu/cs5100f12/resources/reading/sims_creatures.pdf).
- Digits are from MNIST, by way of [cazala/mnist](https://github.com/cazala/mnist).
- Fonts are Bagel Fat One and Atkinson Hyperlegible Next, both under the SIL Open Font License.

Built with Claude. Code is [MIT](LICENSE).
