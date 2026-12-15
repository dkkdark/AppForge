# Books and field exercises

Choose a question before opening a source. The nine books and seven supporting readings below have different access conditions. Publisher outlines identify topics. Use an accessible chapter, official documentation or direct observation to establish details. The exercises are original AppForge applications. No paid book text is bundled.

Run `reading-list books` through forge.js for books only. Use `reading-list systems`, `reading-list levels` or `reading-list interface` to select by topic. A reading ID such as `flow` returns just that item. [Machine-readable catalogue](reading-list.json).

## From a rule to a level

For each design, choose one systems exercise and one levels exercise. Inspect their links and record the actual scope of access. Keep the primary game study and a level source in the inquiry. A selected chapter can serve as the level source. Reuse readings where useful. Each direction needs its own question and its own primary game study.

**Example hypothesis.** A stamina upgrade makes an exposed shortcut viable. Sketch a fork between a long sheltered route and a short exposed one. With a travel speed of four units per second and two seconds of uninterrupted sprint, a nine-unit crossing exceeds the initial eight-unit range. Adding half a second raises the range to ten units. These are proposed values. Compare a player who spent stamina earlier and one who saved it. A useful counterexample is an approach that lets both players cross with no tradeoff.

**Before selection**, draw the decision, the visible cost and the recovery route. **After selection**, measure both approaches in the chosen engine using the same camera and starting position. Record the observed range, collision margin, repeatability and whether the slower route retains a benefit. If this is a puzzle or turn-based game, use a move budget, adjacency or information revealed per turn instead. A successful scripted run cannot establish player enjoyment.

## Game systems and progression

### [Advanced Game Design: A Systems Approach](https://www.informit.com/store/advanced-game-design-a-systems-approach-9780134667607)

Michael Sellers · Publisher outline, chapter 7 · `loops`

Draw one loop from input to feedback to the next decision. Remove one connection and predict the change in play.

### [Game Mechanics: Advanced Game Design](https://www.informit.com/store/game-mechanics-advanced-game-design-9780132946704)

Ernest Adams and Joris Dormans · Publisher outline, chapters 2, 4 and 5 · `models`

Track what enters, accumulates, converts and leaves. Trace one loss and one success. Look for an unlimited gain or a state with no way back.

### [Game Balance](https://books.google.com/books?id=2Fs1EAAAQBAJ)

Ian Schreiber and Brenda Romero · Book preview, progression curves · `balance`

Compare two upgrades at equal cost early and late. Test whether one dominates across situations. Check recovery after consecutive losses.

### [Rules of Play](https://mitpress.mit.edu/9780262240451/rules-of-play/)

Katie Salen and Eric Zimmerman · Publisher overview of rules, play and culture · `rules`

Give two legal actions the same start. Predict the different incentives and what a player would notice now and next turn.

### [Framework basics](https://machinations.io/docs/framework-basics)

Machinations · Open documentation on resource flows · `economy`

Draw a source, a pool and a sink. Calculate the balance after retry and reward redemption. Test the same reward twice.

## Level design and testing

### [Architectural Approach to Level Design, second edition](https://books.google.com/books/about/Architectural_Approach_to_Level_Design.html?id=PQqWDwAAQBAJ)

Christopher W. Totten · Book preview, space and tutorials · `space`

Use a threshold to change what the player can see. Draw the approach and reveal through the play camera. Test whether the next decision is visible in time.

### [Fundamentals of Game Design, third edition](https://www.informit.com/store/fundamentals-of-game-design-9780321929679)

Ernest Adams · Publisher outline, chapter 16 · `teach`

Separate the first lesson from the test. Remove the prompt when the learned rule returns in a changed setting and predict the likely mistake.

### [The Level Design Book](https://book.leveldesignbook.com/)

The Level Design Book contributors · Open online book in progress · `blockout`

Start with a layout hypothesis. After selection, verify dimensions at play speed in a simple blockout before committing to surface detail.

### [Metrics](https://book.leveldesignbook.com/process/blockout/metrics)

The Level Design Book · Open chapter · `scale`

Relate a gap or turn to movement reach, collision bounds and camera. State a unit. Test a boundary case on each side of the threshold.

### [Flow](https://book.leveldesignbook.com/process/layout/flow)

The Level Design Book · Open chapter · `flow`

Sketch two routes. Compare time, commitment and the cost of turning back. Change one connection and retry from the same start.

### [Wayfinding](https://book.leveldesignbook.com/process/blockout/wayfinding)

The Level Design Book · Open chapter · `navigation`

Identify a landmark visible at a genuine fork. Check the return trip after a camera reversal without relying on a waypoint.

### [Map balance](https://book.leveldesignbook.com/process/combat/balance)

The Level Design Book · Open chapter · `sites`

Swap starting positions and compare time to the same objective and access to recovery. Explain any intentional asymmetry.

### [Pacing](https://book.leveldesignbook.com/process/preproduction/pacing)

The Level Design Book · Open chapter · `pacing`

Mark anticipation, decision, relief and retry on the route. Shorten or move one interval and check whether it helps the next decision.

### [Playtesting](https://book.leveldesignbook.com/process/blockout/playtesting)

The Level Design Book · Open chapter · `test`

Separate the intended route from observed behavior. Log the first hesitation, restart point and help given. Label scripted runs separately.

## Interface design systems

### [Atomic Design](https://atomicdesign.bradfrost.com/chapter-2/)

Brad Frost · Open book, chapter 2 · `ui`

Rebuild a representative screen from the smallest useful parts. Stress the same component in context with long labels and missing content.

### [Design Systems](https://www.smashingmagazine.com/design-systems-book/)

Alla Kholmatova · Publisher outline, chapters 3 through 5 · `patterns`

Separate behavior from visual character. Name one invariant interaction, one perceptual cue and a deliberate exception. Check them across two screens.

## Evidence and limits

Keep research notes and conclusions in English. Separate source statements, your interpretation and tested outcomes. A broken or inaccessible source is a reason to choose another reading in the same topic. Never claim access to chapters you could not inspect. See [the play protocol](play.md) for gameplay evidence and [the interface exercises](guide.md) for visual review.
