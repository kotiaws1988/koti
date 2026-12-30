import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Search, Crosshair, X } from 'lucide-react';
import './LocationPicker.css';
import { track } from '../services/loading';

export default function LocationPicker({ open, onClose, onSelect, initialValue = '' }) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [query, setQuery] = useState(initialValue);
  const [address, setAddress] = useState(initialValue);
  const [coordinates, setCoordinates] = useState(null);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!open || !mapElement.current || mapRef.current) return;

    const map = L.map(mapElement.current).setView([20.5937, 78.9629], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    map.on('click', event => selectCoordinates(event.latlng.lat, event.latlng.lng));
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [open]);

  async function selectCoordinates(lat, lng) {
    setCoordinates({ lat, lng });
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
    else markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
    mapRef.current.setView([lat, lng], Math.max(mapRef.current.getZoom(), 14));

    try {
      const response = await track(fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`));
      const data = await response.json();
      setAddress(data.display_name || `${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    } catch {
      setAddress(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    }
  }

  async function searchAddress(event) {
    event?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const response = await track(fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`));
      const results = await response.json();
      if (results[0]) {
        const lat = Number(results[0].lat);
        const lng = Number(results[0].lon);
        await selectCoordinates(lat, lng);
        setAddress(results[0].display_name);
      }
    } finally {
      setSearching(false);
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      position => {
        selectCoordinates(position.coords.latitude, position.coords.longitude);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function confirmLocation() {
    if (!coordinates) {
      window.alert('Select a location on the map.');
      return;
    }
    onSelect({
      address,
      latitude: coordinates.lat,
      longitude: coordinates.lng,
      display: `${address} (${coordinates.lat.toFixed(6)}, ${coordinates.lng.toFixed(6)})`
    });
    onClose();
  }

  if (!open) return null;

  return (
    <div className="location-modal-backdrop" role="presentation">
      <div className="location-modal" role="dialog" aria-modal="true" aria-label="Select project location">
        <div className="location-modal-header">
          <div><small>PROJECT LOCATION</small><h3>Select location</h3></div>
          <button type="button" onClick={onClose} aria-label="Close"><X size={18}/></button>
        </div>

        <form className="location-search" onSubmit={searchAddress}>
          <Search size={16}/>
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search address, district, or city" />
          <button type="submit" disabled={searching}>{searching ? 'Searching...' : 'Search'}</button>
        </form>

        <div className="location-map-wrap">
          <div ref={mapElement} className="location-map" />
          <button type="button" className="current-location" onClick={useCurrentLocation} title="Use current location">
            <Crosshair size={17}/>{locating ? 'Locating...' : 'Use my location'}
          </button>
        </div>

        <div className="location-confirm">
          <div className="location-address">
            <MapPin size={17}/>
            <div><small>Selected address</small><strong>{address || 'Click the map to select location'}</strong></div>
          </div>
          {coordinates && <span>{coordinates.lat.toFixed(6)}, {coordinates.lng.toFixed(6)}</span>}
        </div>

        <div className="location-modal-footer">
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="primary" onClick={confirmLocation}>Use location</button>
        </div>
      </div>
    </div>
  );
}
