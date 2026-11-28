export function leafletDocument() {
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>html,body,#map{height:100%;margin:0;background:#efe6d8} .pin{width:16px;height:16px;border-radius:99px;border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.35)}</style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    let map, layer, pending = null;
    window.updateMap = function (data) {
      if (!map) { pending = data; return; }
      layer.clearLayers();
      const start = L.latLng(data.latitude, data.longitude);
      const bounds = L.latLngBounds([start]);
      L.marker(start, { icon: L.divIcon({ className: '', html: '<div class="pin" style="background:#143328"></div>', iconSize: [16,16] }) })
        .bindPopup('<b>Starting point</b><br>' + data.latitude.toFixed(5) + ', ' + data.longitude.toFixed(5))
        .addTo(layer);
      (data.pharmacies || []).forEach(function (pharmacy, index) {
        if (pharmacy.latitude == null || pharmacy.longitude == null) return;
        const color = pharmacy.status === 'COMPLETE' ? '#2f6b45' : '#d0891d';
        const meds = (pharmacy.items || []).filter(function (item) { return item.availableQuantity > 0; })
          .map(function (item) { return item.medicineName + ' × ' + item.availableQuantity; }).join('<br>');
        L.marker([pharmacy.latitude, pharmacy.longitude], { icon: L.divIcon({ className: '', html: '<div class="pin" style="background:' + color + '"></div>', iconSize: [16,16] }) })
          .bindPopup('<b>' + (index + 1) + '. ' + pharmacy.pharmacyName + '</b><br>' + (pharmacy.status === 'COMPLETE' ? 'Accepted in full' : 'Accepted in part') + '<br>' + meds)
          .addTo(layer);
        bounds.extend([pharmacy.latitude, pharmacy.longitude]);
      });
      if (data.route && data.route.length > 1) {
        L.polyline(data.route, { color: '#1f4d3a', weight: 5, opacity: 0.9 }).addTo(layer);
      }
      map.fitBounds(bounds.pad(0.25));
    };
    window.addEventListener('load', function () {
      map = L.map('map', { zoomControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
      layer = L.layerGroup().addTo(map);
      if (pending) window.updateMap(pending);
    });
  </script>
</body>
</html>`
}
