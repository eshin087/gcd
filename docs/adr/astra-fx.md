## ADR-astra-fx — Draw the outcome after the game resolves it (2026-12-13)

**Context.** An active sword swing can still land on its last sample. A parry can be drawn at a corrected
crossing. Several simulation steps may pass before the next frame, and a projectile slot can already
belong to another shot by then. Predicting any of those outcomes from the pose can mislead the player.

**Decision.** The web preview `?astraFx=1` adds a visual observer, `game.fx.astra`. The usual look is the
default. It reads existing events and the final drawing points in PlayerFx. The miss check follows the
last overlapping sword and world tests. A chipped floor does not count as a hit on an opponent. A stopped
blade, an execution and a ground slam cannot trigger the miss. Clean thrust entries, chip ticks and the
small deflections of bullets keep their own effects. The light chain's fifth heavy strike gets the
finisher accent. Breaks use the target's lock point. A slam, break, finisher or low blast burst can
lift material sampled from the arena's footstep surface.

The Skybreak Ring's blast windups follow the real fist or the midpoint of both hands. Golden Rain and
Raining Suns follow the next hand in the live sequence. Only a successful launch draws a release.
The outgoing shot keeps its simulated height, including the fixed height for grounded shots. A fan
shares its release at the palm. Each trail samples the shot on its actual substeps, including the
return path. On burst, the last position sheds falling sparks. An uncued fizzle keeps its quiet exit.
The observer leaves Xin Yi's projectiles and Heaven's Lantern alone.

At 30 Hz the fire field can age two simulation steps together, longer than the one-and-a-half steps
of the last blast drawing. Omit the one-frame body on intermediate steps. The drifting motes and the
shot still advance. On the final step, if the drawing would expire, give it just enough life to remain
outside the last sixth that fades during the pending update. Restore the shared lifetime before drawing
anything else. At 55% fire-field occupancy, Tian Lei's Sun halves its disc and ring samples and skips
the floor glow and winding strands. Its bright centre, outside radius and straight stroke remain.
The cue clock and collision checks keep their original timing.

Shen Hui's thrown qi has the same split-step problem in Ash Crescent, Ember Fan, Storm of Ash and
the ranged endings of Chasing Rain and Parting Wind. Each steel edge and its glint use static marks
in the existing fire pool. A mark prints at full heat on the next field update and retires on the
following positive step. A pause holds it. Only the final simulation step submits marks. A glint
triggered earlier in the frame opens at full size at its original flash point. It keeps its age,
expiry and shape, including the final blue star in Storm of Ash. Each blade follows its own final
simulated position. No cue is added for a hero standing between shots. Both previews retain these
marks. Close cuts, other duelists, lights and flares keep their existing drawing path.

When the fire pool is full, those marks can replace individual fire or smoke samples at or below
0.005 heat, a tenth of the print threshold, that will stay that faint or fade. Fresh samples use
their starting heat and older ones use the previous upload. A single cursor checks each slot at
most once between field updates. Steel, void, overlay cues, warming samples and other static marks
keep their slots. With no eligible sample, the pool still rejects the new mark. Very faint samples
can add up, so a crowded patch of background fire or smoke can thin out.

**Consequences.** No new timing signal, renderer pass, mesh, sound, camera impulse or gameplay event.
The game continues to draw its dangerous edges and cues. Only added particles compete for the preview
budget. It keeps eight pending bursts and the last 48 path samples, draws once per displayed frame
before the pools advance and ages particles on the existing FX clock. At most 40 letters are added per
frame, or 16 with `astraFxReduced=1`, LOW quality, the lite world, a frame of at least 40 ms or more than
eight shot samples. Ground detail goes first. At 80% additive occupancy only defensive accents remain.
At 90% occupancy the preview stops writing to that pool. The particles share the renderer's cosmetic
glyph stream. Later decorative glyphs can differ between takes. The simulation's random stream stays
untouched. The preview needs a visual decision before any default changes.
