const solidHeight = 0.6;

function wallSpans(length, opening) {
  if (!opening || opening.state !== 'open' || opening.sill_z_m > 0 ||
      opening.clear_height_m < solidHeight) return [[-length / 2, length / 2]];
  const center = opening.along_face_offset_from_center_m;
  return [[-length / 2, center - opening.width_m / 2],
    [center + opening.width_m / 2, length / 2]];
}

export function marketLayout(layout) {
  const [width, depth] = layout.site_size_m;
  // Blender north (+Y) is Three.js north (-Z).
  const point = ([east, north]) => ({ x: east - width / 2, z: depth / 2 - north });
  const colliders = [];
  const rectangle = ([west, south, east, north]) => ({ type: 'box',
    ...point([(west + east) / 2, (south + north) / 2]), width: east - west, depth: north - south });
  const street = rectangle(layout.street_bounds_m);
  const floors = [{ ...street, zone: 'DP' }];
  const buildingFootprints = [];
  for (const entry of layout.instances) {
    const [east, north, base] = entry.position_m;
    const [w, d, height] = entry.size_m;
    const asset = layout.asset_types[entry.type];
    const radians = entry.yaw_deg * Math.PI / 180;
    const cos = Math.round(Math.cos(radians));
    const sin = Math.round(Math.sin(radians));
    const box = (x, y, span, breadth) => ({
      type: 'box', ...point([east + x * cos - y * sin, north + x * sin + y * cos]),
      width: Math.abs(cos) * span + Math.abs(sin) * breadth,
      depth: Math.abs(sin) * span + Math.abs(cos) * breadth,
    });
    if (entry.type === 'NEN') {
      floors.push({ ...box(0, 0, w, d), zone: entry.zone });
    } else if (asset.layer === 'shell') {
      buildingFootprints.push(box(0, 0, w, d));
      const shell = asset.shell_geometry;
      const thickness = shell.wall_thickness_m;
      for (const face of ['x-', 'x+', 'y-', 'y+']) {
        const horizontal = face.startsWith('y');
        const length = horizontal ? w : d;
        const fixed = ((horizontal ? d : w) - thickness) / 2 * (face.endsWith('+') ? 1 : -1);
        const opening = shell.openings.find(item => item.local_face === face);
        for (const [low, high] of wallSpans(length, opening)) {
          const center = (low + high) / 2;
          colliders.push(horizontal ? box(center, fixed, high - low, thickness)
            : box(fixed, center, thickness, high - low));
        }
      }
    } else if (entry.type === 'CY') {
      colliders.push({ type: 'circle', ...point(entry.position_m), radius: asset.trunk_diameter_m / 2 });
    } else if (base < solidHeight && base + height > 0 &&
      !['surface', 'marking'].includes(asset.layer) && !['RG', 'NE'].includes(entry.type)) {
      colliders.push(box(0, 0, w, d));
    }
  }
  const streetBuildings = layout.street_buildings_m.map(rectangle);
  buildingFootprints.push(...streetBuildings);
  colliders.push(...streetBuildings, ...layout.extra_colliders_m.map(rectangle));
  const markers = layout.gameplay_markers.map(marker => ({ ...point(marker.position_m), kind: marker.kind, name: marker.name }));
  const spawn = point([26, 6.5]);
  const refuges = [{ ...spawn, radius: 1.7, name: 'Cổng chợ' },
    ...markers.filter(marker => marker.kind === 'rest').map(marker => ({ ...marker, radius: 1.25 }))];
  const boundaries = [
    { x: street.x - street.width / 2 - 10, z: street.z, width: 20, depth: street.depth + 40 },
    { x: street.x + street.width / 2 + 10, z: street.z, width: 20, depth: street.depth + 40 },
    { x: street.x, z: street.z - street.depth / 2 - 10, width: street.width, depth: 20 },
    { x: street.x, z: street.z + street.depth / 2 + 10, width: street.width, depth: 20 },
  ].map(wall => ({ type: 'box', ...wall }));

  return { width, depth, street, point, spawn, floors, buildingFootprints, refuges, markers,
    colliders, movementColliders: [...colliders, ...boundaries] };
}
