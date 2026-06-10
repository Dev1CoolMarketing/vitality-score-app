const MAPBOX_BASE = 'https://api.mapbox.com/geocoding/v5/mapbox.places';

const token =
  process.env.EXPO_PUBLIC_MAPBOX_TOKEN ??
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN ??
  '';

export type GeocodeFeature = {
  id: string;
  place_name: string;
  center: [number, number];
  text: string;
  context?: { id: string; text: string }[];
};

export async function geocodePlaces(query: string, proximity?: [number, number]) {
  if (!token) {
    throw new Error('Missing Mapbox token. Set EXPO_PUBLIC_MAPBOX_TOKEN or NEXT_PUBLIC_MAPBOX_TOKEN.');
  }
  const searchParams = new URLSearchParams({
    access_token: token,
    limit: '5',
    autocomplete: 'true',
  });
  if (proximity) {
    searchParams.set('proximity', `${proximity[0]},${proximity[1]}`);
  }
  const url = `${MAPBOX_BASE}/${encodeURIComponent(query)}.json?${searchParams.toString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mapbox geocoding failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return (data.features as GeocodeFeature[]) ?? [];
}
