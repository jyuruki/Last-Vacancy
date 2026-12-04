// Open venues reveal ground as the player walks. Keep an independent chart
// per station floor, a shared street chart, and one continuous terrain chart.
const CELL = 3;
const streetKinds = new Set(['street', 'shop', 'plaza']);

export class MapSurvey {
  constructor(world) {
    this.world = world;
    this.charts = new Map();
    this.lastX = Infinity;
    this.lastZ = Infinity;
    this.current = null;
  }

  chartKey(room) {
    if (this.world.venue === 'Nature') return 'reserve';
    if (streetKinds.has(room.metroKind)) return 'street/' + room.level;
    return room.zone + '/' + room.level;
  }

  observe(position, room, riding = false) {
    if (!room || riding) return;
    const key = this.chartKey(room);
    let chart = this.charts.get(key);
    if (!chart) {
      chart = {rows: new Map(), minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity};
      this.charts.set(key, chart);
    }
    if (this.current === chart && Math.hypot(position.x-this.lastX,position.z-this.lastZ) < 1.15) return;
    this.current = chart;
    this.lastX = position.x;
    this.lastZ = position.z;
    const radius = key === 'reserve' ? 14.5 : key.startsWith('street/') ? 53 : 9;
    const minRow = Math.floor((position.z-radius)/CELL), maxRow = Math.floor((position.z+radius)/CELL);
    for (let z = minRow; z <= maxRow; z++) {
      const dz = (z+.5)*CELL-position.z;
      if (Math.abs(dz) > radius) continue;
      const reach = Math.sqrt(radius*radius-dz*dz);
      const left = Math.floor((position.x-reach)/CELL), right = Math.floor((position.x+reach)/CELL);
      let row = chart.rows.get(z);
      if (!row) { row = new Set(); chart.rows.set(z,row); }
      for (let x = left; x <= right; x++) row.add(x);
      chart.minX = Math.min(chart.minX,left*CELL); chart.maxX = Math.max(chart.maxX,(right+1)*CELL);
      chart.minZ = Math.min(chart.minZ,z*CELL); chart.maxZ = Math.max(chart.maxZ,(z+1)*CELL);
    }
  }

  contains(room, position) {
    return this.charts.get(this.chartKey(room)) === this.current &&
      !!this.current?.rows.get(Math.floor(position.z/CELL))?.has(Math.floor(position.x/CELL));
  }

  clip(context, px, pz, minX, maxX, minZ, maxZ) {
    context.beginPath();
    if (this.current) {
      const left = Math.floor(minX/CELL), right = Math.floor(maxX/CELL);
      for (const [z,row] of this.current.rows) {
        if (z*CELL > maxZ || (z+1)*CELL < minZ) continue;
        // Merge adjacent surveyed cells into horizontal spans for the canvas.
        for (const x of row) {
          if (x < left || x > right || x > left && row.has(x-1)) continue;
          let end = x+1;
          while (end <= right && row.has(end)) end++;
          context.rect(px(x*CELL), pz(z*CELL), px(end*CELL)-px(x*CELL), pz((z+1)*CELL)-pz(z*CELL));
        }
      }
    }
    context.clip();
  }
}
