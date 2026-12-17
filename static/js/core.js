/* CITY15 | inti analisis (tanpa DOM, dapat diuji di Node). Jarak lurus (haversine), bukan waktu tempuh. */
(function (root) {
  var KAT = ["kuliner", "belanja", "kesehatan", "pendidikan", "rekreasi", "transportasi"];
  // Jarak lurus pada elipsoid WGS84 (pendekatan lokal, galat < 0,1 m untuk <= 2 km). Sengaja BUKAN haversine bola:
  // di lintang Surabaya bola menggelembungkan jarak utara-selatan ~0,5% sehingga hasil menyimpang dari PostGIS.
  var A = 6378137, E2 = 0.00669437999014;
  function haversine(lat1, lon1, lat2, lon2) { // nama dipertahankan demi kompatibilitas; isinya jarak elipsoidal
    var r = Math.PI / 180, ph = (lat1 + lat2) / 2 * r, s = Math.sin(ph), w = 1 - E2 * s * s;
    var N = A / Math.sqrt(w), M = A * (1 - E2) / (w * Math.sqrt(w));
    var dy = (lat2 - lat1) * r * M, dx = (lon2 - lon1) * r * N * Math.cos(ph);
    return Math.sqrt(dx * dx + dy * dy);
  }
  // data: [[kategori_idx, lon, lat, nama, jenis], ...]
  function radius(data, lon, lat, r, cats) {
    var out = [];
    for (var i = 0; i < data.length; i++) {
      var d = data[i];
      if (cats && cats.indexOf(d[0]) < 0) continue;
      var m = haversine(lat, lon, d[2], d[1]);
      if (m <= r) out.push({ k: d[0], lon: d[1], lat: d[2], nama: d[3], jenis: d[4], jarak: m });
    }
    return out.sort(function (a, b) { return a.jarak - b.jarak; });
  }
  function nearest(data, lon, lat, limit, cats) {
    return radius(data, lon, lat, Infinity, cats).slice(0, limit || 5);
  }
  function skor(found) { // 100 * kategori unik tersedia / 6
    var s = {}; found.forEach(function (f) { s[f.k] = 1; });
    return Math.round(100 * Object.keys(s).length / KAT.length * 10) / 10;
  }
  function ringkas(found) {
    var c = KAT.map(function () { return 0; }); found.forEach(function (f) { c[f.k]++; }); return c;
  }
  function inRing(x, y, ring) { // ray casting
    var ins = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function inPolygon(x, y, poly) { // poly = [outer, ...holes]
    if (!inRing(x, y, poly[0])) return false;
    for (var h = 1; h < poly.length; h++) if (inRing(x, y, poly[h])) return false;
    return true;
  }
  function kecamatanDari(lon, lat, fc) { // FeatureCollection batas -> nama kecamatan atau null
    for (var i = 0; i < fc.features.length; i++) {
      var g = fc.features[i].geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      for (var p = 0; p < polys.length; p++) if (inPolygon(lon, lat, polys[p])) return fc.features[i].properties.nama;
    }
    return null;
  }
  var api = { KAT: KAT, haversine: haversine, radius: radius, nearest: nearest, skor: skor, ringkas: ringkas, kecamatanDari: kecamatanDari };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.City15 = api;
})(this);
