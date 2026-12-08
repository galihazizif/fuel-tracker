export const KM_PER_MILE = 1.609344;
export const LITERS_PER_GALLON = 3.785411784;

export const UNIT_SYSTEMS = {
  metric: {
    id: 'metric',
    label: 'Metric',
    compactLabel: 'km · L',
    distanceUnit: 'km',
    volumeUnit: 'L',
    consumptionUnit: 'L/100km',
    lowerConsumptionIsBetter: true,
  },
  imperial: {
    id: 'imperial',
    label: 'Imperial',
    compactLabel: 'mi · gal',
    distanceUnit: 'mi',
    volumeUnit: 'gal',
    consumptionUnit: 'MPG',
    lowerConsumptionIsBetter: false,
  },
};

export function getUnitSystem(id) {
  return UNIT_SYSTEMS[id] ?? UNIT_SYSTEMS.metric;
}

export function toDisplayDistance(km, system) {
  return system === 'imperial' ? km / KM_PER_MILE : km;
}

export function fromDisplayDistance(value, system) {
  return system === 'imperial' ? value * KM_PER_MILE : value;
}

export function toDisplayVolume(liters, system) {
  return system === 'imperial' ? liters / LITERS_PER_GALLON : liters;
}

export function fromDisplayVolume(value, system) {
  return system === 'imperial' ? value * LITERS_PER_GALLON : value;
}

export function consumptionForSegment(liters, km, system) {
  if (!(liters > 0) || !(km > 0)) return null;
  if (system === 'imperial') {
    const miles = km / KM_PER_MILE;
    const gallons = liters / LITERS_PER_GALLON;
    return miles / gallons;
  }
  return (liters / km) * 100;
}

export function distancePerVolume(liters, km, system) {
  if (!(liters > 0) || !(km > 0)) return null;
  if (system === 'imperial') {
    return km / KM_PER_MILE / (liters / LITERS_PER_GALLON);
  }
  return km / liters;
}

export function volumePer100Distance(liters, km, system) {
  if (!(liters > 0) || !(km > 0)) return null;
  if (system === 'imperial') {
    return (liters / LITERS_PER_GALLON / (km / KM_PER_MILE)) * 100;
  }
  return (liters / km) * 100;
}
