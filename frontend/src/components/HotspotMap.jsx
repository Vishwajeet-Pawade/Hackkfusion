import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, AlertTriangle, RefreshCw } from 'lucide-react';
import { fetchLiveGrievances } from '../api';

// ── Canonical Taluka Centers (Fallback when GPS is not provided) ─────────────
const TALUKA_COORDINATES = {
  nanded:      [19.1383, 77.3210],
  mukhed:      [18.1234, 77.6789],
  degloor:     [18.5432, 77.8901],
  biloli:      [18.7654, 77.5432],
  kandhar:     [18.3456, 77.6543],
  ardhapur:    [19.2600, 77.4100],
  mudkhed:     [19.1700, 77.5200],
  bhokar:      [19.2200, 77.6700],
  loha:        [18.9500, 77.1200],
  hadgaon:     [19.4900, 77.6500],
  kinwat:      [19.6300, 78.2000],
  himayatnagar:[19.3400, 77.8900],
  dharmabad:   [18.9000, 77.8500],
  umri:        [19.0500, 77.7000],
  naigaon:     [18.8500, 77.5300],
  nashik:      [19.9975, 73.7898],
  pune:        [18.5204, 73.8567],
};

const DEFAULT_CENTER = [19.1383, 77.3210];

function getCoordinatesForTicket(ticket, index) {
  if (ticket.gps_latitude && ticket.gps_longitude) {
    const lat = Number(ticket.gps_latitude);
    const lng = Number(ticket.gps_longitude);
    if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      return [lat, lng];
    }
  }

  const talukaKey = (ticket.broad_location_taluka || 'nanded').toLowerCase().trim();
  const base = TALUKA_COORDINATES[talukaKey] || DEFAULT_CENTER;

  const hash = Math.abs(
    (ticket.grievance_id || `${index}`).split('').reduce((acc, c) => acc + c.charCodeAt(0), index * 37)
  );
  const angle = (hash % 360) * (Math.PI / 180);
  const radius = 0.008 + ((hash % 15) * 0.002);

  return [
    base[0] + radius * Math.cos(angle),
    base[1] + (radius * 1.2) * Math.sin(angle),
  ];
}

function getPriorityColor(priority = '') {
  const p = (priority || '').toUpperCase();
  if (p === 'CRITICAL' || p === 'HIGH') return '#dc2626';
  if (p === 'MEDIUM') return '#d97706';
  return '#16a34a';
}

function createPinIcon(priority) {
  const color = getPriorityColor(priority);
  const html = `
    <div style="position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
      <div style="width:22px;height:22px;background-color:${color};border:2.5px solid #ffffff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(15,23,42,0.3);"></div>
      <div style="position:absolute;top:6px;width:7px;height:7px;background-color:#ffffff;border-radius:50%;"></div>
    </div>
  `;
  return L.divIcon({
    html,
    className: 'custom-map-pin',
    iconSize: [26, 26],
    iconAnchor: [13, 26],
    popupAnchor: [0, -26]
  });
}

export default function HotspotMap({ onViewDetails }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const onViewDetailsRef = useRef(onViewDetails);
  const ticketsByIdRef = useRef({});
  useEffect(() => {
    onViewDetailsRef.current = onViewDetails;
  }, [onViewDetails]);

  const loadGrievances = async () => {
    setLoading(true);
    try {
      const data = await fetchLiveGrievances();
      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load tickets for map:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGrievances();
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 10,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    layerGroupRef.current = layerGroup;
    mapInstanceRef.current = map;

    const handlePopupClick = (e) => {
      const btn = e.target?.closest?.('[data-view-ticket]');
      if (!btn) return;
      const gid = btn.getAttribute('data-view-ticket');
      const ticketObj = ticketsByIdRef.current[gid];
      if (ticketObj && onViewDetailsRef.current) {
        onViewDetailsRef.current(ticketObj);
      }
    };
    const containerEl = mapContainerRef.current;
    containerEl?.addEventListener('click', handlePopupClick);

    return () => {
      containerEl?.removeEventListener('click', handlePopupClick);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  const uniqueCategories = useMemo(() => {
    const set = new Set();
    tickets.forEach(t => { if (t.category) set.add(t.category); });
    return Array.from(set).sort();
  }, [tickets]);

  const uniqueStatuses = useMemo(() => {
    const set = new Set();
    tickets.forEach(t => { if (t.status) set.add(t.status); });
    return Array.from(set).sort();
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    return tickets.filter(t => {
      if (t.sensitive || t.identity_hiding || t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED') {
        return false;
      }
      const matchesCat = categoryFilter === 'ALL' || t.category === categoryFilter;
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      return matchesCat && matchesStatus;
    });
  }, [tickets, categoryFilter, statusFilter]);

  const hotspots = useMemo(() => {
    const clusters = [];
    const pointsWithCoords = filteredTickets.map((t, idx) => ({
      ticket: t,
      coords: getCoordinatesForTicket(t, idx)
    }));

    const visited = new Set();
    const thresholdKm = 3.5;

    for (let i = 0; i < pointsWithCoords.length; i++) {
      if (visited.has(i)) continue;
      const group = [pointsWithCoords[i]];

      for (let j = i + 1; j < pointsWithCoords.length; j++) {
        const dLat = (pointsWithCoords[i].coords[0] - pointsWithCoords[j].coords[0]) * 111;
        const dLng = (pointsWithCoords[i].coords[1] - pointsWithCoords[j].coords[1]) * 111 * Math.cos(pointsWithCoords[i].coords[0] * Math.PI / 180);
        const dist = Math.sqrt(dLat * dLat + dLng * dLng);

        if (dist <= thresholdKm) {
          group.push(pointsWithCoords[j]);
          visited.add(j);
        }
      }

      if (group.length >= 3) {
        const avgLat = group.reduce((s, p) => s + p.coords[0], 0) / group.length;
        const avgLng = group.reduce((s, p) => s + p.coords[1], 0) / group.length;
        clusters.push({
          lat: avgLat,
          lng: avgLng,
          count: group.length,
          taluka: group[0].ticket.broad_location_taluka || 'District Area',
          locality: group[0].ticket.broad_location_locality || 'Civic Zone'
        });
      }
    }
    return clusters;
  }, [filteredTickets]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    hotspots.forEach(hs => {
      const circle = L.circle([hs.lat, hs.lng], {
        color: '#dc2626',
        fillColor: '#ef4444',
        fillOpacity: 0.18,
        radius: 2800,
        weight: 2,
        dashArray: '4, 6'
      });

      circle.bindPopup(`
        <div style="font-family:system-ui,sans-serif;font-size:12px;line-height:1.45;">
          <div style="font-weight:700;color:#991b1b;">Civic Hotspot Zone</div>
          <div style="margin-top:4px;color:#0f172a;"><strong>${hs.count} Active Grievances</strong> within 3.5 km</div>
          <div style="color:#64748b;font-size:11px;margin-top:2px;">${hs.taluka} · ${hs.locality}</div>
        </div>
      `);
      circle.addTo(layerGroup);
    });

    const nextById = {};
    filteredTickets.forEach((ticket, idx) => {
      if (ticket.grievance_id) nextById[ticket.grievance_id] = ticket;
      const coords = getCoordinatesForTicket(ticket, idx);
      const icon = createPinIcon(ticket.priority);
      const marker = L.marker(coords, { icon });

      const citizenName = ticket.citizen_name || 'Citizen';
      const submissionDate = ticket.submission_date || 'Recently submitted';
      const category = ticket.category || 'General';
      const status = ticket.status || 'In Progress';
      const priority = (ticket.priority || 'MEDIUM').toUpperCase();
      const priorityColor = getPriorityColor(priority);

      const popupContent = `
        <div style="font-family:system-ui,sans-serif;font-size:12px;min-width:220px;line-height:1.45;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:6px;margin-bottom:6px;">
            <strong style="color:#0f172a;font-size:13px;font-family:monospace;">${ticket.grievance_id}</strong>
            <span style="font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background-color:${priorityColor}15;color:${priorityColor};border:1px solid ${priorityColor}40;">${priority}</span>
          </div>
          <div style="margin-bottom:3px;"><span style="color:#64748b;">Category:</span> <strong style="color:#1e293b;">${category}</strong></div>
          <div style="margin-bottom:3px;"><span style="color:#64748b;">Status:</span> <span style="color:#334155;font-weight:600;">${status}</span></div>
          <div style="margin-bottom:3px;"><span style="color:#64748b;">Citizen:</span> <strong style="color:#1e293b;">${citizenName}</strong></div>
          <div style="margin-bottom:3px;"><span style="color:#64748b;">Date:</span> <span style="color:#334155;">${submissionDate}</span></div>
          <div style="margin-top:6px;padding-top:6px;border-top:1px solid #f1f5f9;font-size:11px;color:#475569;">
            ${ticket.broad_location_taluka || 'Nanded'} · ${ticket.broad_location_locality || 'District Area'}
          </div>
          ${onViewDetailsRef.current ? `
            <button type="button" data-view-ticket="${ticket.grievance_id}" style="margin-top:8px;width:100%;padding:6px 10px;background-color:#0f172a;color:#ffffff;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;">View Case Dossier</button>
          ` : ''}
        </div>
      `;

      marker.bindPopup(popupContent);
      marker.addTo(layerGroup);
    });
    ticketsByIdRef.current = nextById;
  }, [filteredTickets, hotspots]);

  return (
    <div className="space-y-4">
      {/* Controls & Legend */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 border border-blue-200 rounded-lg text-blue-700">
              <MapPin size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">District Spatial View</h2>
              <p className="text-xs text-slate-500">Protected / sensitive cases are excluded from map pins</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pl-0 sm:pl-4 sm:border-l border-slate-200 text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> High / Critical
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" /> Medium
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block" /> Low
            </span>
            <span className="flex items-center gap-1.5 font-semibold text-rose-700">
              <span className="w-3 h-3 rounded-full border-2 border-dashed border-red-500 bg-red-100 inline-block" /> 3+ Hotspot
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-800 cursor-pointer"
          >
            <option value="ALL">All Categories ({tickets.length})</option>
            {uniqueCategories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-800 cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            {uniqueStatuses.map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadGrievances}
            disabled={loading}
            className="px-3 py-1.5 text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1 text-slate-500 officer-tabular">
        <div>
          Showing <strong className="text-slate-800">{filteredTickets.length}</strong> of <strong className="text-slate-800">{tickets.length}</strong> non-sensitive grievances
        </div>
        <div>
          {hotspots.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-rose-700 font-semibold bg-rose-50 px-2.5 py-0.5 rounded-md border border-rose-200">
              <AlertTriangle size={12} /> {hotspots.length} Concentrated Hotspot Zone(s) Detected
            </span>
          ) : (
            <span>No dense 3+ hotspot clusters under current filters</span>
          )}
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden h-[560px]">
        {loading && (
          <div className="absolute inset-0 bg-white/75 z-[1000] flex items-center justify-center text-slate-600 text-xs font-semibold">
            <RefreshCw size={16} className="animate-spin mr-2 text-blue-700" />
            Loading geospatial complaint markers...
          </div>
        )}
        <div ref={mapContainerRef} className="w-full h-full z-10" />
      </div>
    </div>
  );
}
