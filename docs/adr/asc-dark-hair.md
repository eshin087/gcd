## ADR-asc-dark-hair — Tian Lei's hair stays dark in forms 2 - 3 (2026-12-01)

- **Context:** a likeness review before the game is sold found Tian Lei stacking the signature marks of one outside
  character. The owner asked for the smallest change per boss, no revamp. His mark here was the hair: it rose and
  turned gold in forms 2 and 3 (`?ascHair=b`, ADR-155). His body, the ember gi, the three forms, the aura, the beams,
  the orbs, the ring and every move stay as they are.
- **Decision:** three graded options on the same switch, shown as stills and as synced before / after films (the game
  camera and close, real speed and 0.4x): `c` the risen shape of b in form 1's dark material (`M.shirt`); `d` the same
  on the hair's own material, dark, its edges lit gold by the aura (look.js `DARK_RIM`); `e` c without form 3's lock
  over the brow. The owner picked **c** (`PICKED.ascHair`). The three forms still read apart at the game camera without
  the gold: no aura in form 1, the gold flame in form 2, the gold flame on form 3's grey storm, so no option needed a
  stronger aura or eye light.
- **Consequences:** no mesh is added or removed (the risen hair only changes material), so the seeded tests' draws and
  the cost budget are unchanged. Under c the `hair` / `hairTip` instances are unused on the default outfit; the h
  homage outfit (the same hair function) goes dark too, g and v keep their gold. b, a, 0, d and e stay behind
  `?ascHair=` (Lab LOOKS). asc `herolike` checks the three options and the pick; its outfit checks count the forms
  2 - 3 hair on either material. From the same review, the owner picked new names (three each were proposed): the form-2
  line SUNFIRE ASCENSION and the form-3 vanish-and-beam move Thousand-Li Tide (its id `thousandTide`); the history
  files keep the old names as written then.
