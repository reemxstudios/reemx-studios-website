# Bring your car into the ReemX showroom

Use a copy of the source asset. A web visitor can download the complete GLB. Only publish models and textures cleared for redistribution, especially if the game uses store assets or licensed vehicles. Keep unreleased production files out of the public repository.

## 1. Make a Blender export copy

1. Open the original .blend. Choose File → Save As and make car-web.blend outside the public repository.
2. Switch to Material Preview. If anything is magenta, use File → External Data → Find Missing Files and select your texture folder.
3. Put all visible car parts into one collection. In Object Mode, right-click the collection in the Outliner and choose Select Objects. Include children of any empties and check that no ground plane or studio set is selected.
4. If glTF is missing from File → Export, enable the glTF 2.0 format add-on in Edit → Preferences → Add-ons.

## 2. Prepare the web version in Blender

1. Keep the body, wheels, glass, lights and visible interior. Remove other LODs, colliders, helpers, unrelated scenes, cameras and lights. Apply any required modifiers to a duplicate. Use a neutral stationary pose.
2. Use metres. Place tires on the ground, with the car centered and its length along X, nose toward +X. For a static mesh apply rotation and scale with Ctrl+A. Avoid applying transforms blindly to rigged vehicles.
3. Use Principled BSDF. Name every recolorable paint material BodyPaint or BodyPaint_Roof etc. For a clean glossy finish, start with metallic 0.6, roughness 0.22, coat weight 1 and coat roughness 0.1. Use a neutral white base color for tinted paint. Keep windows, trim and tires separate. Check normals and UVs.
4. Use sRGB for base color and emissive, Non-Color for roughness, metallic and normals. Route normal textures through a Normal Map node. Convert smoothness to roughness by inverting it. Bake procedural shaders to textures. Start with 1K or 2K images.
5. Select the whole car including all wheels. Choose File → Export → glTF 2.0, Format → glTF Binary (.glb). Enable Selected Objects and +Y Up. Include normals, UVs and materials. Disable animation and Draco compression. Use embedded PNG or JPEG textures. Save as car.glb. Standard uncompressed GLB and Meshopt are supported.

## 3. Preview before publishing

1. Reimport into an empty Blender scene and inspect the doors, glass, lights and wheels. Aim for a few MB per car on mobile.
2. Put the approved file at models/car.glb in the project root, beside this guide. It takes priority over public/models/concept.glb. The viewer centers and scales the longest horizontal axis to 4.65 scene units. Z-long models are turned 90 degrees. Adjust mount.rotation.y in coupe.js if it faces backward.
3. From the repository root run npm ci and npm run dev. Visit the local URL with #showroom at the end. Test rotation, both lighting modes, every paint swatch, the game and phone layouts. If a swatch does nothing, check the material name.
4. Run npm run build. Commit only the approved GLB and any required credit or copy changes. Pushing to main publishes automatically via GitHub Actions. Removing models/car.glb restores the credited concept car.


## Troubleshooting

* The car looks flat black or pink — reconnect missing images, check Material Preview, and bake Blender-only texture networks. World lights and compositor effects do not transfer.
* Panels disappear — enable Face Orientation in Viewport Overlays and check outward normals. Select affected closed geometry in Edit Mode and press Shift+N to recalculate outside.
* The car is tiny — look for stray geometry far from the vehicle. Use Numpad . to frame the selection.
* Paint changes the wheels too — give the wheels their own material without a BodyPaint prefix. Make a shared material single-user before renaming.
* Glass looks opaque — use a separate material, Principled transmission weight 1, roughness around 0.08 and IOR 1.45. Inspect on a phone as transmission costs extra GPU time.
* The file is too large — resize a copy of each oversized texture, remove invisible geometry and carefully simplify dense interior details. Preserve the silhouettes of wheels and body panels.
