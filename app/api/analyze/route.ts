import { NextResponse } from 'next/server';

import type {
  AnalyzeRequestBody,
  AnalyzeResponse,
  RouteRecommendation,
} from '@/types';
import { AppError } from '@/lib/errors';
import { computeRoutes, resolvePlaceFromLink } from '@/lib/osm';
import { summarizeExposure } from '@/lib/exposureCalculator';
import {
  chooseIntervalMinutes,
  sampleRoute,
} from '@/lib/routeSampling';
import { timeZoneForCoordinates, zonedWallClockToUtc } from '@/lib/time';
import {
  isPlainObject,
  isValidCalendarDate,
  isValidClockTime,
  MAX_MAP_LINK_LENGTH,
  MAX_REQUEST_BODY_BYTES,
} from '@/lib/inputValidation';

/**
 * POST /api/analyze
 *
 * Orchestration only - every calculation lives in a pure module under `lib/`:
 *
 *   1. validate input
 *   2. resolve both links to coordinates (expanding short links, geocoding names)
 *   3. resolve the origin's timezone and turn the wall clock into a real instant
 *   4. ask OSRM for the primary route plus alternatives
 *   5. sample each route at five-minute interval midpoints and evaluate the sun
 *   6. aggregate into a per-route recommendation
 */
export async function POST(request: Request): Promise<NextResponse<AnalyzeResponse>> {
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BODY_BYTES) {
      throw new AppError('INVALID_ORIGIN_LINK', 'The request is too large.', { status: 400 });
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!isPlainObject(parsed)) {
      throw new AppError('INVALID_ORIGIN_LINK', 'The request body must be a JSON object.', { status: 400 });
    }
    const allowedKeys = new Set(['originLink', 'destinationLink', 'date', 'startTime']);
    if (Object.keys(parsed).some((key) => !allowedKeys.has(key))) {
      throw new AppError('INVALID_ORIGIN_LINK', 'The request contains unsupported fields.', { status: 400 });
    }
    const body = parsed as Partial<AnalyzeRequestBody>;

    // --- 1. Validate ---------------------------------------------------------
    if (typeof body.originLink !== 'string' || !body.originLink.trim()) {
      throw new AppError('INVALID_ORIGIN_LINK', 'Please paste a map link for the starting point.');
    }
    if (typeof body.destinationLink !== 'string' || !body.destinationLink.trim()) {
      throw new AppError('INVALID_DESTINATION_LINK', 'Please paste a map link for the destination.');
    }
    if (typeof body.date !== 'string' || !body.date.trim()) {
      throw new AppError('MISSING_DATE', 'Please choose a trip date.');
    }
    if (!isValidCalendarDate(body.date)) {
      throw new AppError('MISSING_DATE', 'Enter a valid calendar date between 1900 and 2100 in YYYY-MM-DD format.', { status: 400 });
    }
    if (typeof body.startTime !== 'string' || !body.startTime.trim()) {
      throw new AppError('MISSING_TIME', 'Please choose a trip start time.');
    }
    if (!isValidClockTime(body.startTime)) {
      throw new AppError('MISSING_TIME', 'Enter a valid 24-hour time between 00:00 and 23:59.', { status: 400 });
    }
    if (body.originLink.length > MAX_MAP_LINK_LENGTH || body.destinationLink.length > MAX_MAP_LINK_LENGTH) {
      throw new AppError('INVALID_ORIGIN_LINK', 'Map links must be 2,048 characters or fewer.', { status: 400 });
    }

    body.originLink = body.originLink.trim();
    body.destinationLink = body.destinationLink.trim();

    const warnings: string[] = [];

    // --- 2. Resolve both endpoints ------------------------------------------
    // Sequential rather than parallel so that a bad origin link produces the
    // origin-specific error instead of whichever request happened to reject first.
    // It also keeps us inside Nominatim's one-request-per-second usage policy on
    // the links that need geocoding at all.
    const origin = await resolvePlaceFromLink(body.originLink, 'origin');
    const destination = await resolvePlaceFromLink(body.destinationLink, 'destination');

    if (origin.source === 'geocoded') {
      warnings.push(`The starting point was resolved by name to "${origin.label}".`);
    }
    if (destination.source === 'geocoded') {
      warnings.push(`The destination was resolved by name to "${destination.label}".`);
    }

    // --- 3. Timezone-correct departure instant -------------------------------
    const timeZone = timeZoneForCoordinates(origin.lat, origin.lng);
    if (timeZone === 'UTC') {
      warnings.push(
        'No timezone could be determined for the starting coordinates, so times are treated as UTC.',
      );
    }
    const departureTimestamp = zonedWallClockToUtc(body.date, body.startTime, timeZone);

    // --- 4. Routes -----------------------------------------------------------
    // The departure time plays no part in routing - OSRM has no traffic model -
    // so it is used only when the sun is evaluated along the route below.
    const { routes, warnings: routeWarnings } = await computeRoutes(origin, destination);
    warnings.push(...routeWarnings);

    // --- 5 & 6. Sample and summarise each route ------------------------------
    const intervalMinutes = chooseIntervalMinutes(
      Math.min(...routes.map((route) => route.durationSeconds)),
    );


    const recommendations: RouteRecommendation[] = [];
    for (const route of routes) {
      try {
        const samples = sampleRoute(route, {
          departureTimestamp,
          timeZone,
          intervalMinutes,
        });
        const hasStepData = route.steps.some((step) => step.durationSeconds > 0);
        recommendations.push({
          route,
          samples,
          summary: summarizeExposure(samples, {
            routeDurationSeconds: route.durationSeconds,
            hasStepData,
          }),
        });
      } catch {
        // One unusable route must not sink the whole response.
        warnings.push(`"${route.name}" was skipped because its path data could not be sampled.`);
      }
    }

    if (recommendations.length === 0) {
      throw new AppError(
        'INSUFFICIENT_POLYLINE',
        'None of the returned routes had enough path data to analyse.',
      );
    }

    const nightRoutes = recommendations.filter((r) => r.summary.daylightPercentage < 15);
    if (nightRoutes.length === recommendations.length) {
      warnings.push(
        'The sun is below the horizon for essentially the whole journey on every route - ' +
          'this is a night trip and seat choice will not affect sun exposure.',
      );
    }

    return NextResponse.json({
      ok: true,
      origin,
      destination,
      timeZone,
      departureTimestamp,
      intervalMinutes,
      routes: recommendations,
      warnings,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message, hint: error.hint },
        { status: error.status },
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { ok: false, code: 'INTERNAL_ERROR', message: 'The request body was not valid JSON.' },
        { status: 400 },
      );
    }

    console.error('[analyze] unexpected failure', error);
    return NextResponse.json(
      {
        ok: false,
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong while analysing this trip.',
        hint: error instanceof Error ? error.message : undefined,
      },
      { status: 500 },
    );
  }
}
