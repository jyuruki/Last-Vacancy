import { createHash } from 'node:crypto';

// Keep the reference focused on authored layout/geometry. New capture metadata
// and separately captured station art should not change this projection.
export function nativeReferenceFields(data) {
  return {
    rooms: data.rooms.map(r => [r.id, r.module, r.name, r.district, r.districtSeed, r.center, r.half, r.height, r.bay, r.zone, r.role]),
    passages: data.passages.map(p => [p.a, p.b, p.side, p.width, p.style, p.gateDepth, p.path, p.widths]),
    entrances: data.entrances,
    spawn: data.spawn,
    shapes: data.shapes,
    interiors: data.interiors.map(i => [i.room, i.type, i.origin, i.axis, i.out, i.lowerStation, i.upperStation, i.lowerYaw, i.upperYaw, i.bounds, i.walls, i.platforms,
      i.stairs.map(s => [s.foot, s.top, s.path, s.width, s.footWidth, s.form]), i.masses, i.obstacles, i.nodes, i.next, i.distances]),
    stations: data.stations.map(s => [s.kind, s.id, s.item, s.label, s.price, s.edge, s.position, s.forward, s.approach, s.use, s.yaw, s.room, s.stock]),
  };
}
export function digest(value) { return createHash('sha256').update(JSON.stringify(value)).digest('hex'); }
