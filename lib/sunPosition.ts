// suncalc 2.x is a native ESM package with named exports and no default export,
// and it ships its own type declarations.
import { getPosition } from 'suncalc';
import type { SunPosition } from '@/types';
import { normalizeBearing, toRadians } from './geo';

/**
 * Solar geometry and direct-beam exposure on the bus body.
 *
 * A vertical face receives direct beam in proportion to the horizontal
 * component of the solar vector projected onto that face. The selected face
 * is determined by the sun's relative bearing to the bus heading.
 *
 * Atmospheric attenuation uses a Kasten-Young relative-air-mass approximation
 * and a clear-sky Beer-Lambert transmittance proxy. This is a comparative
 * 0–100 index, not a measured irradiance value or a weather forecast.
 */

/** Legacy horizontal-plane proxy retained for compatibility with callers/tests. */
export function sunIntensityFromAltitude(altitudeDegrees: number): number {
  if (altitudeDegrees <= 0) return 0;
  return Math.sin(toRadians(altitudeDegrees)) * 100;
}

/** Approximate relative air mass, stable down to the geometric horizon. */
export function relativeAirMass(altitudeDegrees: number): number {
  if (altitudeDegrees <= 0) return Number.POSITIVE_INFINITY;
  const elevation = Math.min(90, altitudeDegrees);
  return 1 / (Math.sin(toRadians(elevation)) +
    0.50572 * Math.pow(6.07995 + elevation, -1.6364));
}

/**
 * Direct sunlight index on the vertical bus face currently facing the sun.
 * `relativeAngleDegrees` is sun azimuth minus bus heading, in (-180, 180].
 */
export function directExposureOnVerticalFace(
  altitudeDegrees: number,
  relativeAngleDegrees: number,
): number {
  if (altitudeDegrees <= 0) return 0;

  const angle = toRadians(relativeAngleDegrees);
  const altitude = toRadians(Math.min(90, altitudeDegrees));
  const absAngle = Math.abs(relativeAngleDegrees);

  // Project the sun vector onto the outward normal of the nearest bus face.
  const horizontalProjection = absAngle <= 45 || absAngle > 135
    ? Math.abs(Math.cos(angle)) // front/rear face
    : Math.abs(Math.sin(angle)); // left/right side window
  const incidence = Math.cos(altitude) * horizontalProjection;
  if (incidence <= 0) return 0;

  const airMass = relativeAirMass(altitudeDegrees);
  const clearSkyTransmittance = Math.exp(-0.14 * airMass);
  return Math.max(0, Math.min(100, 100 * incidence * clearSkyTransmittance));
}

/**
 * Solar position for an instant and a place.
 *
 * @param timestamp ms since the Unix epoch (an absolute instant; timezone-free)
 */
export function getSunPosition(timestamp: number, latitude: number, longitude: number): SunPosition {
  const { azimuth, altitude } = getPosition(new Date(timestamp), latitude, longitude);

  // Already north-based compass degrees; normalise only to guard against a
  // value landing exactly on 360.
  const azimuthDegrees = normalizeBearing(azimuth);
  const altitudeDegrees = altitude;

  return {
    azimuthDegrees,
    altitudeDegrees,
    isDaylight: altitudeDegrees > 0,
    intensity: sunIntensityFromAltitude(altitudeDegrees),
  };
}

/**
 * Coarse label for the calculated direct-exposure index, used in the interval table.
 */
export function describeIntensity(intensity: number): string {
  if (intensity <= 0) return 'Night';
  if (intensity < 10) return 'Very low';
  if (intensity < 30) return 'Low';
  if (intensity < 60) return 'Moderate';
  return 'Strong';
}
