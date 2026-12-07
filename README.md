# A garden from summer to Christmas Eve

Day 7 of [Advent of AI Slop](https://advent-of-slop.quesma.com/day/7/), "Seasonal foliage".

A garden drawn on one canvas. The scroll position is the date, from 25 August to 24 December: the trees turn and
drop their leaves, the sun sinks and sets, the snow comes. Scrolling back up turns the year back.

Things that happen on the way down:

- late summer: butterflies, flowers, pumpkins swelling on the vine
- September: gossamer threads (babie lato), a birthday party with music on the 21st, the first day of autumn,
  wild geese leaving
- October: the golden Polish autumn, mushrooms, a hedgehog
- 31 October: Halloween, with carved pumpkins, bats and a ghost; afterwards the pumpkins rot away
- 1 November: All Saints' Day candles
- 11 November: Polish Independence Day, with the flag out and white and red fireworks
- November rain and fog
- 26 November: Thanksgiving, with a turkey and a pie cooling on the bench
- December: first snow, St Nicholas crossing the moon on the 6th, a snowman, lights on the spruce
- 24 December: Wigilia and the first star

On the holidays the people of the house can be seen through its windows: in costume on Halloween, at the
Thanksgiving table, watching for St Nicholas, and singing by the tree on Christmas Eve.

Add `?d=67` to the address to open on a given day (0 is 25 August, 121 is 24 December).

## Sources

None. Everything is drawn by the code in `src/`; there are no pictures, recordings, fonts or data from elsewhere.
The party music is a short disco-funk groove of our own, synthesised in the browser with the Web Audio API
(`src/audio.ts`). It plays only on 21 September, and only after a click, tap or key press, as browsers require.

## How it was made

- Model: Claude Fable 5.2
- Agent: Claude Code
- Tokens: not recorded

## Running it

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```
