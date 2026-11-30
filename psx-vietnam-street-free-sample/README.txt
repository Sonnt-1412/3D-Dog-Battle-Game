PSX VIETNAM STREET  v1.1  (all tiers)
FREE SAMPLE: 3 of the 42 models (stool_red, table_plastic, conical_hat) in all three tiers. Full pack on itch.io. By tsang1.

THE THREE TIERS (same 42 models, sold together; each tier is its own zip)
  HD        1024 px textures, smooth normals            216,154 triangles for all 42
  Standard   512 px textures, smooth normals            133,686 triangles for all 42
  PSX        128/256 px, 15-bit, flat, nearest filter   101,027 triangles for all 42
  Every tier has the same size, origin and orientation, so you can swap them (or use them as LODs).
  Version 1.0 had the PSX tier only; HD and Standard were added in 1.1 as a free update.

WHAT'S INSIDE
  hd/glb/  hd/fbx/   HD models (glTF binary and FBX, texture embedded)
  std/glb/  std/fbx/   Standard models (glTF binary and FBX, texture embedded)
  psx/glb/  psx/fbx/   PSX models (glTF binary and FBX, texture embedded)
  README.txt  this file
  LICENSE.txt what you may do with the models

SPECS
  - Real-world scale in metres, Y up, origin at the bottom centre of each model. Fronts face +Z.
  - Every model stands the way it would on the floor, so it can be placed at y = 0.

  HD:
  - One base-colour texture per model, 1024 x 1024 px, full colour, linear filtering with mipmaps.
  - Smooth vertex normals are stored. Matte material (metallic 0, high roughness).
  - Meant for close-up props on PC and console: about 828 to 19,382 triangles each.
  Standard:
  - One base-colour texture per model, 512 x 512 px, full colour, linear filtering with mipmaps.
  - Smooth vertex normals are stored. Matte material (metallic 0, high roughness).
  - Lighter set for mobile, VR or busy scenes, and a far LOD for the HD models: about 828 to 18,790 triangles each.
  PSX:
  - One base-colour texture per model, 15-bit colour, nearest filtering: 128 px, or 256 px for
    the large ones. Set texture filtering to Nearest / Point (the glb files already ask for it).
  - No normals are stored: engines shade the faces flat (PS1 look). FBX uses flat (face) smoothing.
  - Matte material (roughness 1, metallic 0). About 222 to 18,466 triangles each.
  - No collision meshes, no animation.

IMPORTING
  Godot 4      drop the .glb files into the project.
  Blender      File > Import > glTF 2.0 (.glb) or FBX.
  Unity        use the fbx/ files, or install glTFast (com.unity.cloud.gltfast) for the glb files.
               PSX tier: set each texture's Filter Mode to Point.
  Unreal 5     import the fbx/ files (or glb through the Interchange glTF importer).
               PSX tier: set texture Filter to Nearest in each texture asset.

MODELS, HD (size x * y * z, triangles)
  Street food & seating
    stool_red                 38 x    27 x    38 cm    2426 tris
    table_plastic             92 x    55 x    92 cm    2846 tris
  Vehicles & vendors
    conical_hat               42 x    18 x    42 cm    2160 tris

MODELS, Standard (size x * y * z, triangles)
  Street food & seating
    stool_red                 38 x    27 x    38 cm    1776 tris
    table_plastic             92 x    55 x    92 cm    1500 tris
  Vehicles & vendors
    conical_hat               42 x    18 x    42 cm    1048 tris

MODELS, PSX (size x * y * z, triangles)
  Street food & seating
    stool_red                 38 x    27 x    38 cm     766 tris
    table_plastic             92 x    55 x    92 cm     500 tris
  Vehicles & vendors
    conical_hat               42 x    18 x    42 cm     432 tris

HOW THESE WERE MADE (AI DISCLOSURE)
  Most models are AI-assisted: a concept image was generated, turned into a 3D model with
  Hyper3D Rodin or Meshy (paid plans that allow commercial use and resale), then cut down to
  three tiers (HD, Standard, PSX) by my own scripts (simplification, texture resampling,
  recolouring, real scale). The conical hat and the two flags were built entirely in code,
  at a higher resolution for the HD and Standard tiers, and the sugarcane cart's hand-crank
  wheel was added in code. No logos, brand names or text on any model.

KNOWN LIMITS
  - Backs of shutter_door, ac_unit and house_tube_b are simple (meant to sit against a wall).
  - The back of the sugarcane cart is a plain printed panel.

Questions or a model you need: leave a comment on the itch.io page.
