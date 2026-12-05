import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Filter, Layers, AlertTriangle, RefreshCw, Eye, CheckCircle2, ShieldAlert } from 'lucide-react';
import { fetchLiveGrievances } from '../api';

// ── Canonical Taluka Centers (Fallback when GPS is not provided) ─────────────
const TALUKA_COORDINATES = {
  nanded:  [19.1383, 77.3210],
  mukhed:  [18.1234, 77.6789],
  degloor: [18.5432, 77.8901],
  biloli:  [18.7654, 77.5432],
  kandhar: [18.3456, 77.6543],
  // Additional Maharashtra talukas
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

const DEFAULT_CENTER = [19.1383, 77.3210]; // Nanded City Center

// ── Helper to resolve coordinates with deterministic dispersion ─────────────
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

  // Add deterministic jitter so complaints at the same taluka center don't overlap completely
  const hash = Math.abs(
    (ticket.grievance_id || `${index}`).split('').reduce((acc, c) => acc + c.charCodeAt(0), index * 37)
  );
  const angle = (hash % 360) * (Math.PI / 180);
  const radius = 0.008 + ((hash % 15) * 0.002); // ~1km to 3km radius dispersion

  const jitteredLat = base[0] + radius * Math.cos(angle);
  const jitteredLng = base[1] + (radius * 1.2) * Math.sin(angle);
  return [jitteredLat, jitteredLng];
}

// ── Color mappings by Priority ──────────────────────────────────────────────
function getPriorityColor(priority = '') {
  const p = (priority || '').toUpperCase();
  if (p === 'CRITICAL' || p === 'HIGH') return '#dc2626'; // RED
  if (p === 'MEDIUM') return '#eab308'; // YELLOW
  return '#16a34a'; // GREEN (LOW or default)
}

// ── Custom Leaflet Pin Icon ──────────────────────────────────────────────────
function createPinIcon(priority) {
  const color = getPriorityColor(priority);
  const html = `
    <div style="
      position: relative;
      width: 26px;
      height: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="
        width: 22px;
        height: 22px;
        background-color: ${color};
        border: 2.5px solid #ffffff;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      "></div>
      <div style="
        position: absolute;
        top: 6px;
        width: 7px;
        height: 7px;
        background-color: #ffffff;
        border-radius: 50%;
      "></div>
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

  // Load live complaints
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

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 10,
      zoomControl: true,
    });

    // Free OpenStreetMap Tiles (No API key needed)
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

  // Extract unique categories and statuses for filter dropdowns
  const uniqueCategories = useMemo(() => {
    const set = new Set();
    tickets.forEach(t => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set).sort();
  }, [tickets]);

  const uniqueStatuses = useMemo(() => {
    const set = new Set();
    tickets.forEach(t => {
      if (t.status) set.add(t.status);
    });
    return Array.from(set).sort();
  }, [tickets]);

  // Filtered tickets based on dropdowns (never map sensitive or identity-hiding tickets)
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

  // Compute Hotspots: Areas with 3+ complaints within ~3.5km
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
        // Average coordinates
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

  // Update map markers and hotspot circles whenever tickets or filters change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    // 1. Draw Red Hotspot Circles for clusters of 3+ complaints
    hotspots.forEach(hs => {
      const circle = L.circle([hs.lat, hs.lng], {
        color: '#dc2626',
        fillColor: '#ef4444',
        fillOpacity: 0.22,
        radius: 2800, // 2.8 km hotspot radius
        weight: 2,
        dashArray: '4, 6'
      });

      circle.bindPopup(`
        <div style="font-family: system-ui, sans-serif; font-size: 12px; line-height: 1.4;">
          <div style="font-weight: bold; color: #991b1b; display: flex; align-items: center; gap: 4px;">
            <span style="font-size: 14px;">⚠️</span>
            <span>Civic Hotspot Cluster</span>
          </div>
          <div style="margin-top: 4px; color: #1e293b;">
            <strong>${hs.count} Active Grievances</strong> reported within this cluster.
          </div>
          <div style="color: #64748b; font-size: 11px; margin-top: 2px;">
            Area: ${hs.taluka} (${hs.locality})
          </div>
        </div>
      `);
      circle.addTo(layerGroup);
    });

    // 2. Draw Individual Complaint Pins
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
        <div style="font-family: system-ui, sans-serif; font-size: 12px; min-width: 220px; line-height: 1.4;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 6px;">
            <strong style="color: #0f172a; font-size: 13px;">${ticket.grievance_id}</strong>
            <span style="
              font-size: 10px;
              font-weight: bold;
              padding: 2px 6px;
              border-radius: 4px;
              background-color: ${priorityColor}15;
              color: ${priorityColor};
              border: 1px solid ${priorityColor}40;
            ">${priority}</span>
          </div>
          
          <div style="margin-bottom: 4px;">
            <span style="color: #64748b; font-size: 11px;">Category:</span>
            <span style="color: #1e293b; font-weight: 600; margin-left: 4px;">${category}</span>
          </div>

          <div style="margin-bottom: 4px;">
            <span style="color: #64748b; font-size: 11px;">Status:</span>
            <span style="
              display: inline-block;
              font-size: 10px;
              font-weight: 600;
              padding: 1px 6px;
              border-radius: 4px;
              background-color: #f1f5f9;
              color: #334155;
              margin-left: 4px;
            ">${status}</span>
          </div>

          <div style="margin-bottom: 4px;">
            <span style="color: #64748b; font-size: 11px;">Citizen:</span>
            <span style="color: #1e293b; margin-left: 4px;">${citizenName}</span>
          </div>

          <div style="margin-bottom: 4px;">
            <span style="color: #64748b; font-size: 11px;">Date:</span>
            <span style="color: #1e293b; margin-left: 4px;">${submissionDate}</span>
          </div>

          <div style="margin-top: 6px; padding-top: 6px; border-top: 1px solid #f1f5f9; font-size: 11px; color: #475569;">
            📍 ${ticket.broad_location_taluka || 'Nanded'} · ${ticket.broad_location_locality || 'District Area'}
          </div>
          ${onViewDetailsRef.current ? `
            <button type="button" data-view-ticket="${ticket.grievance_id}" style="
              margin-top: 8px;
              width: 100%;
              padding: 6px 10px;
              background-color: #0f172a;
              color: #ffffff;
              border: none;
              border-radius: 6px;
              font-size: 11px;
              font-weight: 700;
              cursor: pointer;
            ">View in detail</button>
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
      {/* ── Top Map Controls & Filters ── */}
      <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left: Summary Title & Legend */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-blue-50 border border-blue-200 rounded-lg text-blue-800">
              <MapPin size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">GIS Civic Hotspot Map</h2>
              <p className="text-xs text-slate-500">
                Live spatial incident clustering across Nanded District
              </p>
            </div>
          </div>

          {/* Map Priority Legend */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200 text-xs">
            <span className="flex items-center gap-1 font-semibold text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block"></span> High / Critical
            </span>
            <span className="flex items-center gap-1 font-semibold text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 inline-block"></span> Medium
            </span>
            <span className="flex items-center gap-1 font-semibold text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block"></span> Low
            </span>
            <span className="flex items-center gap-1 font-semibold text-red-700">
              <span className="w-3 h-3 rounded-full border-2 border-dashed border-red-500 bg-red-100 inline-block"></span> 3+ Hotspot Circle
            </span>
          </div>
        </div>

        {/* Right: Dropdown Filters & Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Dropdown */}
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-600 text-slate-800 cursor-pointer shadow-xs"
            >
              <option value="ALL">All Categories ({tickets.length})</option>
              {uniqueCategories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Status Dropdown */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-600 text-slate-800 cursor-pointer shadow-xs"
            >
              <option value="ALL">All Statuses</option>
              {uniqueStatuses.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={loadGrievances}
            disabled={loading}
            className="p-2 text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            title="Refresh map data"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* ── Active Stats Strip ── */}
      <div className="flex items-center justify-between text-xs px-2 text-slate-600 font-medium">
        <div>
          Showing <strong>{filteredTickets.length}</strong> of <strong>{tickets.length}</strong> grievances mapped.
        </div>
        <div>
          {hotspots.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-red-700 font-bold bg-red-50 px-2 py-0.5 rounded border border-red-200">
              <AlertTriangle size={12} /> {hotspots.length} Concentrated Hotspot Zone(s) Detected
            </span>
          ) : (
            <span className="text-slate-500">No dense hotspot clusters found under current filters.</span>
          )}
        </div>
      </div>

      {/* ── Map Canvas Container ── */}
      <div className="relative bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden h-[560px]">
        {loading && (
          <div className="absolute inset-0 bg-white/70 z-[1000] flex items-center justify-center text-slate-600 text-xs font-semibold">
            <RefreshCw size={18} className="animate-spin mr-2 text-blue-700" />
            Loading geospatial complaint markers...
          </div>
        )}
        <div ref={mapContainerRef} className="w-full h-full z-10" />
      </div>
    </div>
  );
}
