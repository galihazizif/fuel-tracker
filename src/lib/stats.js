import { consumptionForSegment, toDisplayDistance } from './units.js';

export function computeVehicleStats(logs, system, initialOdoKm = 0) {
  const ascending = [...logs].sort((a, b) => a.odoKm - b.odoKm || a.date.localeCompare(b.date));

  let totalCost = 0;
  let totalLiters = 0;
  for (const log of ascending) {
    totalCost += log.cost;
    totalLiters += log.liters;
  }

  const segments = [];
  let segmentDistanceKm = 0;
  let segmentLiters = 0;

  for (let index = 1; index < ascending.length; index += 1) {
    const previous = ascending[index - 1];
    const current = ascending[index];
    const distanceKm = current.odoKm - previous.odoKm;
    if (distanceKm <= 0) continue;

    segmentDistanceKm += distanceKm;
    segmentLiters += current.liters;
    segments.push({
      id: current.id,
      date: current.date,
      distanceKm,
      consumption: consumptionForSegment(current.liters, distanceKm, system),
    });
  }

  const readings = [initialOdoKm, ...ascending.map((log) => log.odoKm)].filter((value) =>
    Number.isFinite(value),
  );
  const lowestOdo = readings.length > 0 ? Math.min(...readings) : 0;
  const highestOdo = readings.length > 0 ? Math.max(...readings) : 0;
  const trackedDistanceKm = Math.max(highestOdo - lowestOdo, 0);

  const byLogId = {};
  for (const segment of segments) byLogId[segment.id] = segment.consumption;

  const lastRefuelDate = ascending.reduce(
    (latest, log) => (log.date > latest ? log.date : latest),
    '',
  );

  return {
    refuelCount: ascending.length,
    segments,
    byLogId,
    totalCost,
    totalLiters,
    trackedDistanceKm,
    lastOdoKm: highestOdo,
    lastRefuelDate: lastRefuelDate || null,
    avgConsumption:
      segmentDistanceKm > 0 && segmentLiters > 0
        ? consumptionForSegment(segmentLiters, segmentDistanceKm, system)
        : null,
    consumptionDistanceKm: segmentDistanceKm,
    consumptionLiters: segmentLiters,
    costPerDistance:
      trackedDistanceKm > 0 ? totalCost / toDisplayDistance(trackedDistanceKm, system) : null,
  };
}
