# Brewing Bad (`[Br]ewing [Ba]d`) — Master Implementation Plan & Agent Blueprint

> **Slogan:** *"Pure roasts. Bad intentions."*  
> **Studio:** BoostedByCaffeine Studios (`@boosted_by_caffeine_studios`)  
> **Genre:** First-Person 3D Chemistry-Barista & Turf-War Simulation (Three.js + Vite + Vanilla JS)  
> **Architecture Strategy:** Clean repository using **Selective Module Extraction** from *Klasik 3D*, structured into a **4-Part Expansion Model (2 Stages per Part)** with strict WebGL performance budgets, a **4-Layer Anti-Void Horizon System**, a **Zero-CDN Native-DPI HTML5/SVG HUD & UI Stack** (Phosphor Duotone + 6 Custom SVGs, zero emojis), and a **Native-DPI Pop-Up Dialogue Engine**.

---

## 1. The 4-Part Expansion Strategy & Player Lifecycle

Splitting *Brewing Bad* into **four compact 2-stage expansions** isolates each major engineering layer so solo playtesting and AI coding sessions stay focused, prevent token burn, and eliminate bug fatigue.

| Release | Expansion Title | Stages & Competitors | Core Systems Introduced | Relative Complexity |
| :--- | :--- | :--- | :--- | :--- |
| **Part 1 (`v1.0`)** | **The Desert Hustle** *(Core Launch)* | **1.** To'hajiilee Desert (*Krazy-Bake*)<br>**2.** The Junkyard (*Tuco Salamancafe*) | 3D 1986 Bounder RV, 4-Layer Anti-Void Horizon (`WorldComposer`), Native-DPI HUD, Phosphor Duotone + 6 Custom SVGs, Split-Pane Turf Map Preview, RV Pantry Drawer, `UIManager`, DOM Dialogue (`DialogueManager`), Bunsen boiler, Pipette titration, Blue Crema shader, Purity & Turf math, Tuco Cut-In Taste Test & Lowrider Waves, `EventDirector`, **Shift 1 Tutorial**, **Blue Jar Dev Menu**, **Jolz & Duminiki**, **Pixelilo & Lilo 3D**, Graphics Presets, Part 1 Credits & Freeplay. | $1.3\times$ *Klasik 3D* |
| **Part 2 (`v1.2`)** | **Cartel Retaliation** *(Heat & Ambush)* | **3.** The South Valley (*Tio Salaman-café*)<br>**4.** Superstore Parking Lot (*Salamancafe Twins*) | Persistent **DEA Heat** & **ASAC Hank Brew-der** Spot Checks, **Floorboard Stash** (`EXPOSED`/`STASHED`), **Tio's Bell Rush**, **Jane Margo-latte** visit, **Burner Phone** `"1 MINUTE"` warning, **Twins Silent Icon-Only Dual Orders** ($5\text{ s}$ sync window & Silver Tamper-Axe). | $1.9\times$ *Klasik 3D* |
| **Part 3 (`v1.4`)** | **The Corporate Empire** *(Law & Logistics)* | **5.** Courthouse Plaza (*Howeird Hamlin / BBM*)<br>**6.** Industrial Laundry (*Gus Frappé & Gale*) | **Fixer Shop** (**Saul Brewman**, **Mike Ermanroast** `AUTO` restock, **Huell Bean-ineaux**), **Skyler Roast's A1A Car Wash** cash laundering & Burner Phone checks, BBM intern poaching, Gus perfectionist AI, **Gale's** $96.0\%$ critique event. | $2.5\times$ *Klasik 3D* |
| **Part 4 (`v1.6`)** | **The Final Brew** *(Endgame & Endless)* | **7.** The Desert Compound (*Uncle Jack, Todd, Lydia*)<br>**8.** Underground Superlab (*Endless Mode*) | **Todd's** $85.0\%$ Purity Floor, **Uncle Jack's** Compound Shakedowns & **Remote Espresso Turret**, **Lydia's** Stevia stress tests & Czech Export crates, Stage 8 Superlab interior swap, **Gale's Automated Vacuum Siphon Rig**, Full Grand Finale Credits. | $3.0\times$ *Klasik 3D* |

### How Each Part Treats Players Who Beat the Current Cap

When a player conquers the final stage of an active release, the game never hits a flat dead end:

1. **Milestone Victory Screen & Cliffhanger Teaser:** Shows a full run summary (Total Cups Brewed, Highest Purity $\%$, Total Cash Earned), rolls a brisk $15\text{ s}$ periodic-table credit card, and delivers an in-universe teaser:
   * *End of Part 1 (`v1.0`):* *"You beat Tuco at the Junkyard. Word just crossed the border—Tio and the Twins are on their way. **Part 2: Cartel Retaliation — Coming Soon.** Your cash, unlocks, and save file carry over."*
   * *End of Part 2 (`v1.2`):* *"You survived the Twins. Now the suits at Courthouse Plaza and Los Café Hermanos want a piece of your blue formula. **Part 3: The Corporate Empire — Coming Soon.**"*
   * *End of Part 3 (`v1.4`):* *"Gus Frappé is out of business. One last crew in the desert is copying your blue crema—badly. **Part 4: The Final Brew — Coming Soon.**"*
2. **Locked Future Turf Nodes:** The Turf Map always renders the next expansion's two territories as frosted silhouette nodes stamped `COMING IN PART 2 — v1.2` / `v1.4` / `v1.6`.
3. **Seamless Freeplay Mode:** Clicking **`CONTINUE BREWING (FREEPLAY)`** drops players back into unlocked stages indefinitely to hunt secret Easter-egg cats (**Pixelilo** & **Lilo 3D**), chain $99.1\%$ streaks, unlock all companions, and stockpile cash for the next update.
4. **Forward-Compatible Save File (`v1` $\rightarrow$ `v4`):** Part 1's `SaveManager.js` ships with `saveVersion: 1` and pre-reserved keys (`deaHeat`, `hasCarWash`, `hasHuell`, `hasEspressoTurret`, `graphicsPreset`, `hapticsEnabled`, `usedDevTools`) so future updates migrate cleanly without losing progress.

---

## 2. Full Cast, Rivals, Fixers, Companions & Studio Easter Eggs

### Main Cast & Syndicates

| Part | Original Inspiration | *Brewing Bad* Name | Gameplay Role & Mechanic Summary |
| :--- | :--- | :--- | :--- |
| **Part 1** | **Walter White** | **Walter Roast** (*Heisenbrew*) | **Player Character (First-Person).** Operates RV lab stations, stash hatch, burner phone, turret keyfob, and territory shop. |
| **Part 1** | **Jesse Pinkman** | **Jesse Drinkman** | **Brewing Partner & Tutorial Guide.** Guides Shift 1 tutorial, assists grinder/edibles prep, celebrates streaks; paused while Jane visits in Part 2. |
| **Part 1** | **Krazy-8** | **Krazy-Bake** | **Stage 1 Rival (Krazy Cake).** Small-time desert competitor selling stale pastries and weak drip coffee. |
| **Part 1** | **Skinny Pete & Badger** | **Skinny Latte & Batcher** | **Street Runners.** Arrive at the side window on BMX bikes/mopeds for bulk 3-cup thermos orders granting flat Turf Dominance spikes. |
| **Part 1** | **Tuco Salamanca** | **Tuco Salamancafe** | **Stage 2 Rival (The Junkyard).** Twice per shift cuts to the front demanding $\ge 75\%$ Cartel Reserve or Blue Crema with **zero Chili-P**. Fail cracks Bunsen valve ($-30\%$ boiler speed for $15\text{ s}$, $-8\%$ Turf); pass triggers *"TIGHT! TIGHT! TIGHT!"* ($+\$150$, $+10\%$ Turf, $10\text{ s}$ $2\times$ tip Hype Frenzy). |
| **Part 2** | **Hector Salamanca** | **Tio Salaman-café** | **Stage 3 Rival (SalamanCafé Family).** Rings brass bell (*DING DING DING!*) every $45\text{ s}$, doubling withdrawal decay for $12\text{ s}$. |
| **Part 2** | **Jane Margolis** | **Jane Margo-latte** | **Indie Latte Artist (Stage 3+).** Visits once per shift on a motorcycle, pausing Jesse. Serving grants **Gothic Latte Art** ($+35\%$ tips, $-25\%$ decay for $5$ cups); missing slows Jesse by $50\%$ for the shift. |
| **Part 2** | **ASAC Hank Schrader** | **ASAC Hank Brew-der** | **Head of DEA (Decaf Enforcement Agency).** Conducts $25\text{ s}$ spot checks at $50\%+$ Heat; fines $-\$250$ and $-15\%$ Turf if Blue Crysta-Syrup isn't hidden in the Floorboard Stash. |
| **Part 2** | **Leonel & Marco** | **Salamancafe Twins** | **Stage 4 Rivals (Superstore Parking Lot).** Trigger `"1 MINUTE"` Burner Phone alert ($10\text{ s}$ prep), freeze queue, and demand **two identical icon-only high-purity cups within a $5\text{ s}$ sync window**. Pass $= +\$220$ & $+12\%$ Turf; fail $=$ **Silver Tamper-Axe** wipes active queue & $-12\%$ Turf. |
| **Part 3** | **Howard Hamlin** | **Howeird Hamlin** | **Stage 5 Rival (Brewing Brewing McGill / BBM).** Sells overpriced "Hamlindigo Blue" pour-overs and dispatches intern poachers to siphon your queue. |
| **Part 3** | **Saul Goodman** | **Saul Brewman** | **Legal Fixer.** Paid bribe clears $-35$ DEA Heat (cost scales by $1.4^n$) and blocks BBM intern poaching. |
| **Part 3** | **Skyler White** | **Skyler Roast** | **A1A Car Wash Bookkeeper.** Unlocks $\$600$ **A1A Car Wash** ($10\%$ fee cancels $+8$ Unexplained Income Heat and scrubs $-6$ extra Heat); calls Burner Phone mid-shift if unlaundered cash exceeds $\$1{,}000$. |
| **Part 3** | **Huell Babineaux** | **Huell Bean-ineaux** | **Saul's Heavy & Safe-House Vault.** $\$450$ add-on (requires Saul): protects $75\%$ of cash on $100\%$ Heat impounds, blocks Uncle Jack's $\$75$ cash skim, and provides $1$ **Pickpocket Streak Save** per shift (*"Reasonably."*). |
| **Part 3** | **Mike Ehrmantraut** | **Mike Ermanroast** | **Security & Logistics Fixer.** Auto-restocks depleted beans/milk (below $20\%$), halves end-of-shift rival pushback, and bounces rowdy customers. |
| **Part 3** | **Gus Fring** | **Gus Frappé** | **Stage 6 Rival (Los Café Hermanos).** Zero-error AI rival requiring $95\%+$ purity combos to out-earn. |
| **Part 3 / 4** | **Gale Boetticher** | **Gale Brew-tticher** | **Stage 6 Sub-Boss & Stage 8 Automator.** Visits twice per shift humming opera ($-15\%$ boiler speed). Serving $99.1\%$ Blue Crema deals $+10\%$ instant Turf Dominance. Unlocks **Automated Vacuum Siphon Rig** in Stage 8. |
| **Part 4** | **Lydia Rodarte-Quayle** | **Lydia Roaste-Quayle** | **Global Logistics Broker & VIP.** Offers **Czech Export Contracts** ($5$-cup $95\%+$ batches for $+\$500$ & $+12\%$ Turf) with strict 3-Stevia validation ($+15$ Heat on failure). |
| **Part 4** | **Uncle Jack Welker** | **Uncle Jack Brewker** | **Stage 7 Final Boss (The Desert Compound).** Launches $60\text{ s}$ pickup shakedowns stealing $20\%$ Madrigal beans and $\$75$ cash unless blasted by the **Remote Espresso Turret**. |
| **Part 4** | **Todd Alquist** | **Todd Al-grist** | **Stage 7 Copycat Rival.** Floods turf with cloudy $74.0\%$ knockoff blue coffee, enforcing an **$85.0\%$ Purity Floor** on Stage 7 customers. |

### Unlockable Desert Companions & Studio Easter Eggs (Introduced in Part 1)

* **Desert Companions:**
  * **Cartel Tortoise:** Slows customer withdrawal decay by $15\%$.
  * **Junkyard Stray Cat:** Reduces DEA Heat gain by $15\%$ (Part 2+) and adds $+5\text{ s}$ early warning before ASAC Hank arrives.
  * **Desert Coyote Pup:** Increases cash tip payouts by $+20\%$ on streaks of $5$ or more cups.
* **Boosted By Caffeine Universe Easter Eggs:**
  * **Jolz & Duminiki (*Klasik 3D* Nod):** Rare couple walking NPCs ($8\%$ spawn chance per shift from Stage 2+, guaranteed once every $4$ shifts until Lilo 3D is unlocked). Order a double artisanal cup (no Chili-P), generate $0$ Heat, and lower Heat by $-3.0$.
  * **Pixelilo (*Lilo's Garden* Nod):** Crisp 2D pixel-art sprite (`THREE.Sprite` with `THREE.NearestFilter`) perched on the windowsill. Unlocked via **The Desert Sprout Event** (clicking a rare glowing pixel flower outside the RV while serving a clean zero-heat batch). **Buff (*Cozy Aura*):** Slows withdrawal decay by $10\%$ and adds $+10\%$ tips on clean (non-Blue Crema) orders.
  * **Lilo 3D (*Klasik 3D* Final Cat Nod):** Classic smooth low-poly 3D cat curled beside the Dashboard Stereo. Unlocked via **Barista's Respect Event** (serving **Jolz & Duminiki** a cup rated $\ge 95.0\%$ Purity). **Buff (*Master Barista's Blessing*):** Widens the Bunsen Burner sweet spot by $\pm 1^\circ\text{C}$ ($91^\circ\text{C}\text{--}97^\circ\text{C}$).

---

## 3. Pantry Ingredients, Edibles & Master Recipe Book

### Ingredients & Lab Reagents

| Category | Item | Unlock Part / Stage | Purity Base / Effect | Purity Cap | DEA Heat Delta |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Bean** | **Albuquerque Bulk Roast** | Part 1 (Stage 1) | Base $45$ | $99.1\%$ | $+0.4$ base |
| **Bean** | **Cartel Dark Reserve** | Part 1 (Stage 2) | Base $62$, $2\times$ Caffeine Kick (Tuco & Jane favorite) | $99.1\%$ | $+0.4$ base |
| **Bean** | **Madrigal Pure-Origin** | Part 1 Freeplay / Part 3 (Stage 5) | Base $75$ (required for $99.1\%$ ceiling) | $99.1\%$ | $+0.4$ base |
| **Liquid** | **RV Tank Water** | Part 1 (Stage 1) | $+0$ Purity, builds mineral scale | — | $0$ |
| **Liquid** | **Distilled Lab $\text{H}_2\text{O}$** | Part 1 (Upgrade) | $+15$ Purity, zero mineral scale | — | $0$ |
| **Dairy** | **Whole / Half-and-Half / Soy** | Part 1 (Stage 1) | Steamed bases stored in mini-fridge | — | $0$ |
| **Reagent** | **Chili-P Powder** | Part 1 (Stage 1) | $+40\%$ Caffeine Kick (**Triggers Tuco Rage**) | **Hard-cap $72.0\%$** | $+0.8$ |
| **Reagent** | **Blue Crysta-Syrup** | Part 1 (Stage 2) | Emissive cyan crema; unlocks $99.1\%$ (`CONTRABAND` Part 2+) | $99.1\%$ | $+2.2$ |
| **Reagent** | **Ricin-amon Dust** | Part 2 (Stage 3) | Freezes customer withdrawal timer for $20\text{ s}$ | $99.1\%$ | $+1.5$ |
| **Reagent** | **Stevia Packets** | Part 3 (Stage 5) | Zero heat; removes $-1.5$ Heat (exact $3$ for Lydia) | $99.1\%$ | $-1.5$ |

### Edibles & Master Recipe Book

* **Edibles:** *Chili-P Brownies* (Part 1 starter, restores $25\%$ withdrawal), *Krazy-8's Crustless Sandwiches* (Part 1 Stage 1 unlock, $+\$8$), *Blue Rock Candy Donuts* (Part 3 Stage 5 unlock, resets withdrawal to $100\%$), *Hermanos Batter Biscuits* (Part 3 Stage 6 unlock, $+25\%$ Street Runner dominance).

| Recipe Name | Exact Step Sequence | Part | Primary Customer / Hook |
| :--- | :--- | :--- | :--- |
| **Chili-P Street Drip** | Bulk Roast $\rightarrow$ RV Water $\rightarrow$ Chili-P Powder | Part 1 | Stage 1 fiends; halts shaking (**Never serve to Tuco**). |
| **99.1% Blue Crema Latte** | Top Bean $\rightarrow$ Distilled $\text{H}_2\text{O}$ $\rightarrow$ Steamed Milk $\rightarrow$ Blue Crysta-Syrup ($2$ drops) | Part 1 | Flagship signature; up to $4.31\times$ payout, Tuco Hype, Twins sync, Gale $+10\%$, Lydia exports. |
| **Jolz's Artisanal Double** | Cartel/Madrigal Bean $\rightarrow$ Distilled $\text{H}_2\text{O}$ $\rightarrow$ Steamed Milk (No Chili-P) | Part 1 | Ordered by **Jolz & Duminiki**; $\ge 95.0\%$ unlocks **Lilo 3D**. |
| **Tuco's Junkyard Slammer** | Cartel Reserve ($2\times$) $\rightarrow$ Distilled $\text{H}_2\text{O}$ $\rightarrow$ Blue Crysta-Syrup (No Milk, No Chili-P) | Part 1 | Double shot tailored for **Tuco's** $\ge 75\%$ Taste Test. |
| **Tio's Triple-Ding Cortado** | Cartel Reserve ($3\times$) $\rightarrow$ Half-and-Half $\rightarrow$ Ricin-amon Dust | Part 2 | Brews $50\%$ faster during Bell Rush; satisfies Jane. |
| **Hamlindigo Blue Pour-Over** | Madrigal Bean $\rightarrow$ Distilled $\text{H}_2\text{O}$ $\rightarrow$ Blue Crysta-Syrup (No Milk) | Part 3 | Stage 5 lawyers; rejected if boiler misses temp sweet spot. |
| **Lydia's Corporate Drip** | Bulk Roast $\rightarrow$ Steamed Soy Milk $\rightarrow$ Exact $3\times$ Stevia Packets | Part 3 | $0$ Heat generated, scrubs $-1.5$ Heat; mandatory for Lydia. |
| **Hermanos Nitro Cold Brew** | Cartel Reserve $\rightarrow$ Ice $\rightarrow$ Distilled $\text{H}_2\text{O}$ $\rightarrow$ Caramel Reagent | Part 3 | Post-Stage 6 keg for instant 1-click rush-hour serving. |

---

## 4. Mathematical Specifications & `EventDirector`

### A. Purity Percentage ($P$) & Payout Multiplier ($M_P$)

$$P = \min\Big(P_{\text{cap}},\; B_{\text{bean}} + W_{\text{water}} + T_{\text{bunsen}} + R_{\text{pipette}}\Big)$$

* **$T_{\text{bunsen}}$:** Default sweet spot $92^\circ\text{C}\text{--}96^\circ\text{C}$ (widened to **$91^\circ\text{C}\text{--}97^\circ\text{C}$** with **Lilo 3D**). Awards $+10$ at exact $94^\circ\text{C}$, scaling linearly to $+5$ at edges; $-10$ outside sweet spot; $>100^\circ\text{C}$ produces *Brown Sludge*.
* **$R_{\text{pipette}}$:** $+10$ for exact drop count ($2$ drops for Blue Crema), $0$ for plain recipes, $-15$ for over-titration ($3+$ drops).

$$M_P = \left(1 + 2.5 \times \left(\frac{P}{100}\right)^{2.2}\right) \times J_{\text{blue}}$$

Where $J_{\text{blue}} = 1.25$ if $P \ge 99.0\%$, otherwise $1.0$.

* **Checkpoints:** $50.0\% \rightarrow 1.54\times$ | $72.0\% \rightarrow 2.21\times$ | $85.0\% \rightarrow 2.75\times$ | $90.0\% \rightarrow 2.98\times$ | $99.1\% \rightarrow \mathbf{4.31\times}$.

### B. Persistent DEA Heat ($H \in [0, 100]$) & A1A Laundering (Parts 2–3)

$$\Delta H_{\text{cup}} = \Big(H_{\text{base}} + H_{\text{reagent}} + \max(0,\; P - 75) \times 0.12\Big) \times (1 - R_{\text{mitigation}})$$

* **Overnight Decay:** $-8.0$ Heat per shift.
* **Unexplained Income Spike (Part 3+):** Raw shift cash $> \$400$ without laundering adds $+8.0$ Heat overnight.
* **Skyler's A1A Car Wash ($\$600$):** $10\%$ fee cancels $+8.0$ spike and scrubs $-6.0$ extra Heat:
  $$\text{NetCash}_{\text{A1A}} = \text{ShiftCash} \times 0.90, \quad \Delta H_{\text{overnight}} = -14.0$$
* **Mid-Shift Burner Phone (`unlaunderedCash > 1000`):** $15\text{ s}$ answer window; ignoring freezes Fixer Shop for $1$ shift.
* **Saul Bribe:** $-35$ Heat instantly; $\text{Cost}_{\text{Saul}} = \$150 \times 1.4^n$.
* **Threat Tiers:** $0\text{--}24\%$ Safe | $25\text{--}49\%$ Unmarked SUV ($-10\%$ tips) | $50\text{--}74\%$ ASAC Hank $25\text{ s}$ Spot Check (fail $= -\$250$, $-15\%$ Turf) | $75\text{--}99\%$ Stakeout ($-25\%$ spawns, $15\%$ raid chance on Blue Crema) | $100\%$ **RV Impounded** ($50\%$ cash seized, reduced to $25\%$ seized / $75\%$ protected with **Huell**; Heat resets to $40\%$).

### C. Turf Dominance ($D \in [0, 100\%]$) & 8-Stage Progression Table

$$\Delta D_{\text{cup}} = \left(\frac{10 \times M_P \times (1 + B_{\text{streak}})}{T_{\text{HP}}}\right) \times 100\%$$

* **Streak ($B_{\text{streak}}$):** $+5\%$ per cup up to $+50\%$ ($10$ cups). **Huell** provides $1$ Streak Save per shift.
* **Street Runners:** $+\frac{45}{T_{\text{HP}}} \times 100\%$ per thermos run. **Walkout:** $-\frac{15}{T_{\text{HP}}} \times 100\%$.

| Part | Stage | Territory & Rival | Syndicate HP ($T_{\text{HP}}$) | Shift Pushback | Target Purity | Est. Shifts | Signature Mechanics |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Part 1** | **1** | **To'hajiilee Desert** *(Krazy Cake)* | $650$ | $-3.0\%$ | $50\%\text{--}72\%$ | $2$ | Shift 1 Tutorial, Street Runners, Desert Sprout (**Pixelilo**). |
| **Part 1** | **2** | **The Junkyard** *(Tuco Salamancafe)* | $1{,}400$ | $-4.0\%$ | $75\%\text{--}85\%$ | $2\text{--}3$ | Tuco Cut-In Taste Test (Zero Chili-P, $\ge 75\%$), Lowrider Waves, **Jolz & Duminiki** (**Lilo 3D**). |
| **Part 2** | **3** | **The South Valley** *(SalamanCafé)* | $2{,}600$ | $-5.0\%$ | $80\%\text{--}88\%$ | $3\text{--}4$ | Tio Bell Rush ($45\text{ s}$), **Jane** visit, DEA Heat & **ASAC Hank** Spot Checks. |
| **Part 2** | **4** | **Superstore Parking Lot** *(Twins)* | $4{,}200$ | $-6.0\%$ | $85\%\text{--}93\%$ | $4\text{--}5$ | Burner Phone `"1 MINUTE"` prep, Silent Icon-Only Dual Orders ($5\text{ s}$ sync), Silver Tamper-Axe. |
| **Part 3** | **5** | **Courthouse Plaza** *(BBM / Howeird)* | $6{,}800$ | $-7.0\%$ | $90\%\text{--}95\%$ | $5\text{--}6$ | BBM Intern poaching, **Skyler A1A Car Wash**, **Saul**, **Mike**, **Huell**. |
| **Part 3** | **6** | **Industrial Laundry** *(Gus & Gale)* | $11{,}500$ | $-8.5\%$ | $95\%\text{--}99.1\%$ | $6\text{--}7$ | Gus zero-error AI, **Gale** critique ($-15\%$ boiler; $99.1\%$ $= +10\%$ Turf), Heavy DEA Raids. |
| **Part 4** | **7** | **The Desert Compound** *(Jack, Todd, Lydia)* | $19{,}500$ | $-10.0\%$ | $99.1\%$ Mandatory | $7\text{--}8$ | **Todd's $85.0\%$ Purity Floor**, $60\text{ s}$ Shakedowns + **Remote Espresso Turret**, **Lydia** Exports. |
| **Part 4** | **8** | **Underground Superlab** *(Endless)* | Endless | Scaling | $99.1\%$ | Endless | Superlab swap, **Gale's Automated Vacuum Siphon Rig** ($96.0\%$ cup / $18\text{ s}$), Export waves. |

### D. `EventDirector` Cooldown & Priority Rules

* **Single-Interrupt Lockout:** Only **one** major interrupt (`TUCO_TASTE_TEST`, `BELL_RUSH`, `JANE_VISIT`, `DEA_SPOT_CHECK`, `TWINS_AMBUSH`, `BURNER_PHONE`, `GALE_CRITIQUE`, `COMPOUND_SHAKEDOWN`) may execute at a time.
* **Global Breathing Cooldown:** Minimum $35\text{ s}$ between major interrupts (tightened to $25\text{ s}$ in Stages 7–8).
* **Priority Preservation:** `DEA_SPOT_CHECK`, `TWINS_AMBUSH`, and `COMPOUND_SHAKEDOWN` pause passive rare-encounter timers (**Jolz & Duminiki**, **Desert Sprout**) until resolved so players never lose a rare Easter egg to a raid.

---

## 5. Agent Spec #1 — Character Designs, Outfits & Behaviors

### Global 3D Character Rig Specification (`CharacterAnimator.js`)
* **Mesh Style:** Stylized low-to-mid-poly articulated figures built from reusable primitives (`CapsuleGeometry` torso/limbs, `SphereGeometry` head, `CylinderGeometry` hats/collars, `CanvasTexture` faces) with `MeshStandardMaterial` (`roughness: 0.78`, `metalness: 0.05`).
* **Scale Standard:** Adult height $= 1.75$ units (`Y = 0` ground plane). Serving window ledge sits at `Y = 1.15` so faces and upper torsos frame cleanly in the RV window.
* **Shared Procedural Animations:**
  * `idle`: Breathing Y-scale $1 + 0.015 \sin(2.5t)$.
  * `walk`: Alternating limb X-rotation $\pm 0.45\text{ rad}$ + bounce $0.06 |\sin(7t)|$.
  * `withdrawalJitter`: High-frequency X/Z micro-shake ($\pm 0.02$ units at $28\text{ Hz}$) + blue sweat-drop sprites when patience drops below $35\%$.
  * `servedHappy`: Upward hop + nod; `defectAngry`: Rapid head-shake, $180^\circ$ turn, brisk walk toward rival storefront.

### Named Cast Visual & Behavioral Blueprint

| Character | Outfit & Hex Palette | Signature Behavior Hook |
| :--- | :--- | :--- |
| **Walter Roast** | First-person yellow hazmat sleeves (`#D4AF37`) or olive shirt (`#4A5D23`) with blue nitrile gloves (`#29B6F6`). Portraits: bald, wire glasses, goatee, black porkpie hat (`#141414`, Part 2). | Hand tilts toward hovered station; quick glove-snap animation on $99.1\%$ purity lock. |
| **Jesse Drinkman** | Red/black oversized hoodie (`#B71C1C` / `#1C1C1C`), yellow beanie (`#FBC02D`), baggy jeans (`#37474F`). | Bobs to Dashboard Stereo BPM; pumps fist on 5-cup streaks; leans to window while Jane waits. |
| **Krazy-Bake** | White oversized jersey (`#ECEFF1`), khaki shorts, backwards cap (`#455A64`), flour apron. | Stands outside *Krazy Cake* shack tossing stale donut props; slumps at $100\%$ Turf. |
| **Tuco Salamancafe** | Patterned silk shirt (`#D84315` / `#FFB300`), heavy gold chain torus (`#FFD700`), silver grill flash. | Cuts to front of line. **Win:** Throws head back, slams cash. **Fail:** Pounds counter, $0.3\text{ s}$ camera shake, cracks Bunsen valve. |
| **Tio Salaman-café** | Grey cardigan (`#78909C`), plaid collar, motorized wheelchair with gleaming brass counter bell (`#FFC107`). | Stationary across street; taps bell $3\times$ rapidly to trigger Bell Rush. |
| **Salamancafe Twins** | Identical metallic-silver suits (`#CFD8DC`), black shirts (`#111111`), bald, goatee, chrome skull boots. | Walk in locked parallel formation ($0.65$ units apart), zero idle fidgeting; **Fail:** Drops chrome **Tamper-Axe** mesh on ledge. |
| **Howeird Hamlin** | Navy tailored suit (`#1A237E`), Hamlindigo Blue tie (`#3949AB`), sculpted blond hair. | Dispatches **BBM Interns** (white shirts, clipboards) waving discount flyers at your queue. |
| **Gus Frappé** | Spotless yellow short-sleeve shirt (`#FDD835`), dark striped tie (`#263238`), rectangular glasses. | Rigid posture across street adjusting tie; zero-error AI speed. |
| **Gale Brew-tticher** | Olive utility vest (`#556B2F`) over tan shirt, glasses, holding miniature glass beaker. | Hums opera while squinting at Bunsen burner ($-15\%$ speed); drops clipboard and sprints away if served $99.1\%$. |
| **Uncle Jack Brewker** | Sleeveless faded denim vest (`#37474F`), leather boots, grey ponytail, sunglasses; rusted pickup bed. | Truck screeches up every $60\text{ s}$; blasted backwards with microfoam cones by Remote Espresso Turret. |
| **Todd Al-grist** | Plain beige work jacket (`#A1887F`), blank polite smile, cloudy pale-blue cup (`#90CAF9`). | Hands out cheap $74\%$ knockoff cups across the fence; waves politely. |
| **Lydia Roaste-Quayle** | Black pencil skirt/blazer (`#181818`), oversized indoor shades (`#000000`), red heels, leather briefcase. | Paranoia head-scan ($\pm 35^\circ$); clutches throat and spikes $+15\%$ Heat on wrong Stevia count. |
| **Jane Margo-latte** | Black leather moto jacket (`#1A1A1A`), black bob, pale skin, silver choker; matte-black motorcycle. | Leans elbows on ledge distracting Jesse; sketches glowing white stencil swirls when served. |
| **Saul Brewman** | Magenta/canary suit (`#C2185B` / `#FBC02D`), earpiece, comb-over, wide grin. | UI modal & brief window cameo pointing finger-guns on DEA bribe. |
| **Mike Ermanroast** | Distressed black leather jacket (`#212121`), bald, stoic scowl; stands near RV corner. | Smoothly walks to refill empty bean bins; raises palm to bounce rowdy fiends. |
| **ASAC Hank Brew-der** | Khaki polo (`#C5B358`), clipped gold DEA badge (`#FFD54F`), buzzcut, sunglasses; black SUV. | Walks deliberately from SUV to window over $25\text{ s}$, scanning counter for exposed Blue Crysta-Syrup. |
| **Skyler Roast** | Teal blouse (`#00838F`), blond shoulder-length hair, A1A ledger clipboard. | Appears on A1A Laundering UI and mid-shift Burner Phone caller ID. |
| **Huell Bean-ineaux** | Wide-frame torso, orange/tan striped shirt (`#E65100`), half-lidded calm eyes. | Seated on folding chair beside cash pallet in RV back corner; raises palm to block cash skims/line-ditchers. |
| **Jolz & Duminiki** | **Jolz:** Warm-brown *Klasik 3D* barista apron (`#5D4037`) over cream tee. **Duminiki:** Olive bomber jacket (`#558B2F`), sneakers. | Walk up holding hands; zero withdrawal jitter; Jolz inspects espresso rig with barista-to-barista dialogue nod. |

### Stage-Unique Generic Customer NPCs (`NPCWardrobeConfig.js`)

| Stage | Archetype | Randomized Wardrobe Pool | Stage-Specific Queue Behavior |
| :--- | :--- | :--- | :--- |
| **1. To'hajiilee Desert** | Desert Fiends & Drifters | Faded tank tops (`#BCAAA4`, `#8D6E63`), dusty trucker caps, torn jeans. | Heavy twitching (`withdrawalJitter` at $50\%$ patience); forgiving $45\text{ s}$ timer; loves Chili-P. |
| **2. The Junkyard** | Scrappers & Gearheads | Oil-stained denim coveralls (`#263238`), red/black bandanas, work boots. | Arrives in 4-person bursts synced to lowrider bass; $35\text{ s}$ timer. |
| **3. The South Valley** | Street Locals & Cruisers | Striped tees, flat-brim caps, Dickies shorts, white high-socks, shades. | Switches to frantic arm-waving & $2\times$ patience drain during Bell Rush. |
| **4. Superstore Parking Lot** | Suburban Shoppers | Polos (`#1976D2`, `#388E3C`), khakis, visor hats, reusable tote bags. | Immediately freeze and step backward ($-0.8$ Z-offset) whenever the Twins step out. |
| **5. Courthouse Plaza** | Attorneys & Paralegals | Charcoal/navy suits (`#263238`, `#1A237E`), ties, briefcases, watches. | Check watch every $8\text{ s}$; reject wrong temp/foam; vulnerable to BBM interns. |
| **6. Industrial Laundry** | Plant Workers & VIPs | Light-blue work shirts (`#4FC3F7`), safety vests, or corporate blazers with lanyards. | High volume; VIPs demand zero-heat Stevia orders and grant Heat-lowering reviews. |
| **7. The Desert Compound** | Bikers & Mercenaries | Cut-off leather/denim vests (`#212121`), wrap shades, combat boots, camo. | Toss cups under $85\%$ onto dirt (*"Tastes like Todd's 74%!"*); slow intimidation walk. |
| **8. Underground Superlab** | Global Export Couriers | Matte-black windbreakers (`#121212`), silver transit briefcases, earpieces. | Rapid multi-cup crate waves; zero tolerance for delays without Gale's Siphon Rig. |

---

## 6. Agent Spec #2 — Asset Designs & Unlockables Design

### Interactive RV Stations (Mesh & Material Rules)
* **Grinder (`GrinderStation.js`):** Brushed steel cylinder (`metalness: 0.6, roughness: 0.35`), clear acrylic hopper whose bean mesh swaps color/bag props by active roast tier.
* **Bunsen Boiler (`BunsenBoiler.js`):** Brass tripod + borosilicate Erlenmeyer flask (`MeshPhysicalMaterial` on High, transparent `MeshStandardMaterial` on Med/Low) linked via copper `TubeGeometry` (`#B87333`) to portafilter spout. Dual flame cones (inner cyan `#00E5FF` + outer amber `#F59E0B`) with sine Y-scale flicker. Overheat spawns dark charcoal puffs (`#263238`) and muddy sludge (`#4E342E`).
* **Pipette Rack (`PipetteRack.js`):** Wooden rack holding matte red-orange Chili-P shaker (`#D84315`), glowing cyan Blue Crysta-Syrup dropper (`#00E5FF`, `emissiveIntensity: 0.75`), amber Ricin-amon jar (`#FF8F00`), and green/white Stevia packets (`#E8F5E9` / `#2E7D32`).
* **Cup Liquid State Machine:** Single pooled cup mesh cycling top disc material: `empty` $\rightarrow$ `espresso` (`#3E2723`) $\rightarrow$ `latte` (`#D7CCC8`) $\rightarrow$ `blue_crema` (`#00E5FF` emissive + additive halo sprite + cyan vapor) $\rightarrow$ `sludge` (`#33291A`).
* **Floorboard Stash Hatch (`FloorboardStash.js`):** Rectangular linoleum hatch ($0.65 \times 0.45$ units) with brass pull-ring; smooth $90^\circ$ X-hinge rotation ($0.25\text{ s}$) physically concealing Blue Crysta-Syrup.
* **RV Burner Phone (`BurnerPhone.js`):** Silver flip-phone (`#90A4AE`) taped beside serving frame; vibrates ($\pm 0.03$ X) with flashing green (Skyler) or crimson (Twins `"1 MINUTE"`) screen.
* **The Blue Jar (`DevCheatJar`):** Dusty Mason jar packed with glowing cyan rock candy (`#00E5FF`) on upper-left overhead cabinet; subtle pulse per click up to $7$ clicks.

### Unlockables, Companions & Secret Cats Visual Specs
* **Distilled Lab $\text{H}_2\text{O}$ Carboy:** 5-gallon translucent blue polycarbonate jug (`#81D4FA`) inverted on a lab clamp feeding silicone tubing into the boiler.
* **Laundry Carbon Filter:** Brushed stainless cylindrical roof exhaust hood (`#607D8B`) with rotating fan blades visibly thinning exterior roof vapor.
* **Remote Espresso Turret (`RemoteEspressoTurret.js`):** Motorized stainless swivel nozzle mounted in rear RV frame with red pressurized steam canister (`#C62828`) firing white/cyan microfoam cones.
* **Gale's Automated Vacuum Siphon Rig (`VacuumSiphonRig.js`):** Stage 8 dual-globe borosilicate brewer on brass stand with halogen base (`#FFAB00`); visibly bubbles upward and drops a ready $96.0\%$ cup onto the serve tray every $18\text{ s}$.
* **Edibles Tray Props:** *Chili-P Brownie* (dark square, red flakes), *Crustless Sandwich* (trimmed white triangles on wax paper), *Blue Rock Donut* (frosted ring with cyan crystal cubes), *Hermanos Biscuit* (golden flaky layer).
* **Companions & Secret Cats:**
  * **Cartel Tortoise:** Low-poly desert tortoise (`#5D4037`) in sand tray on right dashboard; retracts head during DEA raids.
  * **Junkyard Stray Cat:** Scruffy orange-tabby (`#E67E22`) on overhead shelf; ears perk and tail puffs $5\text{ s}$ before ASAC Hank arrives.
  * **Desert Coyote Pup:** Sandy-tan pup (`#C29B61`) peeking over passenger headrest; wags tail on tip drops.
  * **Pixelilo:** **Crisp 2D Pixel-Art Sprite** (`THREE.Sprite` with $32 \times 32$ `CanvasTexture` and `THREE.NearestFilter`, zero blur) on bottom-right windowsill in 2-frame retro idle; unlocked via $16 \times 16$ glowing **Pixel Sprout** outside window.
  * **Lilo 3D:** Smooth stylized low-poly 3D cat matching *Klasik 3D*'s silhouette and collar charm curled beside Dashboard Stereo.

---

## 7. Agent Spec #3 — Web APIs, HUD, Phosphor Duotone Icons, Turf Map, Inventory & Dialogue Engine

### A. Zero-CDN Web API Stack (Mandatory Browser APIs)

Do **not** depend on external runtime CDNs, remote icon fonts, or cloud APIs so the game boots instantly offline and zips cleanly for itch.io / Cloudflare Pages.

| Browser / Engine API | Role in *Brewing Bad* | Mandatory Agent Rule |
| :--- | :--- | :--- |
| **DOM + CSS Custom Properties** | Renders HUD, Turf Map, Pantry Drawer, Dialogue Pop-ups, and Settings at native retina DPI. | Define tokens (`--espresso-bg`, `--lab-emerald`, `--blue-crema`, `--amber-gold`, `--alert-crimson`) on `:root`; toggle `.gfx-low` on `<body>` to swap `backdrop-filter: blur(8px)` for solid `#0E1315` (`opacity: 0.96`). |
| **Inline SVG Sprite API (`<svg><symbol>`)** | Powers all HUD icons, Pantry items, Recipe steps, and Twins' icon-only order bubbles. | Inject a single hidden SVG sprite sheet at boot (`src/ui/icons.js`, $< 20\text{ KB}$) and render via `<use href="#ico-flask">`. Zero network fetches, instant CSS `currentColor` tinting. |
| **Three.js `Vector3.project(camera)`** | Projects 3D NPC heads, empty jars, and serving window positions to crisp 2D DOM overlays. | Update coordinates exclusively with `transform: translate3d(x, y, 0)` inside `requestAnimationFrame`—never mutate CSS `top`/`left` (prevents layout thrashing). |
| **Pointer Events API (`pointerdown` / `pointerup`)** | Unifies desktop mouse clicks and mobile touch taps across HUD and 3D raycasting. | Call `e.stopPropagation()` on every HUD container/modal so UI taps never click through onto 3D stations. |
| **Web Audio API (`AudioContext`)** | Runs procedural SFX synthesizer, Dashboard Stereo crossfades, and $-6\text{ dB}$ threat ducking. | Call `audioCtx.resume()` on the first Title Screen pointer event to satisfy Safari/Chrome autoplay policies. |
| **Web Storage API (`localStorage`)** | Persists versioned saves (`v1` $\rightarrow$ `v4`), graphics preset, audio buses, haptics, and `usedDevTools`. | Wrap all reads/writes in `try/catch` with schema fallback so strict private-browsing modes never crash. |
| **Page Visibility API (`visibilitychange`)** | Auto-pauses shift timers, DEA countdowns, and BGM when switching tabs or minimizing mobile browsers. | Automatically open Pause overlay whenever `document.hidden === true` during an active shift. |
| **Screen Orientation & Fullscreen API** | Guides mobile players to landscape and exposes a 1-tap Fullscreen button on desktop/Android. | Gracefully fall back to a frosted CSS landscape-lock overlay on iOS Safari (where `orientation.lock()` is unsupported). |
| **Vibration API (`navigator.vibrate`)** | Subtle Android haptics (`[30]` for $99.1\%$ lock; `[120, 60, 120]` for Twins `"1 MINUTE"` buzz & Tuco counter-slam). | Always feature-detect (`if (navigator.vibrate && settings.hapticsEnabled)`) and provide an on/off toggle in Settings. |

### B. Spatial HUD Grid, Buttons & Micro-Interactions

* **Theme Tokens & Typography:** Frosted Espresso Black (`rgba(10, 13, 14, 0.72)`, `1px solid rgba(255, 255, 255, 0.12)`), Lab Emerald (`#0B5D34`), Blue Crema Cyan (`#00E5FF`), Rocket Amber Gold (`#F59E0B`), Alert Crimson (`#EF4444`). Fonts: `Montserrat` (Bold uppercase numbers, timers, periodic tiles), `Inter` (HUD labels & dialogue body), `Libre Baskerville` (Title & Credits headers).
* **Safe-Area Layout:** Apply CSS `env(safe-area-inset-*)` padding so device notches never clip controls. Keep the **center $65\%$ of the viewport completely unobstructed** for the 3D RV counter and serving window.
* **Screen Anchor Map:**
  * **Top-Left:** Shift Clock circular ring + Cup Quota (`14 / 35`), Cash Pill (`$420` + pulsing amber `DIRTY` badge when unlaundered cash $> \$400$ in Part 3+), Compact Stereo Pill (`Mariachi` / `Synth` / `Slide` cycle + Mute).
  * **Top-Center:** Turf Dominance Tug-of-War Bar (`[Br]` emerald vs. Rival crest) + sliding Dynamic Event Strip underneath (`TIO'S BELL RUSH — 11s`, `ASAC HANK INBOUND — 18s`, `1 MINUTE`).
  * **Top-Right:** DEA Heat Thermometer (Part 2+) + Primary Icon Action Dock (minimum $44 \times 44\text{ px}$ touch targets, $8\text{ px}$ gap): **Recipes (`R`)**, **Pantry (`I`)**, **Turf Map (`M`)**, **Fixers & Shop (`F`)**, **Settings/Pause (`Esc`)**.
  * **Left Collapsible Rail:** Pinned Windshield Recipes (max $2$ visual arrow strips; collapses to a slim tab with one tap on mobile).
  * **Bottom Action Strip (Context-Only):**
    * *Bottom-Left:* **Active Cup Holding Slot** (layer badges + live projected Purity $\%$) + 1-tap **Dump Cup** button ($0.2\text{ s}$ clear with splat SFX for zero-friction recovery from *Brown Sludge* or accidental Chili-P).
    * *Bottom-Center:* Contextual mini-game meter—visible **only** during Bunsen boiling (with glowing cyan $92^\circ\text{C}\text{--}96^\circ\text{C}$ / $91^\circ\text{C}\text{--}97^\circ\text{C}$ sweet spot) or Pipette titration (`1 / 2 / 3`).
    * *Bottom-Right:* Emergency Tactical Triggers (appear only when active): **Stash Floorboard** pulse button, **Remote Keyfob** button, **Answer Burner Phone** button.
* **Button States & Notification Pips:**
  * *Default:* Frosted `#0A0D0E`, `1px` crisp border. *Hover/Focus:* `#00E5FF` border glow. *Active/Pressed:* `transform: scale(0.95)` + crisp Web Audio click. *Disabled/Locked:* $45\%$ opacity + padlock SVG + concise unlock tooltip (*"Unlock in Stage 3"*).
  * *Notification Pips:* Pulsing Amber (`#F59E0B`) dot on **Shop** when an upgrade is affordable; pulsing Crimson (`#EF4444`) dot on **Pantry** when any consumable drops to $\le 3$ servings.

### C. Icon System: Phosphor Icons (Duotone) + 6 Custom SVGs (`src/ui/icons.js`)

**Strict Rule: ZERO emojis anywhere in the UI, HUD, recipes, or dialogue.** Use **Phosphor Icons (Duotone weight)**—crisp $2\text{ px}$ geometric strokes paired with a translucent tinted inner fill (`opacity: 0.2`) using `currentColor`—bundled directly into `src/ui/icons.js` ($< 20\text{ KB}$) alongside **6 custom duotone SVGs** built on the exact same stroke grid.

#### 1. Bundled Phosphor Duotone Core Set (~25 Icons)

| Game Function | Phosphor Duotone Icon | Accent Token |
| :--- | :--- | :--- |
| **Purity / Recipe Book** | `flask` | Blue Crema Cyan (`#00E5FF`) |
| **Pipette Titration** | `eyedropper` | Blue Crema Cyan (`#00E5FF`) |
| **Bunsen Boiler / Heat** | `flame` | Rocket Amber (`#F59E0B`) |
| **Coffee Beans** | `coffee-bean` | Warm Roast (`#D97706`) |
| **Water / Distilled $\text{H}_2\text{O}$** | `drop` | Crisp Cyan (`#38BDF8`) |
| **Dairy / Milk** | `brandy` / `coffee` (carton variant) | Cream White (`#F1F5F9`) |
| **Ricin-amon Dust** | `sparkle` | Warm Amber (`#FF8F00`) |
| **Stevia Packets** | `leaf` | Lab Emerald (`#10B981`) |
| **Tio's Bell Rush** | `bell-ringing` | Alert Crimson (`#EF4444`) |
| **DEA Heat / ASAC Hank** | `shield-warning` | Tactical Blue / Crimson (`#3B82F6` / `#EF4444`) |
| **Burner Phone (Skyler / Twins)** | `phone-incoming` | Emerald / Crimson |
| **Turf Map** | `map-trifold` | Lab Emerald (`#0B5D34`) |
| **Pantry / Export Crates** | `package` | Rocket Amber (`#F59E0B`) |
| **Cash / A1A Laundering** | `money` | Rocket Amber (`#F59E0B`) |
| **Companions / Cats** | `cat` | Crisp White (`#FFFFFF`) |
| **Dump Cup / Trash** | `trash` | Muted Slate (`#94A3B8`) |
| **Locked Stage / Stashed** | `lock` | Muted Slate / Emerald |
| **Settings / Audio / Fullscreen** | `gear` / `speaker-high` / `corners-out` | Crisp White (`#FFFFFF`) |

#### 2. Six Custom Inline Duotone SVGs (Same Stroke & `0.2` Fill Grid)
* **`ico-periodic-tile`:** Miniature square `[Br]` tile for Turf Dominance emblem and Victory badges.
* **`ico-blue-crystal`:** Faceted glowing shard for **Blue Crysta-Syrup** (reused inside the Twins' icon-only order bubbles).
* **`ico-chili-p`:** Stylized chili pepper with spark dots for **Chili-P Powder** (+ red slashed-circle variant for Tuco's *"No Chili-P"* tag).
* **`ico-floorboard-hatch`:** Recessed linoleum panel with brass pull-ring for the **DEA Stash** prompt.
* **`ico-turret-keyfob`:** Vintage car remote with pulsing crimson button for **Stage 7's Remote Espresso Turret**.
* **`ico-pixelilo-badge`:** Crisp $16 \times 16$ pixel-art cat icon rendered with `shape-rendering="crispEdges"` when Pixelilo is unlocked.

*Unified Visual Reuse:* The exact same $7$ ingredient SVGs appear identically in the **Recipe Book**, **Windshield Pinned Cards**, **RV Pantry Drawer**, and **the Salamancafe Twins' monochrome silver-bordered icon-only order bubbles**.

### D. Territory Preview UI — The Split-Pane Turf Map (`TurfMapModal.js`)

Clicking **Turf Map (`M`)** opens the **Albuquerque Syndicate Board**:
* **Left Pane ($60\%$ width) — Stylized New Mexico Road Map:** Dark inline SVG topographic map plotting all **8 Stage Nodes** linked by an emerald/dashed highway route (`To'hajiilee` $\rightarrow$ `Junkyard` $\rightarrow$ `South Valley` $\rightarrow$ `Superstore Lot` $\rightarrow$ `Courthouse` $\rightarrow$ `Industrial Laundry` $\rightarrow$ `Desert Compound` $\rightarrow$ `Underground Superlab`):
  * *Conquered ($100\%$):* Solid Lab Emerald periodic tile with check icon; always selectable for Freeplay.
  * *Active Turf:* Pulsing Blue Crema Cyan halo with live Dominance $\%$ progress ring.
  * *Locked (In-Version):* Dimmed grey node displaying prerequisite (*"Conquer Stage 1 to unlock"*).
  * *Future Expansion Teaser:* Frosted silhouette node stamped with an amber pill (`COMING IN PART 2 — v1.2`).
* **Right Pane ($40\%$ width) — Rich Territory Preview Card:**
  * **$16:9$ Procedural Layered Diorama Header:** Renders a crisp, zero-weight layered SVG/Canvas diorama using each stage's exact 3-stop sky dome palette, horizon silhouette (Sandia mesas, scrap stacks, neon strip mall, barbed-wire floodlights), and Rival Storefront emblem with subtle hover parallax—no heavy PNG bloat.
  * **Rival Intel Block:** Rival vector portrait, syndicate title, and **Syndicate HP** meter.
  * **Threat & Mechanics Pill Chips:** Scannable badges (`Min Purity: 75%`, `No Chili-P`, `Pushback: -4.0%`, `Unlocks: Cartel Reserve`).
  * **Primary CTA:** **`DRIVE RV HERE`** (runs a $1.2\text{ s}$ desert highway fade, disposes old backdrop, mounts new 4-layer stage) or **`CONTINUE FREEPLAY`**.

### E. Inventory & Restock UI — The RV Pantry Drawer (`PantryDrawer.js`)

A fast **$340\text{ px}$ right-side slide-out drawer** triggered by **Pantry (`I`)** or clicking any empty 3D ingredient jar on the RV counter (automatically pauses shift timers while open):
* **Four Tabs:**
  1. **Beans & Dairy:** Bulk Roast, Cartel Reserve, Madrigal Pure-Origin, RV Water / Distilled $\text{H}_2\text{O}$, Whole Milk, Half-and-Half, Soy Milk.
  2. **Lab Reagents:** Chili-P Powder, Blue Crysta-Syrup (displays cyan **`CONTRABAND`** warning chip + live **`EXPOSED`** / **`STASHED`** badge in Part 2+), Ricin-amon Dust, Stevia Packets.
  3. **Edibles & Crates:** All $4$ desert edibles + active **Czech Export Crate** counter (`3 / 5 Cups Packed`, Part 4).
  4. **Gear & Companions:** Installed hardware overview (Boiler, Carbon Filter, Turret, Siphon) and unlocked companions (**Cartel Tortoise**, **Stray Cat**, **Coyote Pup**, **Pixelilo**, **Lilo 3D**) displaying all active passive buffs at a glance.
* **Smart Restock & Diegetic Cues:**
  * Segmented `current / max` stock bars (e.g., `12 / 20`), unit cost, and 1-tap `+10` / `FILL MAX` buttons.
  * When an item hits `0`, its 3D jar on the RV counter dims and shows a projected DOM red `EMPTY` pill; tapping the jar opens the Pantry directly to that item.
  * **Mike Ermanroast Auto-Restock (Part 3+):** Staple items display a crisp green **`AUTO — MIKE`** lock badge and auto-refill when dropping below $20\%$ (spawning a subtle `-$18 Auto-Restock` toast).

### F. Native-DPI HTML/DOM Pop-Up Dialogue Engine (`DialogueManager.js` & `WorldToScreenTracker.js`)

To guarantee **$100\%$ razor-sharp readability even on `LOW` graphics (`pixelRatio: 1.0`, `antialias: false`)**, **no dialogue, portrait, or order bubble is ever rendered inside WebGL canvas textures**:

1. **Decoupled `#dialogue-layer` DOM Overlay:** Floats above `<canvas>` at full native device DPI.
2. **Projected DOM Order Bubbles (`WorldToScreenTracker.js`):** Projects NPC head coordinates into crisp HTML/SVG badges via `translate3d`—keeping withdrawal meters and **the Twins' monochrome silver-bordered icon-only SVG bubbles** sharp on every graphics tier.
3. **Two Pop-Up Dialogue Modes:**
   * **Mode A — Focused Story / Tutorial Pop-Up:** Bottom-center (`max-width: 600px`, $24\text{ px}$ safe bottom margin), pauses shift timers with a subtle vignette, advances via **Tap Anywhere / Space / Enter**, with an always-visible `SKIP` pill. Used for Shift 1 Tutorial, Rival Intros, **Jolz & Duminiki**, first-time mechanic cards, and Part Victory modals.
   * **Mode B — Live Gameplay Callout Pop-Up:** Top-center beneath the Turf Bar (`max-width: 440px`) with **`pointer-events: none`** so it never blocks clicks/taps on RV stations. Auto-dismisses after $3.5\text{ s}$ with a slim countdown bar. Used for reactive barks (*Tuco: "TIGHT! TIGHT! TIGHT!"*, *Huell: "Reasonably."*, *Gale's opera critique*, *Skyler's "Have an A1 Day!"*, *Todd's 74% complaints*).
4. **High-Contrast Readability Rules:**
   * Backing: `rgba(10, 13, 14, 0.92)` on Med/High; **solid `#0E1315` (`opacity: 0.96`, zero CSS blur) on `LOW`**.
   * $2\text{ px}$ faction-colored left accent bar & border: Lab Crew (`#10B981`), Cartel/Rivals (`#EF4444`), Fixers/Economy (`#F59E0B`), DEA (`#3B82F6`), Studio Easter Eggs (`#00E5FF`).
   * Left-aligned $64 \times 64\text{ px}$ (mobile) / $80 \times 80\text{ px}$ (desktop) high-DPI vector portrait frame synced to speaker-pitched Web Audio typewriter blips ($22\text{ ms/char}$; first tap completes line, second tap advances).
   * Bold uppercase `Montserrat` nameplate ($13\text{--}14\text{ px}$, `+0.08em` tracking) + role pill; `Inter` body (`clamp(15px, 1.9vw, 18px)`, `font-weight: 500`, `line-height: 1.45`, pure `#FFFFFF`, $> 14:1$ contrast ratio).

### G. Flagship UI/UX Essentials (`UIManager.js` & `DailyManifestModal.js`)

* **Single Modal Stack (`UIManager.js`):** Maintains an `activeModal` stack. Opening Turf Map, Pantry, Fixer Shop, Settings, or Mode A Dialogue automatically pauses shift/event timers, disables 3D raycasting behind the overlay, and binds `Esc` to dismiss the top modal cleanly.
* **Instant Window Feedback Pop-Ups:** Every served cup spawns brief floating DOM tags above the serving window (`99.1% BLUE CREMA!`, `+$64`, `+4.2% TURF`, `+3 HEAT`), color-coded for zero-ambiguity feedback.
* **Daily Manifest Modal (End-of-Shift Ledger):** Displays animated count-up rows (*Gross Sales* $\rightarrow$ *Ingredient Costs* $\rightarrow$ *A1A Car Wash Laundering Toggle* [Part 3+] $\rightarrow$ *Net Turf Dominance & Rival Pushback* $\rightarrow$ *DEA Heat Carryover*), finishing with **`OPEN SHOP`** and **`NEXT SHIFT`**.
* **Tutorial Spotlight Cutout:** Shift 1 tutorial and Part 2–4 first-time mechanic pop-ups dim the screen except for a glowing CSS spotlight cutout over the exact target HUD button or 3D station, always paired with `SKIP TUTORIAL`.
* **Desktop Hotkeys + Mobile Parity:** Supports `1–5` (RV stations), `Space` (stop Bunsen boiler / advance dialogue), `R` (Recipes), `I` (Pantry), `M` (Turf Map), `F` (Fixer Shop), and `Esc` (Pause/Close). Render hotkey badge pills **only** on pointer-fine devices and hide them automatically on touch screens via `@media (pointer: coarse)`.

---

## 8. Agent Spec #4 — SFX & BGM Architecture

### Zero-Asset-Failure Audio Engine (`AudioEngine.js` + `SFXSynth.js`)
* All gameplay SFX are synthesized via **Web Audio API** (`SFXSynth.js`)—zero missing-file 404s.
* BGM supports compressed `.ogg`/`.mp3` loops ($96\text{--}128\text{ kbps}$, $< 1.5\text{ MB}$ per track) with built-in Web Audio procedural groove fallbacks.
* Separate `masterGain`, `bgmGain`, and `sfxGain` buses persisted in Settings. Active threats (DEA Raid, Twins `"1 MINUTE"`, Tio Bell Rush) smoothly duck `bgmGain` by $-6\text{ dB}$ over $0.4\text{ s}$.

### Dashboard Stereo BGM Stations
1. **Desert Mariachi** ($116\text{ BPM}$, D Minor): Nylon guitar strums, bouncy guitarrón bass, muted trumpet melody (*Stages 1–3*).
2. **Dark Synthwave** ($104\text{ BPM}$, F# Minor): Pulsing sawtooth bass arpeggio, gated snare, glassy synth pads (*Stages 5–8*).
3. **Dusty Slide Guitar** ($84\text{ BPM}$, E Minor): Steel resonator slide riffs, brushed percussion, warm desert wind (*Title, Credits, Freeplay*).

### Complete Procedural SFX Cue Sheet
* **Bean Grinding:** $0.6\text{ s}$ filtered pink noise (`bandpass 600Hz`) with $24\text{ Hz}$ crunchy LFO.
* **Bunsen Ignition & Boil:** Sharp piezo highpass click into low brown-noise rumble (`lowpass 220Hz`) + pitch-rising sine hum toward $96^\circ\text{C}$.
* **$99.1\%$ Purity Lock ("Crystalline Clink"):** Dual sine/triangle chime ($1760\text{ Hz} + 2637\text{ Hz}$, $0.01\text{ s}$ attack, $0.45\text{ s}$ shimmer decay).
* **Pipette Drop:** Liquid pitch-sweep sine ($500\text{ Hz} \rightarrow 1150\text{ Hz}$ over $0.06\text{ s}$), ascending pitch per drop.
* **Burnt Sludge Dump:** Wet `lowpass 320Hz` noise splat + descending sawtooth groan ($180\text{ Hz} \rightarrow 85\text{ Hz}$).
* **Cash & Tip Clink:** 3 staggered metallic triangle chimes ($2200\text{ Hz}\text{--}3400\text{ Hz}$ over $0.15\text{ s}$).
* **Tio's Brass Bell Rush:** Three rapid FM bell strikes ($880\text{ Hz}$ carrier + $2420\text{ Hz}$ modulator, $0.14\text{ s}$ spacing).
* **Tuco Counter-Slam:** Sub-bass thump ($95\text{ Hz} \rightarrow 35\text{ Hz}$) + brief glass rattle burst.
* **Twins `"1 MINUTE"` Alert:** Dual short muted phone buzz ($140\text{ Hz}$ square pulse) followed by $2\text{ s}$ of dead silence.
* **DEA SUV Spot Check:** Two muted siren whoops ($480\text{ Hz} \rightarrow 720\text{ Hz}$) + car door slam + gravel steps.
* **Floorboard Hatch:** Wooden creak bandpass sweep + solid $110\text{ Hz}$ thud.
* **Remote Espresso Turret:** Hydraulic whirr ($300\text{ Hz} \rightarrow 600\text{ Hz}$) into $1.2\text{ s}$ pressurized white-noise steam blast.
* **Pixelilo Unlock Chime:** Retro 8-bit chiptune square arpeggio (`C5–E5–G5–C6`, dry zero reverb).

---

## 9. Agent Spec #5 — Environmental Details & 4-Layer Anti-Void Horizon System

### RV Interior Spatial Layout (`RVInterior.js`)
All interactive stations sit inside a clean $120^\circ$ forward-right camera cone:
* **Center-Front Lab Counter (`Z = -1.2, Y = 0.9`):** Left-to-right flow: **Grinder (`X = -1.3`)** $\rightarrow$ **Bunsen Boiler (`X = -0.45`)** $\rightarrow$ **Milk/Steamer (`X = +0.35`)** $\rightarrow$ **Pipette Rack (`X = +1.05`)** $\rightarrow$ **Edibles Tray (`X = +1.6`)**.
* **Right-Side Serving Window (`X = +2.1, Z = -0.3`):** Slide-up hatch with awning edge, counter ledge, **Burner Phone** on left frame, **Pixelilo** perch on bottom-right sill.
* **Floor Zone (`Y = 0.0`):** Checkerboard sun-faded linoleum with **Floorboard Stash Hatch** beneath Pipette Rack (`X = +1.0, Z = -0.6`).
* **Rear & Overhead Dressing:** Driver/passenger seats & **Dashboard Stereo** (`X = -2.2`, **Lilo 3D** & **Cartel Tortoise** perched here), overhead cabinets holding **The Blue Jar** (`X = -1.4, Y = 2.05`), and **Huell's Cash Pallet** in rear-left corner (`X = -2.0, Z = +1.4`).
* **Interior Lighting:** Warm tungsten overhead (`#F59E0B`, intensity `1.2`) + subtle window bounce light tinted by active territory sky.

### Killing the "Far-Away Void": The 4-Layer Horizon System (`WorldComposer.js`)

To eliminate *Klasik 3D*'s empty horizon void without tanking frame rates, **every territory backdrop MUST implement all 4 concentric depth layers**:

| Layer | Distance from RV | Geometry & Storytelling Purpose | Performance Technique |
| :--- | :--- | :--- | :--- |
| **Layer 0: Tactile Foreground** | $0\text{--}4.5$ units | Serving ledge, awning shadow, gravel/dirt apron, tire ruts, stray cups, RV generator cables. | Merged static meshes + procedural dirt/asphalt `CanvasTexture`. |
| **Layer 1: Active Street & Lot** | $4.5\text{--}22$ units | Queue path, Rival storefront facade, boss vehicles, fences, dumpsters, road markings, streetlamps. | Full PBR materials + contact blob shadows. |
| **Layer 2: Dense Midground** | $22\text{--}65$ units | Neighborhood silhouettes, billboards, sagging wooden power poles with catenary wires, rock outcrops, sagebrush, distant parked cars. | **Mandatory `THREE.InstancedMesh`** ($80+$ props in $3\text{--}5$ draw calls). |
| **Layer 3: Seamless $360^\circ$ Horizon Ring & Sky Dome** | $65\text{--}180$ units | **Zero void guarantee:** Giant open cylinder painted with distant mountain ridges, city skylines, water towers, and sunset clouds seated under a 3-stop **Gradient Sky Dome** (Zenith $\rightarrow$ Mid-Sky $\rightarrow$ Horizon Haze). | Costs only **$2$ draw calls total**, permanently hiding the world edge on every preset. |

#### Mandatory Anti-Void Engineering Rules
1. **Raised Perimeter Terrain Skirt:** Extend a low-poly perimeter skirt (radius $24 \rightarrow 95$ units) whose outer ring gently rises into desert dunes, rocky berms, or city curb embankments to seamlessly conceal the base of Layer 3.
2. **Color-Matched Exponential Fog (`THREE.FogExp2`):** Match fog color **identically** to the bottom horizon stop of the Sky Dome so Layer 2 silhouettes dissolve smoothly into atmospheric dust/haze.
3. **Zero-Cost Living Background Motion:** $4\text{--}6$ tiny instanced light-pairs gliding silently along a far highway strip (Stages 1–7), drifting low-poly cloud cards (`opacity: 0.35`), gentle vertex-sway on desert bushes, and rotating rooftop vents.
4. **Low-Preset Integrity:** Dropping to `LOW` graphics only thins Layer 2 instanced clutter density by $40\%$—it **NEVER** disables the Gradient Sky Dome, the $360^\circ$ Horizon Ring, or the Raised Perimeter Skirt.
5. **Strict Memory Disposal:** Every stage extends `BaseBackdrop` with `mount(scene)` and `dispose(scene)` calling `.geometry.dispose()`, `.material.dispose()`, and `.texture.dispose()` on stage switch.

### Per-Stage World & Deep Horizon Blueprint (Stages 1–8)

| Stage | Sky / Fog Palette & Lighting | Layer 1 (Active Lot) | Layer 2 (Instanced Midground) | Layer 3 ($360^\circ$ Far Horizon) |
| :--- | :--- | :--- | :--- | :--- |
| **1. To'hajiilee Desert** | Sky `#D99B66` $\rightarrow$ `#E8C39E`, Fog `#D9A77A`, harsh sun `#FFF3E0` (`1.6`). | Dirt track, folding lawn chairs, *Krazy Cake* plywood stand, drifting tumbleweed. | Stepped red-ochre rock ledges, yucca & sagebrush (`InstancedMesh`), wooden fence posts. | Sweeping **Sandia Mountain range**, flat-topped desert mesas, distant highway light-pairs. |
| **2. The Junkyard** | Golden haze `#C97A40` $\rightarrow$ `#5D4037`, Fog `#B87344`, low sun long shadows. | Crushed-car stacks, corrugated shed, Tuco's pulsing gold lowrider (`#D4AF37`). | Towering scrap walls, rusted crane silhouette, chain-link fences, floodlight poles. | Albuquerque industrial outskirts, water towers, transmission pylons, golden mesa ridge. |
| **3. The South Valley** | Dusk `#4A2545` $\rightarrow$ `#FF7043`, Fog `#3E273B`, sunset rim + flickering streetlamp. | Cracked strip-mall lot, buzzing neon *SalamanCafé* sign (`#FF5252`), Tio's patio. | Low-rise adobe storefronts, utility poles with drooping wires, taco umbrellas, distant sedans. | Warm dusk city rooftops, glowing highway overpass ramps, violet mountain silhouettes. |
| **4. Superstore Parking Lot** | Blinding midday `#4FC3F7` $\rightarrow$ `#E1F5FE`, Fog `#B3E5FC`, stark noon sun (`1.8`). | Asphalt stripes, stray shopping carts, concrete light poles, Twins' black sedan dead-center. | Rows of instanced parked SUVs, cart corrals, flanking strip-mall rooflines, heat-shimmer plane. | Suburban Albuquerque treeline, distant retail signs in soft haze, sun-bleached mountain ridge. |
| **5. Courthouse Plaza** | Crisp azure `#5C9CE6` $\rightarrow$ `#CFE2F3`, Fog `#BBD5EE`, clean daylight (`1.5`). | Pale marble tiles, tiered water fountain, boxwood hedges, Hamlindigo *BBM* glass facade. | Neoclassical colonnades, trimmed courtyard trees, wrought-iron lamps, luxury sedans, civic flags. | Downtown mid-rise office towers, glass courthouse spires, sunlit sky dome with cumulus bands. |
| **6. Industrial Laundry** | Twilight navy `#0F172A` $\rightarrow$ `#1E293B`, Fog `#0F172A`, sodium streetlights (`#FFCA28`). | *Lavandería Brillante* warehouse, silver exhaust ducts, red/yellow *Los Café Hermanos* marquee. | Neighboring warehouse bays, cylindrical silos, elevated steam pipes, chain-link docks. | Sodium-lit industrial skyline, blinking red radio towers, dark twilight mountain outline. |
| **7. The Desert Compound** | Pitch midnight `#0A0D0E` $\rightarrow$ `#16202A`, Fog `#0A0D0E`, harsh white floodlights (`#E0F7FA`). | Barbed-wire perimeter, shipping containers, parked pickups, moth-circled floodlight towers. | Perimeter watchtowers, earthen barbed-wire berms, parked biker muscle cars, burning oil drums. | Pitch-dark rocky canyon ridge under starry sky pierced by sweeping distant searchlights. |
| **8. Underground Superlab** | Indoor vault, Fog `#111820`, sterile overhead LED strips (`#E0F7FA`, `1.4`) + cyan underglow. | **Full Interior Swap:** Brushed-steel roastery, Gale's glowing **Vacuum Siphon Rig**, freight elevator. | Multi-tiered subterranean catwalks, giant stainless fermentation vats, color-coded overhead pipes. | Enclosed **$360^\circ$ vaulted concrete-and-steel cavern walls** receding into cool cyan mist. |

---

## 10. Agent Spec #6 — Graphics Settings & WebGL Performance Budget

Expose a 3-tier **Graphics Preset** selector in Settings (`LOW`, `MEDIUM`, `HIGH`) powered by `src/scene/GraphicsConfig.js`:

| Three.js / UI Parameter | `LOW` *(Budget Mobile)* | `MEDIUM` *(Default Mobile / Laptop)* | `HIGH` *(Desktop WebGL)* |
| :--- | :--- | :--- | :--- |
| **`renderer.setPixelRatio`** | `Math.min(dpr, 1.0)` | `Math.min(dpr, 1.5)` | `Math.min(dpr, 2.0)` |
| **`antialias`** | `false` | `true` | `true` |
| **`shadowMap.enabled`** | `false` *(baked contact blob shadows)* | `true` (`PCFShadowMap`) | `true` (`PCFSoftShadowMap`) |
| **Shadow Map Resolution** | N/A | $1024 \times 1024$ | $2048 \times 2048$ |
| **Max Dynamic Lights** | $2$ (Ambient + Directional) | $4$ (+ RV Interior + Accent) | $6$ (+ Bunsen + Blue Crema PointLight) |
| **Particle Pool Budget** | $25$ max sprites | $60$ max sprites | $140$ max sprites |
| **Procedural `CanvasTexture`** | $256 \times 256$ | $512 \times 512$ | $1024 \times 1024$ |
| **Glass / Transparency** | `MeshLambertMaterial` (`opacity: 0.45`) | `MeshStandardMaterial` transparent | `MeshPhysicalMaterial` (`roughness: 0.1`) |
| **Blue Crema Glow** | Emissive tint only | Emissive + single additive halo sprite | Emissive + dual halo + `PointLight` (`dist: 2.2`) |
| **Layer 2 Clutter Density** | $60\%$ *(Sky Dome + $360^\circ$ Ring ALWAYS ON)* | $85\%$ | $100\%$ + moving distant traffic |
| **HUD & Dialogue Panels** | **Opaque `#0E1315` (`0.96`), NO CSS blur** | Frosted `blur(6px)` | Frosted `blur(8px)` |
| **Draw-Call Ceiling** | $< 45$ draw calls | $< 68$ draw calls | $< 90$ draw calls |

### Mandatory Mobile & Stability Guardrails
* **Zero Heavy Post-Processing:** Never mount `UnrealBloomPass` or `EffectComposer` on `LOW` or `MEDIUM`; use additive billboard halo sprites for crisp, non-exaggerated WebGL glow.
* **Zero Per-Frame Allocations:** Pre-allocate particle pools, cups, and edibles at startup; never call `new THREE.Mesh()` inside `requestAnimationFrame`.
* **Auto-Detect & Adaptive Downgrade:** Default touch/small screens ($\le 920\text{ px}$) to `MEDIUM` (or `LOW` if `navigator.hardwareConcurrency <= 4`). If rolling 5-second FPS dips below $28\text{ FPS}$, display a non-blocking toast offering one-tap switch to `LOW`.
* **Mobile Landscape Lock:** Show frosted rotate-to-landscape overlay when `innerHeight > innerWidth` on touch devices, automatically pausing all shift/event timers.

---

## 11. Tutorials, The Blue Jar Dev Cheat Menu & Periodic-Table Credits

* **Shift 1 Interactive Tutorial (`TutorialManager.js`):** **Jesse Drinkman** walks players through Cup #1 via pulsing 3D station glow rings (`Grinder` $\rightarrow$ `Bunsen` $\rightarrow$ `Pipette` $\rightarrow$ `Window`) + glowing CSS spotlight cutouts over target HUD buttons, paired with Mode A focused DOM dialogue cards and a `SKIP TUTORIAL` pill. Parts 2–4 display single-card contextual intros only on the first encounter of each new mechanic.
* **The Blue Jar Developer Cheat Drawer (`DevCheatDrawer.js`):** Clicking the overhead **Blue Jar** $7$ times rapidly OR typing `HEISENBREW` on Title/Pause toggles the debug menu:
  * *Part 1:* `+$5,000 Cash`, `Refill Stock`, `Set Turf 95%`, `Force Spawn (Tuco / Lowrider Wave / Jolz & Duminiki / Desert Sprout)`, `Unlock All Companions & Secret Cats`, `Test Mode A & B Dialogue`, `Preview Part 1 Credits`.
  * *Parts 2–4 Add-ons:* `Set DEA Heat (0/50/95)`, `Trigger (Bell Rush / Jane / Hank Raid / Twins "1 MINUTE" / Skyler Burner Call / BBM Intern / Gale Critique / Jack Shakedown / Lydia Export)`, `Unlock Stages & Fixers`, `Preview Finale Credits`.
  * Stamps `usedDevTools: true` (shows `[DEV]` pause tag) and includes a 1-click **"Reset to Clean Save"** button.
* **Periodic-Table Ending Credits (`CreditsOverlay.js`):** Slow twilight 3D camera orbit around the parked RV (or Stage 8 Superlab in Part 4) with *Dusty Slide Guitar* playing, highlighting element tiles (`[Bo]osted By [Ca]ffeine Studios`, `[Br]ewing [Ba]d`, `[K]lasik 3D`, `[Li]lo's Garden`).

---

## 12. Clean Repository Structure (Tagged by Part)

```text
brewing-bad-3d/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.js                         # [PART 1] Bootstrap, game loop, visibility auto-pause
    ├── core/
    │   ├── RendererSetup.js            # [PORT from Klasik 3D] WebGL setup hooked to GraphicsConfig
    │   ├── GraphicsConfig.js           # [PART 1] LOW/MEDIUM/HIGH presets, .gfx-low & FPS watchdog
    │   ├── RaycastController.js        # [PORT from Klasik 3D] Pointer Events raycasting & step guards
    │   ├── MobileOrientationGuard.js   # [PORT from Klasik 3D] Landscape lock + timer pause
    │   ├── SaveManager.js              # [PART 1 -> v4] Forward-compatible localStorage & migration
    │   └── EventDirector.js            # [PART 1 -> Expanded] Cooldown queue & interrupt lockout
    ├── data/
    │   ├── ingredients.js              # [PART 1 -> Expanded] Beans, water, milk, reagents, edibles
    │   ├── recipes.js                  # [PART 1 -> Expanded] Step sequences & Phosphor SVG icon IDs
    │   ├── territories.js              # [PART 1 -> Expanded] 8-stage config, diorama palettes & locks
    │   ├── upgrades.js                 # [PART 1 -> Expanded] Lab gear, companions, fixers, turret
    │   └── NPCWardrobeConfig.js        # [PART 1 -> Expanded] Stage-unique customer palettes & behaviors
    ├── systems/
    │   ├── BalanceEngine.js            # [PART 1 -> Expanded] Purity, M_p, Heat, Laundering, Turf
    │   ├── ShiftManager.js             # [PART 1 -> Expanded] 35-cup loop, Freeplay, shift summary
    │   ├── TutorialManager.js          # [PART 1 -> Expanded] Shift 1 glow-rings & CSS spotlight cutouts
    │   ├── RivalBossController.js      # [PART 1 -> Expanded] Tuco -> Tio/Jane/Twins -> BBM/Gale -> Jack/Todd
    │   └── DEAInspectionManager.js     # [PART 2 -> Expanded] SUV, Hank raids, Stash & Burner Phone
    ├── scene/
    │   ├── WorldComposer.js            # [PART 1] 4-Layer Anti-Void Horizon, Sky Dome, FogExp2 & Instancing
    │   ├── RVInterior.js               # [PART 1 -> Expanded] 1986 RV shell, Blue Jar, Huell corner
    │   ├── CharacterAnimator.js        # [PART 1] Shared articulated rig, jitter, walk & emote loops
    │   ├── backdrops/                  # [PART 1 -> 4] Lazy-loaded Stage1Backdrop.js .. Stage8Superlab.js
    │   ├── JessePartner.js             # [PART 1 -> Expanded] Jesse NPC, tutorial guide, Jane pause
    │   ├── DesertCompanions.js         # [PART 1] Tortoise, Stray Cat, Coyote Pup
    │   ├── SecretCats.js               # [PART 1] Pixelilo (2D NearestFilter Sprite + Sprout) & Lilo 3D
    │   └── RemoteEspressoTurret.js     # [PART 4] Rear-hatch steam-cannon & microfoam VFX
    ├── stations/
    │   ├── GrinderStation.js           # [PART 1] Bean selector & hopper material swaps
    │   ├── BunsenBoiler.js             # [PART 1 -> Expanded] Flame, temp needle, Lilo +/-1C, debuffs
    │   ├── PipetteRack.js              # [PART 1] Dropper titration & Blue Crema emissive/halo shader
    │   ├── EdiblesStation.js           # [PART 1 -> Expanded] Desert edibles display tray
    │   ├── FloorboardStash.js          # [PART 2] Clickable floor hatch hiding Blue Crysta-Syrup
    │   ├── BurnerPhone.js              # [PART 2 -> Expanded] Twins "1 MINUTE" & Skyler >$1,000 calls
    │   └── VacuumSiphonRig.js          # [PART 4] Stage 8 Gale glass siphon (96.0% cup / 18s)
    ├── ai/
    │   ├── CustomerQueue.js            # [ADAPT from Klasik 3D] Queue, jitter, Tuco, Twins, Jolz/Duminiki
    │   └── StreetRunners.js            # [PART 1] Skinny Latte & Batcher BMX/moped bulk orders
    ├── audio/
    │   ├── AudioEngine.js              # [PART 1] Bus gains, auto-ducking & Dashboard Stereo switcher
    │   └── SFXSynth.js                 # [PART 1 -> Expanded] Procedural Web Audio SFX + haptics bridge
    └── ui/
        ├── icons.js                    # [PART 1] Inline <svg><symbol> Phosphor Duotone + 6 Custom SVGs
        ├── UIManager.js                # [PART 1] Single modal stack, Esc handler, raycast lock & hotkeys
        ├── DialogueManager.js          # [PART 1] Native-DPI DOM Pop-Up Engine (Mode A & Mode B)
        ├── WorldToScreenTracker.js     # [PART 1] translate3d 3D-to-DOM projection (order/EMPTY/floating tags)
        ├── TitleScreen.js              # [PART 1] BoostedByCaffeine loader + Twilight RV title
        ├── HUDController.js            # [PART 1 -> Expanded] Safe-area HUD, Dump Cup, pips & Keyfob
        ├── RecipeWindshield.js         # [ADAPT from Klasik 3D] Collapsible pinned windshield recipe card
        ├── PantryDrawer.js             # [PART 1 -> Expanded] 340px 4-tab RV Pantry, restock, Mike AUTO
        ├── TurfMapModal.js             # [PART 1 -> Expanded] Split-pane SVG map + 16:9 procedural diorama
        ├── FixerShopModal.js           # [PART 1 -> Expanded] Gear, Companions, Saul, Mike, Huell & A1A
        ├── DailyManifestModal.js       # [PART 1 -> Expanded] Animated shift ledger & A1A Car Wash toggle
        ├── DevCheatDrawer.js           # [PART 1 -> Expanded] Blue Jar Lab Debug Drawer
        └── CreditsOverlay.js           # [PART 1 -> Expanded] Periodic-table twilight orbit credits
```

---

## 13. Phased Implementation Roadmap (4 Parts)

### PART 1 (`v1.0`): *The Desert Hustle* (Stages 1–2 + Anti-Void World + Full UI Stack + Easter Eggs)

#### Phase 1.0: Scaffolding, Web APIs, Graphics Presets, Core Ports & Save System
* **Files:** `package.json`, `vite.config.js`, `src/core/GraphicsConfig.js`, `src/core/RendererSetup.js`, `src/core/RaycastController.js`, `src/core/MobileOrientationGuard.js`, `src/core/SaveManager.js`, `src/core/EventDirector.js`
* **Tasks:** Initialize Vite + Three.js (`base: './'`); implement `LOW`/`MEDIUM`/`HIGH` presets, `.gfx-low` toggle, and FPS watchdog; port *Klasik 3D* Pointer Events raycasting (`e.stopPropagation()` guard) and landscape overlay; wire Page Visibility auto-pause, Fullscreen toggle, and feature-detected Vibration haptics; build `v1` forward-compatible `SaveManager` (`try/catch`) and $35\text{ s}$ single-lock `EventDirector`.
* **Verification:** `npm run build` succeeds; switching Graphics Presets updates `pixelRatio`, shadows, and `.gfx-low` opaque HUD live; switching browser tabs pauses shift timer automatically; `EventDirector` rejects overlapping dispatches.

#### Phase 1.1: Part 1 Data Schemas, Wardrobe Config & `BalanceEngine`
* **Files:** `src/data/ingredients.js`, `src/data/recipes.js`, `src/data/territories.js`, `src/data/upgrades.js`, `src/data/NPCWardrobeConfig.js`, `src/systems/BalanceEngine.js`, `src/systems/ShiftManager.js`
* **Tasks:** Define Part 1 pantry, recipes (mapped to Phosphor/custom SVG IDs), Stages 1–2 ($650$ / $1{,}400$ HP) + Stages 3–8 diorama metadata & `comingSoon` previews, and Stages 1–2 customer wardrobes. Implement `BalanceEngine.calculateCup()` with $P$, $M_P$, Chili-P $72.0\%$ cap, Tuco zero-Chili-P & $\ge 75\%$ validation, Lilo 3D $\pm 1^\circ\text{C}$ sweet spot, and Pixelilo clean-cup bonus.
* **Verification:** Unit assertions verify $99.1\%$ Blue Crema $= 4.31\times$, Chili-P triggers `tucoRage: true`, Lilo 3D accepts $91^\circ\text{C}$ and $97^\circ\text{C}$, and Stage 2 $100\%$ Turf emits Part 1 Victory.

#### Phase 1.2: 4-Layer Anti-Void World Composer, RV Interior, Stations & Blue Jar
* **Files:** `src/scene/WorldComposer.js`, `src/scene/RVInterior.js`, `src/scene/backdrops/Stage1Desert.js`, `src/scene/backdrops/Stage2Junkyard.js`, `src/stations/*` (Grinder, Bunsen, Pipette, Edibles), `src/ui/DevCheatDrawer.js`
* **Tasks:** Build `WorldComposer.js` (Gradient Sky Dome, $360^\circ$ Horizon Silhouette Cylinder, Raised Perimeter Skirt, color-matched `FogExp2`, `InstancedMesh` midground + distant highway lights). Build RV interior ($120^\circ$ workflow), Stage 1 & 2 backdrops, interactive Bunsen/Pipette mini-games, dimmed empty-jar states, and 7-click **Blue Jar** debug drawer.
* **Verification:** Switching from `HIGH` to `LOW` retains a complete, void-free horizon under $45$ draw calls; full drink craft runs at $60\text{ FPS}$ with step-skipping guards; Blue Jar opens debug drawer cleanly.

#### Phase 1.3: Character Rig, Tuco Taste Tests, Jolz & Duminiki, Secret Cats & Audio
* **Files:** `src/scene/CharacterAnimator.js`, `src/ai/CustomerQueue.js`, `src/ai/StreetRunners.js`, `src/systems/RivalBossController.js`, `src/scene/JessePartner.js`, `src/scene/DesertCompanions.js`, `src/scene/SecretCats.js`, `src/audio/AudioEngine.js`, `src/audio/SFXSynth.js`
* **Tasks:** Implement articulated low-poly characters with Stage 1–2 unique outfits and withdrawal jitter; wire Tuco Cut-In Taste Tests & Lowrider Waves; wire **Jolz & Duminiki** ($\ge 95\%$ unlocks **Lilo 3D**), **Desert Sprout** (unlocks 2D `NearestFilter` **Pixelilo**), Street Runners, Desert Companions, and procedural Web Audio SFX + 3-station Dashboard Stereo.
* **Verification:** Serving Tuco Chili-P cracks boiler for $15\text{ s}$; serving Tuco $80\%$ Cartel Reserve grants $+\$150$ and $10\text{ s}$ $2\times$ tips; Jolz & Duminiki unlock Lilo 3D; Pixel Sprout unlocks crisp pixel-art Pixelilo.

#### Phase 1.4: Phosphor SVG Sprite Sheet, HUD, Turf Map Diorama, Pantry Drawer, DOM Dialogue, Tutorial & Credits
* **Files:** `src/ui/icons.js`, `src/ui/UIManager.js`, `src/ui/DialogueManager.js`, `src/ui/WorldToScreenTracker.js`, `src/systems/TutorialManager.js`, `src/ui/TitleScreen.js`, `src/ui/HUDController.js`, `src/ui/RecipeWindshield.js`, `src/ui/PantryDrawer.js`, `src/ui/TurfMapModal.js`, `src/ui/FixerShopModal.js`, `src/ui/DailyManifestModal.js`, `src/ui/CreditsOverlay.js`
* **Tasks:** Inject zero-emoji Phosphor Duotone + 6 Custom SVG sprite sheet (`<svg><symbol>`); build `UIManager` modal stack & `@media (pointer: coarse)` desktop hotkeys; build safe-area HUD with 1-tap **Dump Cup**, notification pips, floating window pop-ups, and `translate3d` projected bubbles; build $340\text{ px}$ 4-tab **RV Pantry Drawer**; build split-pane **Turf Map** with procedural $16:9$ stage dioramas and `COMING IN PART 2 — v1.2` locks; build Mode A/B DOM dialogue, Shift 1 spotlight tutorial, Daily Manifest ledger, Part 1 Credits orbit, and Freeplay loop.
* **Verification:** On `LOW` graphics at $812 \times 375$ mobile landscape: zero emojis present; all Phosphor Duotone & custom SVGs render crisply; tapping HUD/Pantry/Turf Map never clicks through to 3D stations; Mode A/B dialogue cards stay opaque (`#0E1315`), high-contrast ($> 14:1$), and legible; hotkey badges hide automatically on touch devices.

---

### PART 2 (`v1.2`): *Cartel Retaliation* (Stages 3–4, DEA Heat & Salamancafe Twins)

#### Phase 2.1: Save `v2` Migration, DEA Heat & Part 2 Pantry
* **Tasks:** Migrate `v1` $\rightarrow$ `v2` saves (auto-unlocking Stage 3 for Part 1 finishers); activate persistent DEA Heat ($\Delta H_{\text{cup}}$, $-8.0$ decay, $25\%/50\%/75\%/100\%$ tiers), Pantry `CONTRABAND` + `EXPOSED`/`STASHED` badges for Blue Crysta-Syrup, and *Ricin-amon Dust* / *Tio's Triple-Ding Cortado*.
* **Verification:** Part 1 Freeplay saves load seamlessly with Stage 3 unlocked; $100\%$ Heat impounds RV ($50\%$ cash seized, resets Heat to $40\%$).

#### Phase 2.2: Floorboard Stash, Burner Phone & DEA Spot Checks
* **Files:** `src/systems/DEAInspectionManager.js`, `src/stations/FloorboardStash.js`, `src/stations/BurnerPhone.js`
* **Tasks:** Implement hinged Floorboard Stash, vibrating Burner Phone (with Android haptic pulse), HUD bottom-right tactical Stash trigger, and **ASAC Hank Brew-der** $25\text{ s}$ Spot Checks (`50%+` Heat) routed through `EventDirector` with $-6\text{ dB}$ audio ducking and Mode B threat callouts.
* **Verification:** Closing Stash before Hank arrives updates Pantry chip to `STASHED` and prevents $-\$250$ / $-15\%$ Turf fine; `EventDirector` prevents Hank raids from overlapping Twin ambushes.

#### Phase 2.3: Stages 3–4 4-Layer Backdrops, Tio, Jane & Twins Standoff
* **Files:** `src/scene/backdrops/Stage3SouthValley.js`, `src/scene/backdrops/Stage4ParkingLot.js`
* **Tasks:** Build Stage 3 & 4 anti-void backdrops and unique customer wardrobes; wire **Tio's Bell Rush**, **Jane's** motorcycle visit (Jesse pause + Gothic Latte Art buff), and the **Salamancafe Twins** (`"1 MINUTE"` Burner Phone alert $\rightarrow$ queue freeze $\rightarrow$ crisp `translate3d` projected DOM **icon-only Phosphor/Custom SVG bubbles** $\rightarrow$ $5\text{ s}$ sync window / Silver Tamper-Axe). Add Part 2 Blue Jar cheats and `COMING IN PART 3 — v1.4` locks.
* **Verification:** Both Twin cups served within $5\text{ s}$ grant $+\$220$ & $+12\%$ Turf; missing sync triggers Tamper-Axe queue wipe; Stage 3–4 horizons show zero void on `LOW`.

---

### PART 3 (`v1.4`): *The Corporate Empire* (Stages 5–6, Fixers & A1A Laundering)

#### Phase 3.1: Save `v3` Migration, Laundering Math & Corporate Pantry
* **Tasks:** Migrate `v2` $\rightarrow$ `v3`; activate Unexplained Income Heat ($>\$400$ raw cash $= +8.0$ Heat + pulsing HUD `DIRTY` cash badge), **A1A Car Wash** ($10\%$ fee, $-14.0$ overnight Heat), **Saul** bribe scaling ($1.4^n$), **Huell** $75\%$ impound protection, and Part 3 recipes/edibles (*Stevia*, *Hamlindigo Blue*, *Lydia's Corporate Drip*, *Hermanos Nitro*).
* **Verification:** Laundering $\$500$ returns $\$450$ and scrubs $-14.0$ Heat; Huell cuts impound cash loss from $50\%$ to $25\%$.

#### Phase 3.2: Fixer Shop, A1A Manifest Toggle, Mike Auto-Restock, Huell & Skyler Calls
* **Tasks:** Expand `FixerShopModal.js` (**Saul**, **Mike**, **Huell** $\$450$ add-on, **A1A Car Wash** $\$600$) and `DailyManifestModal.js` with A1A Laundering toggle; activate **`AUTO — MIKE`** Pantry badges (auto-refill $< 20\%$); mount **Huell** & cash pallet in RV rear-left; wire **Skyler's** mid-shift Burner Phone call (`unlaunderedCash > 1000`, HUD tactical Answer button + Fixer freeze penalty).
* **Verification:** Ignoring Skyler locks Fixer Shop next shift; Mike auto-restocks and halves pushback; Huell triggers 1 Streak Save per shift (*"Reasonably."*).

#### Phase 3.3: Stages 5–6 4-Layer Backdrops, BBM Interns, Gus & Gale Critique
* **Files:** `src/scene/backdrops/Stage5Courthouse.js`, `src/scene/backdrops/Stage6Laundry.js`
* **Tasks:** Build Stage 5 & 6 anti-void backdrops and Attorney/Worker wardrobes; wire BBM Intern poaching (blocked by Saul), Gus's perfectionist AI, and **Gale Brew-tticher's** opera critique ($-15\%$ boiler; $99.1\%$ cup $= +10\%$ Turf). Add Part 3 Blue Jar triggers and `COMING IN PART 4 — v1.6` locks.
* **Verification:** Serving Gale $99.1\%$ clears debuff and jumps Turf $+10\%$; Saul stops intern poaching; Stage 5–6 sky domes and skylines render void-free on `LOW`.

---

### PART 4 (`v1.6`): *The Final Brew* (Stage 7 Finale, Stage 8 Superlab & Grand Credits)

#### Phase 4.1: Save `v4` Migration, Stage 7 Purity Floor & Lydia Contracts
* **Tasks:** Migrate `v3` $\rightarrow$ `v4`; activate Stage 7 `minAcceptedPurity: 85` (Todd knockoff rejection Mode B bark), Pantry **Czech Export Crate** counter (`0/5`), and `BalanceEngine.evaluateLydiaOrder()` for exact 3-Stevia validation and 5-cup $95\%+$ contracts ($+\$500$, $+12\%$ Turf; fail $= +15$ Heat).
* **Verification:** Stage 7 rejects $82\%$ cups and accepts $88\%$ cups; 5-cup Czech Export awards $+\$500$ & $+12\%$ Turf; wrong Stevia count spikes Heat $+15$.

#### Phase 4.2: Stage 7 Desert Compound, Shakedowns & Remote Espresso Turret
* **Files:** `src/scene/backdrops/Stage7Compound.js`, `src/scene/RemoteEspressoTurret.js`
* **Tasks:** Build Stage 7 pitch-midnight anti-void compound backdrop and Biker wardrobes; wire **Uncle Jack's** $60\text{ s}$ shakedown ($-20\%$ Madrigal beans, $-\$75$ cash blocked by Huell) and $\$1{,}200$ **Remote Espresso Turret** + HUD Keyfob (`ico-turret-keyfob`, microfoam blast, cancels heist, $15\text{ s}$ $2\times$ Turf frenzy).
* **Verification:** Pressing Keyfob blasts pickup with pooled foam sprites, saves beans, and doubles Turf for $15\text{ s}$.

#### Phase 4.3: Stage 8 Underground Superlab, Gale's Siphon Rig & Grand Finale Credits
* **Files:** `src/scene/backdrops/Stage8Superlab.js`, `src/stations/VacuumSiphonRig.js`
* **Tasks:** Build Stage 8 vaulted stainless-steel **Underground Superlab** interior swap (enclosed $360^\circ$ cavern horizon), Export Courier wardrobes, and **Gale's Automated Vacuum Siphon Rig** ($96.0\%$ cup every $18\text{ s}$); unlock the full **Periodic-Table Grand Finale Credits** in `CreditsOverlay.js`.
* **Verification:** Conquering Stage 7 rolls Grand Finale Credits cleanly and unlocks Stage 8 Endless Mode with Gale's Siphon running smoothly at $60\text{ FPS}$ on desktop and stable FPS on `LOW` mobile.

---

## 14. Mandatory Directives for AI Coding Agents

1. **Build Strictly One Part at a Time:** Complete and pass every verification test in **Part 1 (`v1.0`)** before writing Part 2, 3, or 4 code.
2. **Zero Emojis — Phosphor Duotone + 6 Custom SVGs Only:** Every icon across the HUD, Recipe Book, Pantry Drawer, Turf Map, and Twins' bubbles MUST reference the bundled `<svg><symbol>` sprite sheet in `src/ui/icons.js`. Never use emoji characters or external icon font CDNs.
3. **Never Leave a Far-Away Void:** Every stage backdrop MUST extend `WorldComposer`'s 4-layer stack (Tactile Foreground + Active Lot + Instanced Midground + Raised Perimeter Skirt + $360^\circ$ Horizon Cylinder + Gradient Sky Dome + color-matched `FogExp2`).
4. **Keep Dialogue & Order Bubbles 100% Native-DPI DOM:** Never render text dialogue, portraits, or Twin order icons onto Three.js `CanvasTexture`s—route all speech and `translate3d`-projected head-bubbles through `DialogueManager.js` and `WorldToScreenTracker.js`.
5. **Isolate UI & 3D Input via `UIManager.js`:** Every HUD bar and modal MUST call `e.stopPropagation()` on pointer events, pause timers cleanly while a modal is stacked, and hide desktop hotkey badges on touch screens via `@media (pointer: coarse)`.
6. **Enforce `BalanceEngine.js` as Single Source of Truth:** Zero scattered payout, purity, heat, laundering, or dominance math inside UI or scene files.
7. **Route All Timed Interrupts Through `EventDirector.js`:** Never create raw independent `setInterval` hazard loops that can collide with DEA raids, Twin ambushes, or rare Easter-egg visits.
8. **Keep the Blue Jar Synchronized:** Every new NPC, stage, or event added in Parts 1–4 must immediately get a 1-click test button in `DevCheatDrawer.js`.