# Product

> Written from the owner's brief ("1980s Disney animation portfolio that screams I want to make robots that bring smiles to people's faces") without an interview. Lines marked *(assumed)* are inferences; correct them freely.

## What it is
A one-page personal portfolio for a robotics engineer working on legged robots: hardware, whole-body control, and learned locomotion policies.

## Who it's for
- Labs, robotics startups, and recruiters deciding whether to talk to the owner *(assumed)*.
- Fellow builders who arrive from GitHub *(assumed)*.

## What a visitor should leave with
1. This person builds robots meant to delight people, not just to perform.
2. They have shipped real work across the stack: a physical 13 kg quadruped, a cross-morphology RL policy, and whole-body control for a 28-DOF centaur.
3. How to reach them (GitHub today; more channels to be added by the owner).

## Voice
Maximalist 1930s vaudeville playbill, in greyscale: loud, cluttered, cursive, exclamation marks welcome. Technical facts are still stated exactly as supplied; the noise goes in the stickers, never in the claims.

## Animation rule (from the owner)
Character animation comes from open-source projects, not hand-animated here: The Rubber Hose Revue (MIT) and Rubber Hose UI (MIT), vendored under assets/vendor/.

## Supplied truth (do not invent beyond this)
- **Byte01:** quadruped, AK60 motors with custom gearboxes, 13 kg, holonomic motion across a plane.
- **OnePolicy:** one velocity-tracking locomotion policy trained on 4,096 procedurally generated quadrupeds (1/4x–4x Go2 scale) with PPO on MuJoCo-Warp; runs zero-shot on Unitree Go2/Go1/A1, Spot, ANYmal, Barkour. github.com/Xygarde69/OnePolicy
- **Robotic Centaur WBC:** whole-body control and manipulation for a custom centaur morphology, 28 DOF. github.com/Xygarde69/Robotic_centaur_WBC

- **Next Tech Lab:** member; QS award-winning, student-run research lab; research on animatronics and characters that make people smile.
- **SRM Team Robocon:** member of SRM's ABU Robocon team; All India Rank 8.

## Surface
- `index.html`: mode **Experience** (portfolio).

## Film clips
Short loops from Steamboat Willie (1928), Plane Crazy (1928) and The Skeleton Dance (1929), public domain in the US (also in India: films are protected 60 years from publication), from Wikimedia Commons, in assets/reels/. Still under copyright in the EU/UK (life of the authors + 70 years). Never use Disney logos, title cards or branding; keep the not-affiliated note in the footer.
