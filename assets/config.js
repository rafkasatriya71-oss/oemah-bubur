// ===== KONEKSI BACKEND (tidak perlu diedit) =====
// Isi "Kode_Backend" (ID deployment Google Apps Script) SEKALI di assets/config.json. Pindah web = upload folder yang sama, tidak ada kode yang diedit.
// Admin tinggal buka /admin/ lalu login. Pelanggan melacak pesanan dengan ID pesanan.
// (Cadangan: ?k=KODE di alamat juga diterima dan disimpan di perangkat.)
const urlDariKode = k => { k = String(k || "").trim(); return !k ? "" : /^https?:\/\//.test(k) ? k : "https://script.google.com/macros/s/" + k + "/exec"; };
let GAS_WEBAPP_URL = (() => { try { const q = new URLSearchParams(location.search).get("k"); if (q) localStorage.setItem("kode_backend", q.trim()); return urlDariKode(q || localStorage.getItem("kode_backend")); } catch (e) { return ""; } })();
const kodeBackend = () => (GAS_WEBAPP_URL.match(/\/macros\/s\/([^/]+)\/exec/) || [])[1] || GAS_WEBAPP_URL;
const ASSET_BASE = document.currentScript.src.replace(/config\.js.*$/, "");
let CFG = { Nama_Toko: "", Tagline: "", Tanggal_Ambil: "", Nomor_Cash: "", Nama_Qris: "", Gambar_Qris: "", Nama_Admin: "" };
async function loadConfig() {
  if (!GAS_WEBAPP_URL) { try { const c = await fetch(ASSET_BASE + "config.json?t=" + Date.now()).then(r => r.json()); if (c.Kode_Backend) GAS_WEBAPP_URL = urlDariKode(c.Kode_Backend); } catch (e) {} }
  if (!GAS_WEBAPP_URL) return;
  try { const r = await fetch(GAS_WEBAPP_URL + "?action=get_config").then(r => r.json()); if (r.config) CFG = { ...CFG, ...r.config }; } catch (e) {}
}
// Halaman: / (pelanggan) | /admin/ (kasir + dapur + kelola menu)
/ Halaman: / (pelanggan) | /admin/ (kasir + dapur + kelola menu)
