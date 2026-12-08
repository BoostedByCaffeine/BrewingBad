# Brewing Bad (`[Br]ewing [Ba]d`) — Master Implementation Plan & Agent Blueprint (WebGPU Edition)

> **Slogan:** *"Pure roasts. Bad intentions."*  
> **Studio:** BoostedByCaffeine Studios (`@boosted_by_caffeine_studios`)  
> **Genre:** First-Person 3D Chemistry-Barista & Turf-War Simulation (Three.js `r187+` WebGPU/TSL + Vite + Vanilla JS)  
> **Platform Strategy:** **Desktop Web-First** flagship experience (full widescreen PBR, WebGPU + TSL `RenderPipeline`, single-pass MRT Selective Bloom, and GPU compute particles). **Mobile / Android APK port is deferred** until all 4 Parts are complete on desktop web—protected automatically by `WebGPURenderer`'s built-in WebGL2 fallback and decoupled modular architecture.  
> **Architecture Strategy:** Clean repository using **Selective Module Extraction** from *Klasik 3D*, structured into a **4-Part Expansion Model (2 Stages per Part)** with a **4-Layer Anti-Void Horizon System**, **Zero-CDN Native-DPI HTML5/SVG HUD & UI Stack** (Phosphor Duotone + 6 Custom SVGs, zero emojis), **Native-DPI Pop-Up Dialogue Engine**, and a **Flagship Procedural PBR Character & Vehicle Asset Library**.

---

## 1. The 4-Part Expansion Strategy & Player Lifecycle

Splitting *Brewing Bad* into **four compact 2-stage expansions** isolates each major engineering layer so solo playtesting and AI coding sessions stay focused, prevent token burn, and eliminate bug fatigue.

| Release | Expansion Title | Stages & Competitors | Core Systems Introduced | Relative Complexity |
| :--- | :--- | :--- | :--- | :--- |
| **Part 1 (`v1.0`)** | **The Desert Hustle** *(Core Launch)* | **1.** To'hajiilee Desert (*Krazy-Bake*)<br>**2.** The Junkyard (*Tuco Salamancafe*) | `WebGPURenderer` + TSL `RenderPipeline` + MRT Selective Bloom, 3D 1986 Bounder RV, 4-Layer Anti-Void Horizon (`WorldComposer`), Flagship Procedural Character/Vehicle Rigs (Walter, Jesse, Krazy-Bake, Batcher + Moped, Skinny Latte + BMX, Tuco + Gold Lowrider, Secret NPC Variants), Native-DPI HUD, Phosphor Duotone + 6 Custom SVGs, Split-Pane Turf Map Preview, RV Pantry Drawer, `UIManager`, DOM Dialogue (`DialogueManager`), Bunsen boiler, Pipette titration, TSL Blue Crema shader, Purity & Turf math, Tuco Cut-In Taste Test & Lowrider Waves, `EventDirector`, **Shift 1 Tutorial**, **Blue Jar Dev Menu**, **Jolz & Duminiki**, **Pixelilo & Lilo 3D**, Desktop Graphics Presets, Part 1 Credits & Freeplay. | $1.3\times$ *Klasik 3D* |
| **Part 2 (`v1.2`)** | **Cartel Retaliation** *(Heat & Ambush)* | **3.** The South Valley (*Tio Salaman-café*)<br>**4.** Superstore Parking Lot (*Salamancafe Twins*) | Persistent **DEA Heat** & **ASAC Hank Brew-der** Spot Checks, **Floorboard Stash** (`EXPOSED`/`STASHED`), **Tio's Bell Rush**, **Jane Margo-latte** visit, **Burner Phone** `"1 MINUTE"` warning, **Twins Silent Icon-Only Dual Orders** ($5\text{ s}$ sync window & Silver Tamper-Axe). | $1.9\times$ *Klasik 3D* |
| **Part 3 (`v1.4`)** | **The Corporate Empire** *(Law & Logistics)* | **5.** Courthouse Plaza (*Howeird Hamlin / BBM*)<br>**6.** Industrial Laundry (*Gus Frappé & Gale*) | **Fixer Shop** (**Saul Brewman**, **Mike Ermanroast** `AUTO` restock, **Huell Bean-ineaux**), **Skyler Roast's A1A Car Wash** cash laundering & Burner Phone checks, BBM intern poaching, Gus perfectionist AI, **Gale's** $96.0\%$ critique event. | $2.5\times$ *Klasik 3D* |
| **Part 4 (`v1.6`)** | **The Final Brew** *(Endgame & Endless)* | **7.** The Desert Compound (*Uncle Jack, Todd, Lydia*)<br>**8.** Underground Superlab (*Endless Mode*) | **Todd's** $85.0\%$ Purity Floor, **Uncle Jack's** Compound Shakedowns & **Remote Espresso Turret**, **Lydia's** Stevia stress tests & Czech Export crates, Stage 8 Superlab interior swap, **Gale's Automated Vacuum Siphon Rig**, Full Grand Finale Credits. | $3.0\times$ *Klasik 3D* |
| **Post-1.6 (`v2.0`)** | **Mobile & APK Port** *(Deferred)* | All 8 Stages | Touch-first controls, responsive mobile HUD scaling, landscape orientation lock, Android haptics, and mobile WebGL2/WebGPU quality tiers—added cleanly once all 4 Parts are complete on desktop web. | Port Layer |

### How Each Part Treats Players Who Beat the Current Cap

When a player conquers the final stage of an active release, the game never hits a flat dead end:

1. **Milestone Victory Screen & Cliffhanger Teaser:** Shows a full run summary (Total Cups Brewed, Highest Purity $\%$, Total Cash Earned), rolls a brisk $15\text{ s}$ periodic-table credit card, and delivers an in-universe teaser:
   * *End of Part 1 (`v1.0`):* *"You beat Tuco at the Junkyard. Word just crossed the border—Tio and the Twins are on their way. **Part 2: Cartel Retaliation — Coming Soon.** Your cash, unlocks, and save file carry over."*
   * *End of Part 2 (`v1.2`):* *"You survived the Twins. Now the suits at Courthouse Plaza and Los Café Hermanos want a piece of your blue formula. **Part 3: The Corporate Empire — Coming Soon.**"*
   * *End of Part 3 (`v1.4`):* *"Gus Frappé is out of business. One last crew in the desert is copying your blue crema—badly. **Part 4: The Final Brew — Coming Soon.**"*
2. **Locked Future Turf Nodes:** The Turf Map always renders the next expansion's two territories as frosted silhouette nodes stamped `COMING IN PART 2 — v1.2` / `v1.4` / `v1.6`.
3. **Seamless Freeplay Mode:** Clicking **`CONTINUE BREWING (FREEPLAY)`** drops players back into unlocked stages indefinitely to hunt secret Easter-egg cats (**Pixelilo** & **Lilo 3D**), spot the **Secret NPC** variants, chain $99.1\%$ streaks, unlock all companions, and stockpile cash for the next update.
4. **Forward-Compatible Save File (`v1` $\rightarrow$ `v4`):** Part 1's `SaveManager.js` ships with `saveVersion: 1` and pre-reserved keys (`deaHeat`, `hasCarWash`, `hasHuell`, `hasEspressoTurret`, `graphicsPreset`, `usedDevTools`) so future updates migrate cleanly without losing progress.

---

## 2. Full Cast, Rivals, Fixers, Companions & Studio Easter Eggs

### Main Cast & Syndicates

| Part | Original Inspiration | *Brewing Bad* Name | Asset Status | Gameplay Role & Mechanic Summary |
| :--- | :--- | :--- | :--- | :--- |
| **Part 1** | **Walter White** | **Walter Roast** (*Heisenbrew*) | **Built** (`walterRoast.js`) | **Player Character (First-Person + 3D Portrait Bust).** Operates RV lab stations, stash hatch, burner phone, turret keyfob, and territory shop. |
| **Part 1** | **Jesse Pinkman** | **Jesse Drinkman** | **Built** (`jesseDrinkman.js`) | **Brewing Partner & Tutorial Guide.** Guides Shift 1 tutorial, bobs to Dashboard Stereo BPM, pumps fist on 5-cup streaks; leans to window while Jane visits in Part 2. |
| **Part 1** | **Krazy-8** | **Krazy-Bake** | **Built** (`krazyBake.js`) | **Stage 1 Rival (Krazy Cake).** Stands outside plywood shack tossing stale donut props; slumps in defeat at $100\%$ Turf. |
| **Part 1** | **Badger** | **Batcher** | **Built** (`batcher.js`) | **Street Runner (Moped).** Arrives at the side window on a vintage terracotta moped with bulk 3-cup thermos orders granting flat Turf Dominance spikes. |
| **Part 1** | **Skinny Pete** | **Skinny Latte** | **Built** (`skinnyLatte.js`) | **Street Runner (20" BMX).** Pedals up to the side window on a matte-black/crimson BMX bike with a front wire basket of 3-cup thermoses. |
| **Part 1** | **Tuco Salamanca** | **Tuco Salamancafe** | **Built** (`tucoSalamancafe.js`) | **Stage 2 Rival (The Junkyard) + Pulsing Gold Lowrider.** Twice per shift cuts to the front demanding $\ge 75\%$ Cartel Reserve or Blue Crema with **zero Chili-P**. Fail pounds counter ($0.3\text{ s}$ camera shake, cracks Bunsen valve $-30\%$ boiler speed for $15\text{ s}$, $-8\%$ Turf); pass throws head back with silver grill flash & slams cash ($+\$150$, $+10\%$ Turf, $10\text{ s}$ $2\times$ tip Hype Frenzy). |
| **Part 1** | **Studio Secret Cameo** | **Secret NPC** *(4 Variants)* | **Built** (`secretNpc*.js`) | **Rare Studio Easter-Egg Customer.** Spawns randomly across stages in one of 4 variants (Base Hood-Down, Caramel Polo Cap, Skater Helmet + Shades, or Carhartt Beanie + Hiking Glasses + Vans *AM* Backpack). Gives a cool chin-up nod greeting (`triggerNodGreeting`), orders clean specialty coffee, and awards bonus tips. |
| **Part 2** | **Hector Salamanca** | **Tio Salaman-café** | Planned | **Stage 3 Rival (SalamanCafé Family).** Rings brass bell (*DING DING DING!*) every $45\text{ s}$, doubling withdrawal decay for $12\text{ s}$. |
| **Part 2** | **Jane Margolis** | **Jane Margo-latte** | Planned | **Indie Latte Artist (Stage 3+).** Visits once per shift on a motorcycle, pausing Jesse. Serving grants **Gothic Latte Art** ($+35\%$ tips, $-25\%$ decay for $5$ cups); missing slows Jesse by $50\%$ for the shift. |
| **Part 2** | **ASAC Hank Schrader** | **ASAC Hank Brew-der** | Planned | **Head of DEA (Decaf Enforcement Agency).** Conducts $25\text{ s}$ spot checks at $50\%+$ Heat; fines $-\$250$ and $-15\%$ Turf if Blue Crysta-Syrup isn't hidden in the Floorboard Stash. |
| **Part 2** | **Leonel & Marco** | **Salamancafe Twins** | Planned | **Stage 4 Rivals (Superstore Parking Lot).** Trigger `"1 MINUTE"` Burner Phone alert ($10\text{ s}$ prep), freeze queue, and demand **two identical icon-only high-purity cups within a $5\text{ s}$ sync window**. Pass $= +\$220$ & $+12\%$ Turf; fail $=$ **Silver Tamper-Axe** wipes active queue & $-12\%$ Turf. |
| **Part 3** | **Howard Hamlin** | **Howeird Hamlin** | Planned | **Stage 5 Rival (Brewing Brewing McGill / BBM).** Sells overpriced "Hamlindigo Blue" pour-overs and dispatches intern poachers to siphon your queue. |
| **Part 3** | **Saul Goodman** | **Saul Brewman** | Planned | **Legal Fixer.** Paid bribe clears $-35$ DEA Heat (cost scales by $1.4^n$) and blocks BBM intern poaching. |
| **Part 3** | **Skyler White** | **Skyler Roast** | Planned | **A1A Car Wash Bookkeeper.** Unlocks $\$600$ **A1A Car Wash** ($10\%$ fee cancels $+8$ Unexplained Income Heat and scrubs $-6$ extra Heat); calls Burner Phone mid-shift if unlaundered cash exceeds $\$1{,}000$. |
| **Part 3** | **Huell Babineaux** | **Huell Bean-ineaux** | Planned | **Saul's Heavy & Safe-House Vault.** $\$450$ add-on (requires Saul): protects $75\%$ of cash on $100\%$ Heat impounds, blocks Uncle Jack's $\$75$ cash skim, and provides $1$ **Pickpocket Streak Save** per shift (*"Reasonably."*). |
| **Part 3** | **Mike Ehrmantraut** | **Mike Ermanroast** | Planned | **Security & Logistics Fixer.** Auto-restocks depleted beans/milk (below $20\%$), halves end-of-shift rival pushback, and bounces rowdy customers. |
| **Part 3** | **Gus Fring** | **Gus Frappé** | Planned | **Stage 6 Rival (Los Café Hermanos).** Zero-error AI rival requiring $95\%+$ purity combos to out-earn. |
| **Part 3 / 4** | **Gale Boetticher** | **Gale Brew-tticher** | Planned | **Stage 6 Sub-Boss & Stage 8 Automator.** Visits twice per shift humming opera ($-15\%$ boiler speed). Serving $99.1\%$ Blue Crema deals $+10\%$ instant Turf Dominance. Unlocks **Automated Vacuum Siphon Rig** in Stage 8. |
| **Part 4** | **Lydia Rodarte-Quayle** | **Lydia Roaste-Quayle** | Planned | **Global Logistics Broker & VIP.** Offers **Czech Export Contracts** ($5$-cup $95\%+$ batches for $+\$500$ & $+12\%$ Turf) with strict 3-Stevia validation ($+15$ Heat on failure). |
| **Part 4** | **Uncle Jack Welker** | **Uncle Jack Brewker** | Planned | **Stage 7 Final Boss (The Desert Compound).** Launches $60\text{ s}$ pickup shakedowns stealing $20\%$ Madrigal beans and $\$75$ cash unless blasted by the **Remote Espresso Turret**. |
| **Part 4** | **Todd Alquist** | **Todd Al-grist** | Planned | **Stage 7 Copycat Rival.** Floods turf with cloudy $74.0\%$ knockoff blue coffee, enforcing an **$85.0\%$ Purity Floor** on Stage 7 customers. |

### Unlockable Desert Companions & Studio Easter Eggs (Introduced in Part 1)

* **Desert Companions:**
  * **Cartel Tortoise:** Slows customer withdrawal decay by $15\%$.
  * **Junkyard Stray Cat:** Reduces DEA Heat gain by $15\%$ (Part 2+) and adds $+5\text{ s}$ early warning before ASAC Hank arrives.
  * **Desert Coyote Pup:** Increases cash tip payouts by $+20\%$ on streaks of $5$ or more cups.
* **Boosted By Caffeine Universe Easter Eggs:**
  * **Jolz & Duminiki (*Klasik 3D* Nod):** Rare couple walking NPCs ($8\%$ spawn chance per shift from Stage 2+, guaranteed once every $4$ shifts until Lilo 3D is unlocked). Order a double artisanal cup (no Chili-P), generate $0$ Heat, and lower Heat by $-3.0$.
  * **Pixelilo (*Lilo's Garden* Nod):** Crisp 2D pixel-art sprite (`THREE.Sprite` with `THREE.NearestFilter`) perched on the windowsill. Unlocked via **The Desert Sprout Event** (clicking a rare glowing pixel flower outside the RV while serving a clean zero-heat batch). **Buff (*Cozy Aura*):** Slows withdrawal decay by $10\%$ and adds $+10\%$ tips on clean (non-Blue Crema) orders.
  * **Lilo 3D (*Klasik 3D* Final Cat Nod):** Classic smooth low-poly 3D cat curled beside the Dashboard Stereo. Unlocked via **Barista's Respect Event** (serving **Jolz & Duminiki** a cup rated $\ge 95.0\%$ Purity). **Buff (*Master Barista's Blessing*):** Widens the Bunsen Burner sweet spot by $\pm 1^\circ\text{C}$ ($91^\circ\text{C}\text{--}97^\circ\text{C}$).
  * **Secret NPC (4 Variants):** Rare traveler cameo spawning in one of 4 outfits (`secretNpc.js`, `secretNpcPoloCap.js`, `secretNpcSkater.js`, `secretNpcHiker.js`) for bonus tips and zero Heat.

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
| **Reagent** | **Blue Crysta-Syrup** | Part 1 (Stage 2) | Emissive cyan crema (MRT bloom); unlocks $99.1\%$ (`CONTRABAND` Part 2+) | $99.1\%$ | $+2.2$ |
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
* **Priority Preservation:** `DEA_SPOT_CHECK`, `TWINS_AMBUSH`, and `COMPOUND_SHAKEDOWN` pause passive rare-encounter timers (**Jolz & Duminiki**, **Desert Sprout**, **Secret NPC**) until resolved so players never lose a rare Easter egg to a raid.

---

## 5. Agent Spec #1 — Flagship Procedural Character & Vehicle Asset Library

### Global 3D Character Standard (Upgraded from Primitives)
* **WebGPU Namespace Mandate:** Every asset module MUST import exclusively from `import * as THREE from 'three/webgpu'`. Never mix `'three'` and `'three/webgpu'` in the same bundle.
* **Flagship Procedural PBR Standard:** Named cast members are built as self-contained ES modules (`src/assets/characters/*.js`) featuring:
  * Vertex-sculpted `64×48` anatomical heads with UV-aligned `512×512` procedural face textures (iris catchlights, orbital shading, realistic stubble/hairlines).
  * Smooth seam-welded cloth tubes (`weldTubeSeamNormals`), closed-shoulder upper torsos (zero hollow shoulder cutouts), and surface-hugging patches (`createSurfacePatchGeometry`).
  * Sobel tangent-space `normalMap`s + `roughnessMap`s (`anisotropy: 8`) with `MeshPhysicalMaterial` (`sheen`, `clearcoat`)—zero external `.glb` or image fetches.
  * Standardized `update(dt)` loop, clean gameplay animation hooks, and deduplicated `dispose()` GPU cleanup.
* **Scale Standard:** Adult height $\approx 1.72\text{--}1.78\text{ m}$ grounded flush at `Y = 0`. Serving window ledge sits at `Y = 1.15`.

### Completed Part 1 & Secret NPC Asset Modules (`src/assets/characters/`)

| Module File | Exported Factory & Palette | Visual Spec & Implemented Animation Hooks |
| :--- | :--- | :--- |
| **`walterRoast.js`** | `createWalterFirstPersonRig`, `createWalterPortraitBust`, `WALTER_PALETTE` | **FPS Viewmodel:** Live outfit toggle between yellow Tyvek hazmat sleeves (`#D4AF37`) & olive twill shirt (`#4A5D23`) with clearcoat blue nitrile gloves (`#29B6F6`). Hooks: `setHoveredStation(x, y, active)`, `triggerGloveSnap(onImpact)` (4-phase 99.1% purity cuff-stretch & spring snap). **Portrait Bust:** Bald, wire glasses, goatee, blinking lids, toggleable Part 2 black porkpie hat (`#141414`). |
| **`jesseDrinkman.js`** | `createJesseDrinkmanRig`, `JESSE_PALETTE` | Open yellow zip-up hoodie (`#DFB424`, hood down resting on back) over matte black tee, contoured low-back ribbed charcoal-black slouch beanie, clean 5-o'clock stubble (no thick beard), intense steel-blue eyes, washed baggy denim (`#37474F`), B&W skate sneakers. Hooks: `setStereoBPM(bpm, playing)`, `triggerFistPump(onPeak)`, `setJaneWaiting(waiting, side)`, `setTutorialCue(talking, pointing)`. |
| **`krazyBake.js`** | `createKrazyBakeRig`, `KRAZY_BAKE_PALETTE` | White oversized athletic jersey (`#ECEFF1`, `#455A64` trim & `"8"`), flour-dusted canvas apron (with spare stale donut in pocket), backwards slate snapback (`#455A64`), khaki cargo shorts, striped crew socks, sneakers. Hooks: `setTurfPercent(0..100)`, `setSlumped(bool)` (100% Turf), `setDonutTossEnabled(bool)`, `triggerDonutToss(onRelease, onCatch)`, `setTaunt(bool)`. |
| **`batcher.js`** | `createBatcherRig`, `BATCHER_PALETTE` | Open olive-drab field parka (`#4C543E`) over woodland camo zip-up hoodie, tortoiseshell sunglasses, voluminous swept-back dark-brown hair, charcoal cargo pants, work boots + **Vintage Terracotta Step-Through Moped** with rear wire crate carrying **3 Bulk 3-Cup Thermoses**. Hooks: `setRideState('window_idle'\|'arriving'\|'departing'\|'standing')`, `setThermosCount(0..3)`, `triggerOrderHandOff(onPass)`, `setSunglassesVisible(bool)`, `setTalking(bool)`. |
| **`skinnyLatte.js`** | `createSkinnyLatteRig`, `SKINNY_LATTE_PALETTE` | Lean silhouette, open charcoal sherpa-lined hoodie jacket (`#2B2E34` / `#4B3527`), ribbed black skull beanie with white front-left patch, slim dark denim, B&W canvas hi-tops + **20" Street BMX Bike** (active crankset/leg pedaling) with front handlebar basket of **3 Bulk 3-Cup Thermoses**. Polymorphic runner hooks matching Batcher. |
| **`tucoSalamancafe.js`** | `createTucoSalamancafeRig`, `createGoldLowriderRig`, `TUCO_PALETTE` | Burnt-orange (`#D84315`) & gold (`#FFB300`) baroque chain-link silk shirt, heavy `#FFD700` gold chain torus, close-cropped buzz cut, gleaming chrome **silver grillz** + additive 4-point specular glint, gold-tipped cartel boots, banded $100 cash stack + **Pulsing Gold Lowrider (`#D4AF37`)** with hydraulic bass bounce/hops. Hooks: `triggerGrillFlash()`, `triggerCutInLine(onArrived)`, `triggerPassReaction(onCashSlam)`, `triggerFailReaction(onCounterPound)` (emits `{ shakeDuration: 0.3, intensity: 1.0 }`). |
| **`secretNpc.js`** | `createSecretNpcRig`, `SECRET_NPC_PALETTE` | **Base V5:** Color-blocked off-white/black half-zip windbreaker (flush `adidas neo` red placket, hood down), layered matte-black 3D textured hair with wispy bangs, ice-blue baggy jeans, rounded-sole 3-stripe black suede sneakers. Hooks: `setPoseMode('chill_idle'\|'walk'\|'counter_order')`, `setHoodUp(bool)`, `triggerNodGreeting(onPeak)`, `setTalking(bool)`. |
| **`secretNpcPoloCap.js`** | `createSecretNpcPoloCapRig`, `SECRET_NPC_CAP_PALETTE` | V5 Secret NPC wearing a **Caramel Polo Ralph Lauren 6-panel chino baseball cap** (`#B67843`) with navy embroidered Polo pony, rear arched `POLO` lettering, brass strap buckle & cap-aware hair (`setCapVisible(bool)`). |
| **`secretNpcSkater.js`** | `createSecretNpcSkaterRig`, `SECRET_NPC_SKATER_PALETTE` | V5 Secret NPC wearing a **Matte-Black 11-vent ABS Bowl Skater Helmet** (EPS foam rim, Y-split nylon chin straps & side buckle) + **Polarized Wayfarer Shades** (`setHelmetVisible(bool)`, `setShadesVisible(bool)`). |
| **`secretNpcHiker.js`** | `createSecretNpcHikerRig`, `SECRET_NPC_HIKER_PALETTE` | V5 Secret NPC wearing a **Carhartt Dark Grey Ribbed Beanie** (woven front patch), **Outdoor Hiking Glasses** (perforated side sun-shields), and his real-life **Olive-Grey Vans Cordura Backpack** (leather diamond lash tab, Vans front pocket label, and circular green **Arctic Monkeys *AM* soundwave pin badge**; `setBeanieVisible`, `setGlassesVisible`, `setBackpackVisible`). |

### Planned Part 2–4 Named Cast & Stage-Unique Generic Customers
* **Part 2–4 Cast (`Tio`, `Twins`, `Jane`, `Hank`, `Howeird`, `Saul`, `Skyler`, `Huell`, `Mike`, `Gus`, `Gale`, `Lydia`, `Uncle Jack`, `Todd`, `Jolz & Duminiki`):** Built to the exact same `three/webgpu` flagship procedural PBR standard during their respective Part phases.
* **Generic Stage Customers (`NPCWardrobeConfig.js` + `CharacterAnimator.js`):** Lightweight articulated rigs sharing procedural wardrobe palettes per stage (Desert Fiends $\rightarrow$ Scrappers $\rightarrow$ Street Locals $\rightarrow$ Suburban Shoppers $\rightarrow$ Attorneys $\rightarrow$ Plant Workers $\rightarrow$ Bikers $\rightarrow$ Export Couriers) with `withdrawalJitter` below $35\%$ patience.

---

## 6. Agent Spec #2 — WebGPU Graphics Pipeline, TSL Shaders & Unlockables

### A. Core WebGPU + TSL `RenderPipeline` (`src/core/createBrewingBadRenderer.js`)

* **Renderer:** `new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' })` with mandatory `await renderer.init()` before first frame and `renderer.setAnimationLoop(tick)`.
* **Single-Pass MRT Selective Bloom:**
  * `scenePass = pass(scene, camera)` configured with `scenePass.setMRT(mrt({ output, emissive }))`.
  * `bloom(emissiveTex)` reads **only** the `emissive` MRT channel—making Bunsen burner flames, Blue Crysta-Syrup flasks, Tuco's silver grill flash, gold lowrider headlights, and dashboard stereo LEDs glow vividly while matte skin, white windbreakers, and ice-blue denim stay crisp with zero blowout.
* **TSL Post Chain:** `colorTex.add(bloomPass).mul(vignette)` $\rightarrow$ `renderOutput(...)` (`ACESFilmicToneMapping`) $\rightarrow$ `fxaa(...)` inside `THREE.RenderPipeline`.
* **TSL Custom Lab FX (`MeshPhysicalNodeMaterial`):**
  * **Blue Crema & Boiling Glassware:** Animated TSL swirling cyan crema shimmer, rising bubble displacement, and emissive rim glow.
  * **GPU Compute Particles:** WebGPU compute-driven RV steam plumes, desert sunbeam dust motes, and Bunsen burner sparks.

### B. Interactive RV Stations & Unlockables
* **Grinder (`GrinderStation.js`):** Brushed steel cylinder, clear hopper swapping bean mesh color/bag props by active roast tier.
* **Bunsen Boiler (`BunsenBoiler.js`):** Brass tripod + borosilicate Erlenmeyer flask linked via copper tubing to portafilter spout; emissive dual-cone TSL flame (inner cyan `#00E5FF` + outer amber `#F59E0B`) feeding MRT bloom.
* **Pipette Rack (`PipetteRack.js`):** Wooden rack holding Chili-P shaker (`#D84315`), emissive Blue Crysta-Syrup dropper (`#00E5FF`), Ricin-amon jar (`#FF8F00`), and Stevia packets.
* **Floorboard Stash Hatch (`FloorboardStash.js`):** Hinged linoleum hatch ($90^\circ$ rotation, $0.25\text{ s}$) physically concealing Blue Crysta-Syrup.
* **RV Burner Phone (`BurnerPhone.js`):** Silver flip-phone beside serving frame with emissive flashing green (Skyler) or crimson (Twins `"1 MINUTE"`) screen.
* **The Blue Jar (`DevCheatJar`):** Dusty Mason jar packed with glowing cyan rock candy (`#00E5FF`) on upper-left overhead cabinet ($7$ clicks opens Dev Drawer).
* **Unlockables & Companions:** Distilled Lab $\text{H}_2\text{O}$ Carboy, Laundry Carbon Filter, **Remote Espresso Turret** (Stage 7 microfoam blast), **Gale's Automated Vacuum Siphon Rig** (Stage 8, $96.0\%$ cup / $18\text{ s}$), **Cartel Tortoise**, **Junkyard Stray Cat**, **Desert Coyote Pup**, **Pixelilo** (`THREE.Sprite` with `THREE.NearestFilter`), and **Lilo 3D**.

---

## 7. Agent Spec #3 — Web APIs, HUD, Phosphor Duotone Icons, Turf Map, Inventory & Dialogue Engine

### A. Zero-CDN Desktop Web API Stack

| Browser / Engine API | Role in *Brewing Bad* | Mandatory Agent Rule |
| :--- | :--- | :--- |
| **WebGPU + TSL (`three/webgpu`)** | Primary 3D rendering, MRT Selective Bloom, and GPU compute particles (auto-falls back to WebGL2). | Pin `three` at `^0.187.0`; import exclusively from `'three/webgpu'` and `'three/tsl'`. |
| **DOM + CSS Custom Properties** | Renders HUD, Turf Map, Pantry Drawer, Dialogue Pop-ups, and Settings at native retina DPI. | Define tokens (`--espresso-bg`, `--lab-emerald`, `--blue-crema`, `--amber-gold`, `--alert-crimson`) on `:root`; toggle `.gfx-low` on `<body>` to swap blur for solid `#0E1315`. |
| **Inline SVG Sprite API (`<svg><symbol>`)** | Powers all HUD icons, Pantry items, Recipe steps, and Twins' icon-only order bubbles. | Inject a single hidden SVG sprite sheet at boot (`src/ui/icons.js`, $< 20\text{ KB}$) and render via `<use href="#ico-flask">`. Zero network fetches, zero emojis. |
| **Three.js `Vector3.project(camera)`** | Projects 3D NPC heads, empty jars, and serving window positions to crisp 2D DOM overlays. | Update coordinates exclusively with `transform: translate3d(x, y, 0)` inside the animation loop—never mutate CSS `top`/`left`. |
| **Pointer Events API (`pointerdown` / `pointerup`)** | Clean mouse interaction across HUD and 3D raycasting (ready for future mobile touch port). | Call `e.stopPropagation()` on every HUD container/modal so UI clicks never pass through onto 3D stations. |
| **Web Audio API (`AudioContext`)** | Runs procedural SFX synthesizer, Dashboard Stereo crossfades, and $-6\text{ dB}$ threat ducking. | Call `audioCtx.resume()` on the first Title Screen pointer event. |
| **Web Storage API (`localStorage`)** | Persists versioned saves (`v1` $\rightarrow$ `v4`), graphics preset, audio buses, and `usedDevTools`. | Wrap all reads/writes in `try/catch` with schema fallback. |
| **Page Visibility API (`visibilitychange`)** | Auto-pauses shift timers, DEA countdowns, and BGM when switching browser tabs. | Automatically open Pause overlay whenever `document.hidden === true` during an active shift. |
| **Fullscreen API** | Exposes a 1-click Fullscreen toggle for widescreen desktop immersion. | Bind to HUD utility dock and `F11` / button click. |

### B. Spatial HUD Grid, Phosphor Duotone Icons, Turf Map, Pantry & Native-DPI Dialogue
* **Theme & Layout:** Frosted Espresso Black (`rgba(10, 13, 14, 0.72)`), Lab Emerald (`#0B5D34`), Blue Crema Cyan (`#00E5FF`), Rocket Amber (`#F59E0B`), Alert Crimson (`#EF4444`). Fonts: `Montserrat`, `Inter`, `Libre Baskerville`. Center $65\%$ of the viewport stays unobstructed.
* **Desktop Hotkeys:** `1–5` (RV stations), `Space` (stop Bunsen boiler / advance dialogue), `R` (Recipes), `I` (Pantry), `M` (Turf Map), `F` (Fixer Shop), `Esc` (Pause/Close).
* **Zero Emojis — Phosphor Duotone + 6 Custom SVGs (`src/ui/icons.js`):** ~25 bundled Phosphor Duotone icons + 6 custom SVGs (`ico-periodic-tile`, `ico-blue-crystal`, `ico-chili-p`, `ico-floorboard-hatch`, `ico-turret-keyfob`, `ico-pixelilo-badge`) reused identically across HUD, Recipes, Pantry, and Twins' icon-only bubbles.
* **Split-Pane Turf Map (`TurfMapModal.js`):** $60\%$ interactive New Mexico SVG road map (8 stage nodes + `COMING IN PART X` locks) + $40\%$ procedural $16:9$ layered stage diorama preview, Rival Intel, and `DRIVE RV HERE` CTA.
* **RV Pantry Drawer (`PantryDrawer.js`):** $340\text{ px}$ 4-tab slide-out drawer (*Beans & Dairy*, *Lab Reagents*, *Edibles & Crates*, *Gear & Companions*) with 1-click restock, `CONTRABAND` / `STASHED` badges, and `AUTO — MIKE` indicators.
* **Native-DPI DOM Dialogue (`DialogueManager.js` & `WorldToScreenTracker.js`):** Zero WebGL canvas text. Supports **Mode A** (Focused Story/Tutorial Pop-Up, pauses timers) and **Mode B** (Live Gameplay Callout, `pointer-events: none`, $3.5\text{ s}$ auto-dismiss) with `translate3d` projected order bubbles.
* **Single Modal Stack (`UIManager.js`) & `DailyManifestModal.js`:** Centralized pause/raycast lock, 1-click **Dump Cup** recovery, floating window payout tags, and animated end-of-shift ledger.

---

## 8. Agent Spec #4 — SFX & BGM Architecture

* **Zero-Asset-Failure Audio Engine (`AudioEngine.js` + `SFXSynth.js`):** All gameplay SFX synthesized via Web Audio API (`SFXSynth.js`). BGM supports compressed `.ogg`/`.mp3` loops with procedural Web Audio fallbacks and $-6\text{ dB}$ threat ducking.
* **3 Dashboard Stereo BGM Stations:** *Desert Mariachi* ($116\text{ BPM}$, Stages 1–3), *Dark Synthwave* ($104\text{ BPM}$, Stages 5–8), *Dusty Slide Guitar* ($84\text{ BPM}$, Title/Credits/Freeplay)—synced directly to `jesseDrinkman.setStereoBPM(bpm, playing)` and `goldLowrider.setHydraulicPulse(true, bpm)`.
* **Complete Procedural SFX Cue Sheet:** Bean grinding, Bunsen ignition/boil, $99.1\%$ Crystalline Clink, Pipette drop, Burnt Sludge dump, Cash/Tip clink, Tio's Brass Bell Rush, Tuco Counter-Slam, Twins `"1 MINUTE"` alert, DEA SUV spot check, Floorboard hatch, Remote Espresso Turret, and Pixelilo 8-bit chime.

---

## 9. Agent Spec #5 — Environmental Details & 4-Layer Anti-Void Horizon System

* **RV Interior (`RVInterior.js`):** $120^\circ$ forward-right workflow (`Grinder` $\rightarrow$ `Bunsen` $\rightarrow$ `Milk/Steamer` $\rightarrow$ `Pipette` $\rightarrow$ `Edibles`), right-side serving window, Floorboard Stash hatch, Dashboard Stereo (Lilo 3D & Tortoise), overhead Blue Jar, and Huell's rear-left cash pallet.
* **4-Layer Anti-Void Horizon (`WorldComposer.js`):**
  * **Layer 0 ($0\text{--}4.5\text{ m}$):** Tactile foreground (ledge, awning shadow, dirt/asphalt apron).
  * **Layer 1 ($4.5\text{--}22\text{ m}$):** Active street/lot, Rival storefront, boss vehicles (Tuco's Gold Lowrider, Twins' sedan, Hank's SUV).
  * **Layer 2 ($22\text{--}65\text{ m}$):** Dense `InstancedMesh` midground (power poles, mesas, parked cars, desert brush).
  * **Layer 3 ($65\text{--}180\text{ m}$):** Seamless $360^\circ$ Horizon Silhouette Cylinder + 3-stop Gradient Sky Dome + Raised Perimeter Terrain Skirt + color-matched `THREE.FogExp2`.
* **Strict Memory Disposal:** Every stage extends `BaseBackdrop` with `mount(scene)` and `dispose(scene)` freeing all geometries, materials, and textures on stage switch.

---

## 10. Agent Spec #6 — Desktop-First WebGPU Graphics Presets

Expose a 3-tier **Graphics Preset** selector in Settings (`MEDIUM`, `HIGH` [Default Desktop], `ULTRA`) powered by `src/core/GraphicsConfig.js`:

| WebGPU / Three.js Parameter | `MEDIUM` *(Integrated GPU / Fallback)* | `HIGH` *(Default Desktop WebGPU)* | `ULTRA` *(Dedicated Desktop GPU)* |
| :--- | :--- | :--- | :--- |
| **Backend** | WebGPU (auto WebGL2 fallback) | WebGPU (`WebGPURenderer`) | WebGPU (`WebGPURenderer`) |
| **`renderer.setPixelRatio`** | `Math.min(dpr, 1.0)` | `Math.min(dpr, 1.5)` | `Math.min(dpr, 2.0)` |
| **Anti-Aliasing** | FXAA (`RenderPipeline`) | FXAA (`RenderPipeline`) | FXAA + High-Res RenderTarget |
| **MRT Selective Bloom** | Enabled (`strength: 0.55`) | Enabled (`strength: 0.72`) | Enabled (`strength: 0.85`, wide radius) |
| **Shadow Map Resolution** | $1024 \times 1024$ (`PCFShadowMap`) | $2048 \times 2048$ (`PCFSoftShadowMap`) | $2048 \times 2048$ (`PCFSoftShadowMap`) |
| **Dynamic Lights** | $4$ (Sun + Ambient + RV + Accent) | $6$ (+ Bunsen + Blue Crema) | $8+$ (Full clustered WebGPU lights) |
| **GPU Compute Particles** | $150$ particles | $600$ particles (steam, dust, sparks) | $2{,}000$ particles (dense RV steam & sunbeams) |
| **Procedural Textures** | $256 \times 256$ | $512 \times 512$ | $512 \times 512$–$1024 \times 1024$ |
| **Layer 2 Clutter Density** | $75\%$ *(Sky Dome + $360^\circ$ Ring ALWAYS ON)* | $100\%$ + moving distant traffic | $100\%$ + moving distant traffic |
| **HUD & Dialogue Panels** | Frosted `blur(6px)` | Frosted `blur(8px)` | Frosted `blur(10px)` |

*(Note: A dedicated `LOW` mobile preset, touch controls, and landscape-lock guard will be added cleanly in the deferred `v2.0` Mobile Port phase.)*

---

## 11. Tutorials, The Blue Jar Dev Cheat Menu & Periodic-Table Credits

* **Shift 1 Interactive Tutorial (`TutorialManager.js`):** **Jesse Drinkman** walks players through Cup #1 via pulsing 3D station glow rings (`Grinder` $\rightarrow$ `Bunsen` $\rightarrow$ `Pipette` $\rightarrow$ `Window`) + CSS spotlight cutouts + Mode A DOM dialogue cards + `SKIP TUTORIAL`.
* **The Blue Jar Developer Cheat Drawer (`DevCheatDrawer.js`):** 7 rapid clicks on the overhead **Blue Jar** OR typing `HEISENBREW` opens the debug drawer (cash, stock, 95% Turf, force-spawn Tuco / Street Runners / Jolz & Duminiki / Secret NPC variants / Desert Sprout, unlock companions, test Mode A/B dialogue, toggle bloom/vignette, preview credits, and 1-click Reset to Clean Save).
* **Periodic-Table Ending Credits (`CreditsOverlay.js`):** Slow twilight 3D camera orbit around the parked RV (or Stage 8 Superlab) with *Dusty Slide Guitar* playing, highlighting element tiles (`[Bo]osted By [Ca]ffeine Studios`, `[Br]ewing [Ba]d`, `[K]lasik 3D`, `[Li]lo's Garden`).

---

## 12. Clean Repository Structure (WebGPU-First, Tagged by Part)

```text
brewing-bad-3d/
├── index.html
├── package.json                        # three: ^0.187.0, vite
├── vite.config.js
└── src/
    ├── main.js                         # [PART 1] Async WebGPU bootstrap, setAnimationLoop, visibility pause
    ├── core/
    │   ├── createBrewingBadRenderer.js # [BUILT] WebGPURenderer + RenderPipeline + MRT Bloom + TSL Vignette + FXAA
    │   ├── GraphicsConfig.js           # [PART 1] MEDIUM/HIGH/ULTRA desktop presets & FPS monitor
    │   ├── RaycastController.js        # [PORT from Klasik 3D] Pointer Events raycasting & step guards
    │   ├── SaveManager.js              # [PART 1 -> v4] Forward-compatible localStorage & migration
    │   └── EventDirector.js            # [PART 1 -> Expanded] Cooldown queue & interrupt lockout
    ├── assets/
    │   └── characters/
    │       ├── walterRoast.js          # [BUILT] FPS hazmat/olive arms + nitrile snap + 3D portrait bust
    │       ├── jesseDrinkman.js        # [BUILT] Yellow zip hoodie, black beanie, BPM bob, fist-pump, Jane lean
    │       ├── krazyBake.js            # [BUILT] White jersey, flour apron, backwards cap, donut toss, 100% slump
    │       ├── batcher.js              # [BUILT] Parka + camo hoodie, shades, vintage moped + 3-cup thermos crate
    │       ├── skinnyLatte.js          # [BUILT] Sherpa hoodie, patch beanie, 20" BMX + front 3-cup thermos basket
    │       ├── tucoSalamancafe.js      # [BUILT] Silk shirt, gold chain, silver grill flash + Pulsing Gold Lowrider
    │       ├── secretNpc.js            # [BUILT] Base V5 windbreaker, hood-down layered hair, ice-blue denim
    │       ├── secretNpcPoloCap.js     # [BUILT] Caramel Polo Ralph Lauren chino cap variant
    │       ├── secretNpcSkater.js      # [BUILT] Matte-black 11-vent skater helmet + wayfarer shades variant
    │       └── secretNpcHiker.js       # [BUILT] Carhartt beanie + hiking glasses + Vans AM backpack variant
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
    │   ├── CharacterAnimator.js        # [PART 1] Shared generic NPC rig, jitter, walk & emote loops
    │   ├── LabComputeParticles.js      # [PART 1] WebGPU compute steam, dust motes & burner sparks
    │   ├── backdrops/                  # [PART 1 -> 4] Lazy-loaded Stage1Desert.js .. Stage8Superlab.js
    │   ├── DesertCompanions.js         # [PART 1] Tortoise, Stray Cat, Coyote Pup
    │   ├── SecretCats.js               # [PART 1] Pixelilo (2D NearestFilter Sprite + Sprout) & Lilo 3D
    │   └── RemoteEspressoTurret.js     # [PART 4] Rear-hatch steam-cannon & microfoam VFX
    ├── stations/
    │   ├── GrinderStation.js           # [PART 1] Bean selector & hopper material swaps
    │   ├── BunsenBoiler.js             # [PART 1 -> Expanded] TSL flame, temp needle, Lilo +/-1C, debuffs
    │   ├── PipetteRack.js              # [PART 1] Dropper titration & TSL Blue Crema emissive shader
    │   ├── EdiblesStation.js           # [PART 1 -> Expanded] Desert edibles display tray
    │   ├── FloorboardStash.js          # [PART 2] Clickable floor hatch hiding Blue Crysta-Syrup
    │   ├── BurnerPhone.js              # [PART 2 -> Expanded] Twins "1 MINUTE" & Skyler >$1,000 calls
    │   └── VacuumSiphonRig.js          # [PART 4] Stage 8 Gale glass siphon (96.0% cup / 18s)
    ├── ai/
    │   ├── CustomerQueue.js            # [ADAPT from Klasik 3D] Queue, jitter, Tuco, Twins, Jolz/Duminiki, Secret NPC
    │   └── StreetRunners.js            # [PART 1] Batcher (moped) & Skinny Latte (BMX) bulk thermos controller
    ├── audio/
    │   ├── AudioEngine.js              # [PART 1] Bus gains, auto-ducking & Dashboard Stereo switcher
    │   └── SFXSynth.js                 # [PART 1 -> Expanded] Procedural Web Audio SFX
    └── ui/
        ├── icons.js                    # [PART 1] Inline <svg><symbol> Phosphor Duotone + 6 Custom SVGs
        ├── UIManager.js                # [PART 1] Single modal stack, Esc handler, raycast lock & desktop hotkeys
        ├── DialogueManager.js          # [PART 1] Native-DPI DOM Pop-Up Engine (Mode A & Mode B)
        ├── WorldToScreenTracker.js     # [PART 1] translate3d 3D-to-DOM projection (order/EMPTY/floating tags)
        ├── TitleScreen.js              # [PART 1] BoostedByCaffeine loader + Twilight RV title
        ├── HUDController.js            # [PART 1 -> Expanded] Widescreen HUD, Dump Cup, pips & Keyfob
        ├── RecipeWindshield.js         # [ADAPT from Klasik 3D] Collapsible pinned windshield recipe card
        ├── PantryDrawer.js             # [PART 1 -> Expanded] 340px 4-tab RV Pantry, restock, Mike AUTO
        ├── TurfMapModal.js             # [PART 1 -> Expanded] Split-pane SVG map + 16:9 procedural diorama
        ├── FixerShopModal.js           # [PART 1 -> Expanded] Gear, Companions, Saul, Mike, Huell & A1A
        ├── DailyManifestModal.js       # [PART 1 -> Expanded] Animated shift ledger & A1A Car Wash toggle
        ├── DevCheatDrawer.js           # [PART 1 -> Expanded] Blue Jar Lab Debug Drawer
        └── CreditsOverlay.js           # [PART 1 -> Expanded] Periodic-table twilight orbit credits
```

---

## 13. Phased Implementation Roadmap (4 Parts + Deferred Mobile Port)

### PART 1 (`v1.0`): *The Desert Hustle* (Stages 1–2 + WebGPU/TSL + Flagship Cast + Full UI Stack)

#### Phase 1.0: WebGPU/TSL Scaffolding, Asset Import Migration, Core Ports & Save System
* **Files:** `package.json`, `vite.config.js`, `src/core/createBrewingBadRenderer.js`, `src/core/GraphicsConfig.js`, `src/core/RaycastController.js`, `src/core/SaveManager.js`, `src/core/EventDirector.js`, `src/assets/characters/*.js`
* **Tasks:** Pin `three@^0.187.0` + Vite; swap all 10 completed character/vehicle modules to `import * as THREE from 'three/webgpu'`; wire `createBrewingBadRenderer` (`WebGPURenderer` + `RenderPipeline` + single-pass MRT Selective Bloom + TSL Vignette + FXAA) with `renderer.setAnimationLoop()`; implement `MEDIUM`/`HIGH`/`ULTRA` desktop presets, Pointer Events raycasting (`e.stopPropagation()` guard), Page Visibility auto-pause, Fullscreen toggle, `v1` `SaveManager`, and $35\text{ s}$ `EventDirector`.
* **Verification:** `npm run build` succeeds; `WebGPURenderer` initializes cleanly on desktop Chrome/Edge/Safari (and falls back cleanly to WebGL2 if WebGPU is disabled); MRT bloom lights up emissive props without blowing out white windbreakers or ice-blue denim.

#### Phase 1.1: Part 1 Data Schemas, Wardrobe Config & `BalanceEngine`
* **Files:** `src/data/*`, `src/systems/BalanceEngine.js`, `src/systems/ShiftManager.js`
* **Tasks:** Define Part 1 pantry, recipes (mapped to Phosphor/custom SVG IDs), Stages 1–2 ($650$ / $1{,}400$ HP) + Stages 3–8 diorama metadata & `comingSoon` previews, and Stages 1–2 customer wardrobes. Implement `BalanceEngine.calculateCup()` with $P$, $M_P$, Chili-P $72.0\%$ cap, Tuco zero-Chili-P & $\ge 75\%$ validation, Lilo 3D $\pm 1^\circ\text{C}$ sweet spot, and Pixelilo clean-cup bonus.
* **Verification:** Unit assertions verify $99.1\%$ Blue Crema $= 4.31\times$, Chili-P triggers `tucoRage: true`, Lilo 3D accepts $91^\circ\text{C}$ and $97^\circ\text{C}$, and Stage 2 $100\%$ Turf emits Part 1 Victory.

#### Phase 1.2: 4-Layer Anti-Void World Composer, RV Interior, TSL Stations & Compute Particles
* **Files:** `src/scene/WorldComposer.js`, `src/scene/RVInterior.js`, `src/scene/LabComputeParticles.js`, `src/scene/backdrops/Stage1Desert.js`, `src/scene/backdrops/Stage2Junkyard.js`, `src/stations/*` (Grinder, Bunsen, Pipette, Edibles), `src/ui/DevCheatDrawer.js`
* **Tasks:** Build `WorldComposer.js` (Gradient Sky Dome, $360^\circ$ Horizon Cylinder, Raised Perimeter Skirt, `FogExp2`, `InstancedMesh` midground + distant highway lights). Build RV interior ($120^\circ$ workflow), Stage 1 & 2 backdrops, TSL animated Bunsen flame & Blue Crema emissive shaders, WebGPU compute steam/dust particles, and 7-click **Blue Jar** debug drawer.
* **Verification:** Both stages render void-free at locked $60\text{ FPS}$ on desktop; Bunsen flame and Blue Crema catch MRT selective bloom cleanly; full drink craft runs with step-skipping guards.

#### Phase 1.3: Wire Flagship Cast Rigs, Street Runners, Tuco, Easter Eggs & Audio
* **Files:** `src/scene/CharacterAnimator.js`, `src/ai/CustomerQueue.js`, `src/ai/StreetRunners.js`, `src/systems/RivalBossController.js`, `src/scene/DesertCompanions.js`, `src/scene/SecretCats.js`, `src/audio/AudioEngine.js`, `src/audio/SFXSynth.js`
* **Tasks:** Mount `walterRoast` FPS arms to camera (`setHoveredStation`, `triggerGloveSnap`); mount `jesseDrinkman` beside prep bench synced to `AudioEngine` stereo BPM; mount `krazyBake` outside Stage 1 shack (`setTurfPercent`); wire `batcher` (moped) and `skinnyLatte` (BMX) into `StreetRunners.js`; mount `tucoSalamancafe` + `createGoldLowriderRig` in Stage 2 (`triggerCutInLine`, `triggerPassReaction`, `triggerFailReaction` with $0.3\text{ s}$ camera shake); wire **Jolz & Duminiki** (**Lilo 3D**), **Desert Sprout** (**Pixelilo**), and the **4 Secret NPC variants** as rare cameos.
* **Verification:** Serving Tuco Chili-P triggers counter-pound + $0.3\text{ s}$ shake + $15\text{ s}$ cracked boiler; serving Tuco $80\%$ Cartel Reserve triggers head-back grill flash, cash slam, lowrider hop, and $+\$150$; Jesse bobs in sync with stereo BPM; Krazy-Bake slumps at $100\%$ Turf.

#### Phase 1.4: Phosphor SVG Sprite Sheet, HUD, Turf Map Diorama, Pantry Drawer, DOM Dialogue, Tutorial & Credits
* **Files:** `src/ui/*`, `src/systems/TutorialManager.js`
* **Tasks:** Inject zero-emoji Phosphor Duotone + 6 Custom SVG sprite sheet (`<svg><symbol>`); build `UIManager` modal stack & desktop hotkeys (`1–5`, `Space`, `R`, `I`, `M`, `F`, `Esc`); build widescreen HUD with 1-tap **Dump Cup**, notification pips, floating window pop-ups, and `translate3d` projected bubbles; build $340\text{ px}$ 4-tab **RV Pantry Drawer**; build split-pane **Turf Map** with procedural $16:9$ stage dioramas and `COMING IN PART 2 — v1.2` locks; build Mode A/B DOM dialogue, Shift 1 spotlight tutorial, Daily Manifest ledger, Part 1 Credits orbit, and Freeplay loop.
* **Verification:** Zero emojis present; all Phosphor Duotone & custom SVGs render crisply; clicking HUD/Pantry/Turf Map never clicks through to 3D stations; Mode A/B dialogue cards stay high-contrast ($> 14:1$) and legible.

---

### PART 2 (`v1.2`): *Cartel Retaliation* (Stages 3–4, DEA Heat & Salamancafe Twins)
* **Phase 2.1:** Migrate `v1` $\rightarrow$ `v2` saves; activate persistent DEA Heat, Pantry `CONTRABAND` + `EXPOSED`/`STASHED` badges, and *Ricin-amon Dust* / *Tio's Triple-Ding Cortado*.
* **Phase 2.2:** Implement hinged `FloorboardStash.js`, `BurnerPhone.js`, and **ASAC Hank Brew-der** $25\text{ s}$ Spot Checks (`50%+` Heat) routed through `EventDirector` with $-6\text{ dB}$ audio ducking.
* **Phase 2.3:** Build flagship `three/webgpu` rigs for **Tio**, **Jane**, **ASAC Hank**, and **Salamancafe Twins** + Stage 3–4 anti-void backdrops; wire Bell Rush, Jane's motorcycle visit (`jesse.setJaneWaiting(true)`), and Twins' `"1 MINUTE"` icon-only $5\text{ s}$ sync standoff.

### PART 3 (`v1.4`): *The Corporate Empire* (Stages 5–6, Fixers & A1A Laundering)
* **Phase 3.1:** Migrate `v2` $\rightarrow$ `v3` saves; activate Unexplained Income Heat, **A1A Car Wash** ($10\%$ fee, $-14.0$ Heat), **Saul** bribe scaling ($1.4^n$), **Huell** $75\%$ impound protection, and Part 3 recipes/edibles.
* **Phase 3.2:** Expand `FixerShopModal.js` & `DailyManifestModal.js` (A1A toggle); activate `AUTO — MIKE` Pantry restock; mount **Huell** & cash pallet; wire **Skyler's** mid-shift Burner Phone call.
* **Phase 3.3:** Build flagship `three/webgpu` rigs for **Howeird**, **Saul**, **Skyler**, **Huell**, **Mike**, **Gus**, and **Gale** + Stage 5–6 backdrops; wire BBM intern poaching, Gus zero-error AI, and Gale's opera critique.

### PART 4 (`v1.6`): *The Final Brew* (Stage 7 Finale, Stage 8 Superlab & Grand Credits)
* **Phase 4.1:** Migrate `v3` $\rightarrow$ `v4` saves; activate Stage 7 `minAcceptedPurity: 85` (Todd knockoff rejection), **Czech Export Crate** counter (`0/5`), and `BalanceEngine.evaluateLydiaOrder()`.
* **Phase 4.2:** Build flagship `three/webgpu` rigs for **Uncle Jack**, **Todd**, and **Lydia** + Stage 7 pitch-midnight compound backdrop; wire $60\text{ s}$ shakedowns & **Remote Espresso Turret** (`ico-turret-keyfob`).
* **Phase 4.3:** Build Stage 8 vaulted **Underground Superlab** interior swap & **Gale's Automated Vacuum Siphon Rig** ($96.0\%$ cup / $18\text{ s}$); unlock Grand Finale Periodic-Table Credits and Endless Mode.

### POST-1.6 (`v2.0`): *Mobile & Android APK Port* (Deferred)
* Once all 4 Parts are complete and polished on desktop web, add `MobileOrientationGuard.js`, touch-optimized HUD scaling, `@media (pointer: coarse)` hotkey hiding, Android Vibration API haptics, and a `LOW` mobile preset leveraging `WebGPURenderer`'s automatic WebGL2 fallback.

---

## 14. Mandatory Directives for AI Coding Agents

1. **Single `three/webgpu` Import Namespace:** Every 3D file—including all character, vehicle, station, and backdrop modules—MUST import from `'three/webgpu'` (and `'three/tsl'` for custom shaders). Never mix `'three'` and `'three/webgpu'`.
2. **Build Strictly One Part at a Time:** Complete and pass every verification test in **Part 1 (`v1.0`)** before writing Part 2, 3, or 4 code. Defer mobile-specific porting work until `v2.0`.
3. **Zero Emojis — Phosphor Duotone + 6 Custom SVGs Only:** Every icon across the HUD, Recipe Book, Pantry Drawer, Turf Map, and Twins' bubbles MUST reference the bundled `<svg><symbol>` sprite sheet in `src/ui/icons.js`. Never use emoji characters or external icon font CDNs.
4. **Never Leave a Far-Away Void:** Every stage backdrop MUST extend `WorldComposer`'s 4-layer stack (Tactile Foreground + Active Lot + Instanced Midground + Raised Perimeter Skirt + $360^\circ$ Horizon Cylinder + Gradient Sky Dome + color-matched `FogExp2`).
5. **Keep Dialogue & Order Bubbles 100% Native-DPI DOM:** Never render text dialogue, portraits, or Twin order icons onto Three.js `CanvasTexture`s—route all speech and `translate3d`-projected head-bubbles through `DialogueManager.js` and `WorldToScreenTracker.js`.
6. **Isolate UI & 3D Input via `UIManager.js`:** Every HUD bar and modal MUST call `e.stopPropagation()` on pointer events and pause timers cleanly while a modal is stacked.
7. **Enforce `BalanceEngine.js` as Single Source of Truth:** Zero scattered payout, purity, heat, laundering, or dominance math inside UI or scene files.
8. **Route All Timed Interrupts Through `EventDirector.js`:** Never create raw independent `setInterval` hazard loops that can collide with DEA raids, Twin ambushes, or rare Easter-egg visits.
9. **Keep the Blue Jar Synchronized:** Every new NPC, stage, or event added in Parts 1–4 must immediately get a 1-click test button in `DevCheatDrawer.js`.