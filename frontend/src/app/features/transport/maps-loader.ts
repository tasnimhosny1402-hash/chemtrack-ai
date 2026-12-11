/// <reference types="google.maps" />
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

let configured = false;

export async function loadTripMap(key: string, arabic: boolean) {
  if (!configured) {
    setOptions({key, v: 'quarterly', region: 'OM', language: arabic ? 'ar' : 'en'});
    configured = true;
  }
  const [maps, marker] = await Promise.all([importLibrary('maps'), importLibrary('marker')]);
  return {Map: maps.Map, Marker: marker.AdvancedMarkerElement};
}
