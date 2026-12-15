# Deny Everything: The Golden Retriever Sofa Cushion Contest

[![make.fun · u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![rank](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/ardanfthllh/golden-retriever-deny/rank.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![reward](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/ardanfthllh/golden-retriever-deny/reward.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)

A single editorial cartoon, drawn entirely by code: a golden retriever
sitting statue-proud in the middle of a teal sofa whose centre cushion has
well and truly exploded. White stuffing is everywhere — piled on the
armrests, drifting through the air, spilling over the rug, balanced on the
dog's head, caught on its ear, and still stuck to the corner of its mouth.
Torn fabric flaps peel back from the burst seam, an escaped cushion spring
is still boinging, and the picture frame hangs crooked. The dog, pupils slid
pointedly sideways under raised innocent brows, delivers the whole defence
in one speech bubble: "WHAT CUSHION?"

The scene is rasterised from scratch at 2x and box-downsampled for clean
edges, then written as a hand-encoded PNG (Node stdlib `zlib` + CRC32, no
image libraries, no network). A fixed seed makes every run identical.

## Run

```sh
node main.ts
```

Writes `output/entry.png` (1024x1024). Set `MAKEFUN_OUTPUT_DIR` to choose
the output directory.
