# Model licence

## skeleton.glb, muscles.glb, other.glb

These three files are derived
from **BodyParts3D** (release 3.0 / 20110915).

> BodyParts3D, © The Database Center for Life Science, licensed under
> CC Attribution-Share Alike 2.1 Japan.
> https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en

Changes made: every part was converted from STL, simplified to a lower triangle
count, converted to metres with the y axis pointing up, and packed into
meshopt-compressed GLB files (see `tools/`).

Because the source is share-alike, these derived model files are distributed
under the same licence: **CC BY-SA 2.1 Japan**.

Citation: Mitsuhashi N, Fujieda K, Tamura T, Kawamoto S, Takagi T, Okubo K.
BodyParts3D: 3D structure database for anatomical concepts.
Nucleic Acids Res. 2009;37(Database issue):D782–5. https://doi.org/10.1093/nar/gkn613

## extra.glb

`extra.glb` (ligaments, retinacula, menisci, joint lips and discs, and peripheral
nerves) is derived from **Z-Anatomy**.

> Z-Anatomy, "The libre 3D atlas of anatomy", https://www.z-anatomy.com,
> licensed under CC Attribution-ShareAlike 4.0 International.
> https://creativecommons.org/licenses/by-sa/4.0/

The Z-Anatomy exports were taken from https://github.com/mhaney93/body-atlas
(`data-sources/z-anatomy`). Z-Anatomy is itself built on BodyParts3D.

Changes made: a subset of structures was selected and some were merged; every
mesh and nerve line was fitted onto the skeleton in this folder bone by bone;
nerve centre lines were turned into tubes of schematic thickness (see
`tools/05-z-anatomy.py`). The BodyParts3D 4.0 bone shapes used as the reference
for fitting the ligaments (BodyParts3D, © The Database Center for Life Science,
licensed under CC Attribution 4.0 International, via
https://github.com/ashemag/human-atlas) are not included in the file.

Because the source is share-alike, `extra.glb` is distributed under the same
licence: **CC BY-SA 4.0**.
