# CuePatch

Two lighting fixtures occupy four slots each. Can a guest rig share the house patch? With the [sample plan](show.json), a fade on the house desk would drive the guest's red channel.

| Fixture on universe 1 | 101 | 102 | 103 | 104 |
| --- | --- | --- | --- | --- |
| [House · Ember Wash](profiles/ember.json) | **level** | red | green | blue |
| [Guest · Glow Wash](profiles/glow.json) | **red** | green | blue | level |

CuePatch checks a patch sheet offline against a pinned Knolo image. It reports the conflicting pair, inclusive span and the two roles at the first shared address. These are original, fictional training profiles. The checker has no connection to lighting hardware.

## Try it

From this directory with Node.js 24 (tested on 24.13.0) and npm, install once. All checks then run locally.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
```

The last command verifies five receipts and checks all 11 [example plans](examples.json). Expected blocks and holds count as passing examples. To inspect one patch and look for a move for fixture `guest`, run

```sh
node verify.mjs show.json guest
```

Expect **BLOCK**, slots 101–104, roles `level` and `red`, suggested start **97**, exit code **2**. Both 97 and 105 are four slots away. The lower address wins ties. Set the guest start to 97 in a copy of the plan and rerun with that file to get **CLEAR** (exit 0). A failed integrity check stops execution (exit 1).

## Check your own sheet

Pass a JSON array like [show.json](show.json). Each row needs a unique string `id`, a `profile` key from the [cards](profiles), a positive integer `universe` and an integer `start`. Slots run from 1 through 512 in each universe. The reserved slot in [Ember Scene](profiles/scene.json) counts.

- **CLEAR** means every span fits and any overlap meets the [desk policy](profiles/desk.json). Sharing requires the same nonempty `link` label, profile and start.
- **BLOCK** marks an out-of-bounds fixture or conflicting spans. A suggestion is available only if moving the specified unlinked fixture alone clears the entire sheet. No file is edited.
- **HOLD** flags inputs such as an unknown profile or duplicate ID. Correct them before relying on the result.

## Reproduce the evidence

[build.mjs](build.mjs) runs `knolo build` on the five cards, checks each V4 block against its source and wraps those blocks in a V5 image with a read/query-only policy. Verification rebuilds in memory from the intermediate V4 pack, compares the image bytes and both [pins](pack/pins.json), and mounts [desk.v5](pack/desk.v5) with `@knolo/mcp` over local stdio.

```text
sha256     7aefcdf5c072d9ea0778f735f6a02d7a9b6a6d619706c40cae18564e70521a71
stateRoot  sha256-016c049185a08acdc2861acdbe0590b7621e55d6bb474ff3b757dc7a12ed7e00
```

For each key, [the verifier](evidence.mjs) compares the recorded search to a fresh single hit, checks the object ID and roots, then reads the full card via `knolo_get`. Those retrieved cards drive the checker. Compare one [redacted bundle](evidence/emberwash.json) with the [complete CLI outputs](evidence/outputs.json) using

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/emberwash.json --pack pack/desk.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/emberwash.json --pack pack/desk.v5
```

A receipt checks query integrity against the pack. It cannot establish that a fixture description is accurate or that a physical installation is safe. Compare the pins with an independently retained copy when checking provenance.

To adapt the pack, edit the cards in a scratch copy, keep each key unique in search, and run `npm run build`, `npm run capture`, then `npm run verify`. Capture uses `knolo receipt export --redact` and replaces the evidence with fresh IDs and timestamps. Local audit data stays under `.run/`.

## License and authorship

[Apache-2.0](LICENSE) covers the original cards, pack, examples and code. Human entrant **binhdt81** takes responsibility for this [Knolo Challenge Lane 3 entry](https://github.com/HiveForensics-AI/knolo-core/issues/294). An AI agent (OpenAI Codex) produced and tested the submission.
