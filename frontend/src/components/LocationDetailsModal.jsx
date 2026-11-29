import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, X, ExternalLink, Navigation, Copy, Check, Building2 } from 'lucide-react';
import { resolveLocationName } from '../utils/locationResolver';

export default function LocationDetailsModal({ ticket, onClose, onNavigateToHotspot }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const [copied, setCopied] = React.useState(false);

  if (!ticket) return null;

  const lat = Number(ticket.gps_latitude);
  const lng = Number(ticket.gps_longitude);
  const hasCoords = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
  const locationName = resolveLocationName(ticket);
  const taluka = ticket.broad_location_taluka || ticket.taluka || 'Nanded';
  const district = ticket.district || 'Nanded';
  const locality = ticket.broad_location_locality || ticket.locality || 'Locality Center';

  useEffect(() => {
    if (!hasCoords || !mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    try {
      const map = L.map(mapContainerRef.current, {
        center: [lat, lng],
        zoom: 15,
        zoomControl: true,
        attributionControl: false
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      // Custom government marker
      const pinIcon = L.divIcon({
        className: 'custom-gps-pin',
        html: `
          <div style="background-color: #dc2626; width: 28px; height: 28px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 4px 8px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14]
      });

      const marker = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; line-height: 1.4; padding: 2px;">
          <strong style="color: #0f172a; display: block; font-size: 13px;">${locationName}</strong>
          <div style="color: #475569; margin-top: 4px;">Grievance ID: <strong>${ticket.grievance_id || 'N/A'}</strong></div>
          <div style="color: #475569;">GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}</div>
        </div>
      `).openPopup();

      // Circle buffer ~100m
      L.circle([lat, lng], {
        color: '#dc2626',
        fillColor: '#ef4444',
        fillOpacity: 0.15,
        radius: 120
      }).addTo(map);

      mapInstanceRef.current = map;

      // Invalidate size after layout
      setTimeout(() => {
        map.invalidateSize();
      }, 200);
    } catch (err) {
      console.error('Error initializing GPS modal map:', err);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [lat, lng, hasCoords, locationName, ticket.grievance_id]);

  const handleCopy = () => {
    const textToCopy = `${locationName}\nCoordinates: ${lat}, ${lng}\nTaluka: ${taluka}, District: ${district}\nGrievance ID: ${ticket.grievance_id || 'N/A'}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const googleMapsUrl = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${locationName} ${lat},${lng}`)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${locationName}`)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-800 text-white flex items-center justify-center">
              <MapPin className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">
                Geographical Evidence & Location Details
              </h2>
              <p className="text-[11px] text-slate-300">
                Official RTS Geotagged Complaint Location · Grievance {ticket.grievance_id}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          
          {/* Prominent Location Name Banner */}
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
            <div className="flex items-start space-x-3">
              <MapPin className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900 block">
                  Identified Location / Address:
                </span>
                <h3 className="text-base font-extrabold text-slate-900 leading-snug mt-0.5">
                  {locationName}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Administrative Area: <strong className="text-slate-800">{locality}</strong> · Taluka: <strong className="text-slate-800">{taluka}</strong> · District: <strong className="text-slate-800">{district}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Map Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-blue-700" />
                Live Satellite / Street Geotag Preview
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                WGS84 High Precision GPS Fix
              </span>
            </div>
            {hasCoords ? (
              <div 
                ref={mapContainerRef} 
                className="w-full h-56 rounded-xl border border-slate-300 shadow-inner overflow-hidden relative z-0"
              />
            ) : (
              <div className="w-full h-44 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-600 font-semibold">
                <span>GPS coordinates not captured by citizen device. Registered under taluka jurisdiction: {taluka}.</span>
              </div>
            )}
          </div>

          {/* Coordinates & Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Latitude</span>
              <span className="text-xs font-mono font-extrabold text-slate-900">
                {hasCoords ? `${lat.toFixed(5)}° N` : 'Not Available'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Longitude</span>
              <span className="text-xs font-mono font-extrabold text-slate-900">
                {hasCoords ? `${lng.toFixed(5)}° E` : 'Not Available'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Administrative Unit</span>
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1">
                <Building2 className="w-3 h-3 text-blue-700" />
                {taluka} Sub-Division
              </span>
            </div>
          </div>

          {/* Grievance Context Snippet */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <span className="font-bold text-slate-700 block mb-1">Incident Report Context:</span>
            <p className="text-slate-800 italic leading-relaxed">
              "{ticket.complaint_text}"
            </p>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="px-6 py-3.5 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 cursor-pointer shadow-xs transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
              <span>{copied ? 'Copied Location' : 'Copy Details'}</span>
            </button>

            {onNavigateToHotspot && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateToHotspot();
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-800 text-white hover:bg-blue-900 cursor-pointer shadow-xs transition"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>View in Hotspot Map</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer shadow-xs transition"
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
              <span>Open in Google Maps ↗</span>
            </a>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer transition"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
