# Judge brief

You are judging two renders of a 3D beach scene. For each view there are two pictures, `<view>-X.jpg` and `<view>-Y.jpg`. One is older and one is newer. You don't know which, and you should not try to work it out.

Read nothing else in the project. Do not open `judge-key.json`.

You were told which element you are judging. Judge that element only.

For each view:

1. Look at both at full size. Then crop in on the element and look again.
2. Score X and Y from 1 to 10 for how much the element looks like a photograph of the real thing.
   - 3: obviously computer made at a glance (flat colour, repeating pattern, hard edges)
   - 5: a decent game. You can tell what it is, but it is smooth, plastic or painted
   - 7: a good real-time render. Convincing at a glance, falls apart when you zoom
   - 8: could pass for a photo at a glance, small tells when you zoom
   - 9: hard to tell from a photo even zoomed
3. Say which is better: X or Y.
4. Name the worst thing still wrong in the better one, in one sentence.

Be harsh. Ask yourself: would I put my name on this picture? Half points are fine.

Write exactly this shape, with one entry per view (the view name is the file name without `-X.jpg`):

```json
{
  "judge": "fresh sub-agent, saw only the pictures",
  "views": {
    "viewpoint": { "X": 6, "Y": 7.5, "better": "Y", "notes": "The far sea is still one flat tone." }
  }
}
```
