# Counting what people do in the lenses

The lenses send nothing to anybody. There is no measurement code, no address of a counting service and no cookie in this
repository. Somebody who copies the lenses to their own site gets them like that.

A lens does say on its own page what somebody did. It raises an event called `open-futures`, and a site that hosts the
lenses can listen to it and count:

```js
document.addEventListener("open-futures", (e) => {
  // for example: "lens_step", { lens: "futures-wheel", step: "1. drop", step_number: 1, ... }
  console.log(e.detail.name, e.detail.values);
});
```

If nobody listens, nothing happens. Listen before the code of the lens runs, with a plain script in the head. Whoever counts
has to follow the privacy rules of their own country, and has to say so on their own site. With
`<link rel="privacy-policy" href="...">` in the head, the guide of every lens links to that page.

The code is in `site/shared/count.ts`. Change this page and the code together.

## The events

Each one has `lens` (the folder, or `index`), `lens_language` (English or Portuguese) and `lens_view` (picture or text).

| Event               | When                                                                | What it adds                                             |
| ------------------- | ------------------------------------------------------------------- | -------------------------------------------------------- |
| `lens_open`         | The picture is on the page, or the text if there can't be a picture | `came`: the index, a lens, this site, elsewhere          |
| `lens_step`         | Each new thing that somebody reaches, once in a visit               | `step`: what kind of thing. `step_number`: how many now  |
| `lens_complete`     | Somebody has seen what the lens is about, once in a visit           |                                                          |
| `lens_signal_click` | A link to the signals, or to one signal, is followed                |                                                          |
| `lens_option`       | Something next to the picture is used                               | `option`: text, English, Portuguese, guide, sound, print |

| Lens               | The values of `step`                                                                 | Complete                                          |
| ------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `futures-wheel`    | 1. drop, 2. first ring, 3. second ring, 4. third ring, 5. meeting                    | Two drops met                                     |
| `futures-cone`     | 1. light moved, 2. future: light, 3. future: edge, 4. light off, 5. future: dark     | A future in the dark was read                     |
| `backcasting`      | 1. future, 2. lamp, 3. warning, 4. today                                             | Somebody came to today                            |
| `futures-triangle` | 1. rope, 2. ring                                                                     | Three ropes were read, and the ring was pulled    |
| `three-horizons`   | 1. light read, 2. second horizon, 3. third horizon                                   | The third horizon was reached                     |
| `causal-layers`    | 1. surface, 2. systems, 3. ways of seeing, 4. story, 5. other story, 6. new headline | The headline was seen again, with the other story |

- The numbers in `step` only keep a report in order. Nobody has to follow that order.
- Reading everything as text takes no step. `lens_option` says that somebody chose the text.
- A link straight to one drop or one future opens it, so that counts as a step too.
- `came` comes from the page before. Another site is only "elsewhere".

## What is never told

- **Which future somebody wants,** in the cone. Not even that they chose one. The lens says "This page forgets your choice".
- **Which step somebody looks out for,** in backcasting. Not even that they chose one. The lens says "We don't save what you
  choose".
- **Where somebody left the ring,** in the triangle. Only that they pulled it.
- Which drop, future, road, question, rope, light or headline it was. Only what kind of thing.
- Anything about the person. No id, no name, and nothing typed: there is nothing to type in.

A new promise in the words of a lens comes first, and the counting follows it. A lens that lets somebody choose something for
themselves gets no event for that choice.

## A new lens

Add its folder to the list in `site/shared/count.ts`, with its steps and what makes it complete. Call `reached()` in the one
function that changes the view. A test fails if the folder is missing. The opening, the options at the top and the links to
the signals are counted without any code.
