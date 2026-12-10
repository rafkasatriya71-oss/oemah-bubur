const $ = s => document.querySelector(s);
const rp = n => "Rp " + Number(n || 0).toLocaleString("id-ID");
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sid = x => String(x ?? "").replace(/[^\w-]/g, "");
const IN = "inp w-full mb-2", CARD = "glass p-4 mb-3";
const BTN = "btn";
// fetch dengan batas waktu, supaya halaman tidak menggantung kalau server Google lambat bangun
const tfetch = (u, o, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(u, {...o, signal: c.signal}).then(r => r.json()).finally(() => clearTimeout(t)); };
const api = b => tfetch(GAS_WEBAPP_URL, {method:"POST", headers:{"Content-Type":"text/plain"}, body:JSON.stringify(b)}, 60000);
const get = p => tfetch(GAS_WEBAPP_URL + "?" + new URLSearchParams(p), {}, 25000);
// layar sementara + penanganan galat: halaman tidak pernah kosong
const muat = () => { $("#app").innerHTML = `<div data-muat class="glass p-6 mt-10 text-center"><div class="text-4xl mb-2">⏳</div><div class="font-bold">Memuat…</div><div class="text-sm text-stone-500 mt-2 slowhint">Server sedang bangun, tunggu sebentar ya.</div></div>`; };
const gagal = (m) => { $("#app").innerHTML = `<div class="glass p-6 mt-10 text-center"><div class="text-4xl mb-2">⚠️</div><div class="font-bold mb-1">Tidak bisa memuat halaman</div><div class="text-sm text-stone-500 mb-3">${esc(m || "Coba lagi sebentar.")}</div><button class="btn w-full" onclick="location.reload()">Coba lagi</button><button class="underline text-sm mt-3" onclick="setupKode()">Atur kode backend</button></div>`; };
const macet = () => { const a = $("#app"); return a && (!a.innerHTML.trim() || a.querySelector("[data-muat]")); };
window.addEventListener("error", e => { if (macet()) gagal("Terjadi kesalahan: " + (e.message || "")); });
window.addEventListener("unhandledrejection", e => { if (macet()) gagal("Server tidak merespons. " + ((e.reason && e.reason.message) || "")); });
const beep = () => { try { const a = new AudioContext(), o = a.createOscillator(); o.connect(a.destination); o.frequency.value = 880; o.start(); o.stop(a.currentTime + .5); } catch (e) {} };
const tglId = s => { const p = String(s).split("-"), b = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"]; return +p[2] + " " + b[+p[1] - 1] + " " + p[0]; };
// Foto disimpan di Google Drive (id file) atau URL https biasa
const fotoUrl = (v, w = 800) => /^https:\/\//.test(v) ? v : "https://drive.google.com/thumbnail?id=" + encodeURIComponent(v) + "&sz=w" + w;
function imgErr(im) { const p = im.parentNode; im.remove(); if (!p.querySelector("img")) p.closest(".ph").classList.add("nofoto"); }
// Perkecil foto di browser sebelum diunggah; hasil: base64 JPEG tanpa awalan data:
const kecil = (file, max = 1000, q = .78) => new Promise((res, rej) => {
  const i = new Image(), u = URL.createObjectURL(file);
  i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = i.width * k; c.height = i.height * k; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", q).split(",")[1]); };
  i.onerror = () => rej(new Error("Foto tidak terbaca")); i.src = u;
});
let tm;

function setupKode() {
  $("#app").innerHTML = `<div class="${CARD} mt-10"><h1 class="text-xl font-bold mb-1">Sambungkan Sistem</h1>
    <p class="text-sm text-stone-500 mb-3">Masukkan kode backend (ID deployment Google Apps Script) atau URL /exec-nya. Cukup sekali per perangkat.</p>
    <input id="kd" placeholder="AKfycb... atau https://script.google.com/.../exec" class="${IN}">
    <button id="kb2" class="${BTN} w-full">Simpan</button></div>`;
  $("#kb2").onclick = () => { const v = $("#kd").value.trim(); if (!v) return; localStorage.setItem("kode_backend", v); location.reload(); };
}

async function guard(role, next) {
  muat();
  await loadConfig();
  if (!GAS_WEBAPP_URL) return setupKode();
  const s = JSON.parse(sessionStorage.getItem("s_" + role) || "null");
  if (s) return next(s);
  $("#app").innerHTML = `<div class="${CARD} mt-10"><h1 class="text-xl font-bold mb-2">Login ${role}</h1>
    <input id="pw" type="password" placeholder="Password" class="${IN}"><div id="le" class="text-red-600 text-sm mb-2"></div>
    <button id="lb" class="${BTN} w-full">Masuk</button></div>`;
  $("#lb").onclick = async () => {
    const r = await api({action:"verify_login", role, password:$("#pw").value});
    if (r.status !== "success") return $("#le").textContent = r.message || "Gagal";
    sessionStorage.setItem("s_" + role, JSON.stringify({role, token:r.token, name:r.name}));
    location.reload();
  };
}
