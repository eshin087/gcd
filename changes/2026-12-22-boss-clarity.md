- **Bosses face a gcd who runs at them, and move cleaner** (2026-12-22, ADR-face-the-hero, ADR-limb-memory, ADR-straight-punch,
  ADR-311). *Fixed:* bosses that turned their back on a gcd who runs straight at them (before 47 % of the blows in a whole fight, now
  none; `?face=0` as before); limbs of the nine duelists that crossed up to 1.3 m in one frame (150 -> 81 such jumps) and feet that were
  drawn over the ground (`?limbs=0`); Tian Lei's Snap Jab that flew as a hook and Wen Yao's Fox Bite that landed with a folded arm
  (`?straight=0`); Shen Hui's and Varr Nihil's empty hand that stood off the forearm and went into the ribs (`?freeWrist=0`).

## What's new
- Bosses no longer turn their back on you when you run straight at them. A parry on the run now meets the blow.
- Cleaner boss moves: far fewer arms and legs that jump, and feet that slide less.
- Two punches, Tian Lei's Snap Jab and Wen Yao's Fox Bite, fly straight.
- Shen Hui and Varr Nihil hold their empty hand like a hand.
