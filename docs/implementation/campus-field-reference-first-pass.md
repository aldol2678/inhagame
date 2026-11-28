# INHA WORLD: field-reference first pass

Base: `28e8cd0db6bf41b59cd0f40f5309ac72fcef18ea` (PlayCanvas main).
This is a review branch, not a production release.

- **Hyunkyung Gym:** display 현경체육관 and accept the older 하와이교포기념관 search name for the same POI. Pin coordinates come from the existing building footprint; route uses the existing nearest-path rule. The existing facility ID and archived source marker name are retained. Do not rename Hawaiʻi–Inha Park.
- **Jeongseok:** remodel the seven existing glazing bays as one joined faceted surface, inside the previous decorative depth envelope. Dark bands and light underside are base-tier details; the existing entry, stairs, roof, footprint, and collisions are unchanged.
- **Inkyung Pond:** use existing bank-tree positions and trunks, add layered canopy geometry above walking height, and leave the water, shore and fishing geometry unchanged.

[User field survey: Jeongseok, p. 8](https://drive.google.com/file/d/1SLA3BbhV222JMTA_GguS61xtE3j_4d_0/view#page=8) · [MOA campus photos: Inkyung Pond](https://drive.google.com/file/d/1BUc_dwW6ugZ_4sZHQUqLIuPO3mEl0E8A/view#page=3) · [Gym reopening](https://news.tf.co.kr/read/national/2183245.htm). Photography is reference-only; no original imagery is copied into runtime assets.

The targeted unit run shows an existing `pond-surroundings` assertion failure at a fishing stand point: terrain height is 0.001451727769419655 where the pre-existing test requires exactly zero. The same value reproduces before the patch. No terrain or test threshold was changed.
