/* ============ ADMIN: kasir + dapur + kelola menu + pengaturan ============ */
let SES, T, tab = "pesanan", flt = "bayar", ORD = [], MN = [], mf = null, dc = "", cash = {}, seen = -1, pbSeen = -1, sc = null, Q = "", qrisId = "";
const GR = {
  bayar: o => o.Status_Pesanan === "MENUNGGU_BAYAR",
  dapur: o => o.Status_Pesanan === "ANTRI" || o.Status_Pesanan === "DIMASAK",
  siap: o => o.Status_Pesanan === "SIAP_DIAMBIL",
  arsip: o => o.Status_Pesanan === "SELESAI" || o.Status_Pesanan === "BATAL"
};
const GL = {bayar: "💳 Bayar", dapur: "🍳 Dapur", siap: "✅ Siap", arsip: "📦 Arsip"};
const itemsA = o => { try { return JSON.parse(o.Detail_Item) || []; } catch (e) { return []; } };
const opsiA = i => Object.entries(i.opsi || {}).map(([k, v]) => esc(k) + ": " + esc(v)).join(" · ") + (i.cat ? (Object.keys(i.opsi || {}).length ? " · " : "") + "📝 " + esc(i.cat) : "");
const call = async (a, extra = {}) => { try { return await api({action: a, token: T, ...extra}); } catch (e) { return {status: "error", message: "Koneksi gagal"}; } };
function toast(t) { const e = $("#ts"); if (!e) return; e.textContent = t; e.style.display = "block"; clearTimeout(toast.h); toast.h = setTimeout(() => e.style.display = "none", 2500); }
function logout() { sessionStorage.removeItem("s_admin"); location.reload(); }

async function admin(s) {
  SES = s; T = s.token;
  $("#app").innerHTML = `<div id="top"></div><div id="body"></div><div id="ts" class="glass" style="display:none;position:fixed;top:12px;left:50%;transform:translateX(-50%);padding:.5rem 1rem;z-index:60;font-size:.9rem"></div>`;
  goTab("pesanan");
  tm = setInterval(() => { if (tab === "pesanan" && !document.hidden) loadOrd(); }, 5000);
}
function drawTop() {
  $("#top").innerHTML = `<div class="flex items-center justify-between mb-3"><div><h1 class="text-xl font-bold">🛠️ Admin</h1><div class="text-xs text-stone-500">${esc(CFG.Nama_Toko || "")} · ${esc(SES.name || "")}</div></div><button class="ch" onclick="logout()">Keluar</button></div>
  <div class="chips mb-3">${[["pesanan", "🧾 Pesanan"], ["menu", "🍽️ Menu"], ["set", "⚙️ Pengaturan"]].map(t => `<button class="ch ${tab === t[0] ? "on" : ""}" onclick="goTab('${t[0]}')">${t[1]}</button>`).join("")}</div>`;
}
async function goTab(t) {
  if (sc) { try { await sc.stop(); } catch (e) {} sc = null; }
  tab = t; mf = null; dc = ""; drawTop(); drawBody();
  if (t === "pesanan") loadOrd(); else if (t === "menu") { await loadMenu(); if (tab === "menu") drawBody(); }
}
function drawBody() {
  const b = $("#body");
  if (tab === "pesanan") { b.innerHTML = `<div class="flex gap-2 mb-2"><input id="q" class="${IN} !mb-0 flex-1" placeholder="Cari ID / nama" value="${esc(Q)}" oninput="Q=this.value;drawLst()"><button class="ch" onclick="scan()">📷 Scan</button></div><div id="rd" class="mb-2"></div><div id="fl" class="chips mb-3"></div><div id="lst"></div>`; drawLst(); }
  else if (tab === "menu") b.innerHTML = mf ? formHtml() : menuHtml();
  else { qrisId = CFG.Gambar_Qris || ""; b.innerHTML = setHtml(); linkQr(); }
}

/* ---------- Pesanan (kasir + dapur) ---------- */
async function loadOrd() {
  let r; try { r = await get({action: "get_orders", token: T}); } catch (e) { return; }
  if (r.status !== "success") { if (/berwenang/i.test(r.message || "")) logout(); return; }
  ORD = r.orders || [];
  const pb = ORD.filter(o => o.Bukti_URL && o.Status_Pembayaran !== "LUNAS").length;
  if ((seen >= 0 && ORD.length > seen) || (pbSeen >= 0 && pb > pbSeen)) { beep(); toast("🔔 Ada pesanan / bukti baru"); }
  seen = ORD.length; pbSeen = pb;
  if (tab === "pesanan") drawLst();
}
function drawLst() {
  const l = $("#lst"); if (!l) return;
  const ae = document.activeElement; if (ae && ae.tagName === "INPUT" && l.contains(ae)) return; // jangan ganggu saat mengetik uang diterima
  const q = Q.trim().toLowerCase();
  $("#fl").innerHTML = Object.keys(GR).map(k => `<button class="ch ${k === flt && !q ? "on" : ""}" onclick="flt='${k}';Q='';$('#q').value='';drawLst()">${GL[k]} ${ORD.filter(GR[k]).length}</button>`).join("");
  let list = q ? ORD.filter(o => (o.ID_Pesanan + " " + o.Nama_Pemesan).toLowerCase().includes(q)).reverse() : ORD.filter(GR[flt]);
  if (!q && flt === "arsip") list = list.reverse();
  l.innerHTML = list.slice(0, 50).map(card).join("") || `<div class="text-stone-500 text-center py-8">Tidak ada pesanan.</div>`;
}
const kemb = (id, tot) => { const v = +cash[id] || 0; return v ? (v >= tot ? `Kembalian: <b>${rp(v - tot)}</b>` : `Kurang: <b class="text-rose-400">${rp(tot - v)}</b>`) : ""; };
function cashIn(id, tot, el) { cash[id] = el.value; $("#kb-" + id).innerHTML = kemb(id, tot); }
function card(o) {
  const id = sid(o.ID_Pesanan), st = o.Status_Pesanan, qr = o.Metode_Pembayaran === "QRIS", tot = +o.Total_Harga || 0, u = String(o.Bukti_URL || "");
  let act = "";
  if (st === "MENUNGGU_BAYAR") {
    act = (qr ? `<div class="text-sm mt-2">Pengirim: <b>${esc(o.Nama_Pengirim || "-")}</b><br>${u.startsWith("https://") ? `<a class="underline text-sky-400" target="_blank" rel="noopener" href="${esc(u)}">🖼️ Lihat bukti transfer</a>` : `<span class="text-amber-400">Belum ada bukti transfer</span>`}</div>`
      : `<input type="number" inputmode="numeric" class="${IN} mt-2" placeholder="Uang diterima" value="${esc(cash[id] || "")}" oninput="cashIn('${id}',${tot},this)"><div class="text-sm mb-2" id="kb-${id}">${kemb(id, tot)}</div>`) +
      `<div class="flex gap-2 mt-2"><button class="${BTN} bg-green-600 flex-1" onclick="act('${id}','payment')">✅ ${qr ? "Verifikasi & Lunas" : "Terima Pembayaran"}</button><button class="ch" onclick="act('${id}','batal')">${dc === id ? "Yakin batal?" : "Batal"}</button></div>`;
  } else if (st === "ANTRI") act = `<div class="text-sm text-stone-500 mt-2">📅 Terjadwal${CFG.Tanggal_Ambil ? " · ambil " + tglId(CFG.Tanggal_Ambil) : ""}</div><button class="${BTN} w-full mt-2" onclick="act('${id}','masak')">🍳 Mulai Masak</button>`;
  else if (st === "DIMASAK") act = `<button class="${BTN} bg-green-600 w-full mt-2" onclick="act('${id}','siap')">✅ Tandai Siap Diambil</button>`;
  else if (st === "SIAP_DIAMBIL") act = `<button class="${BTN} w-full mt-2" onclick="act('${id}','selesai')">📦 Sudah Diambil (Selesai)</button>`;
  const cls = st === "DIMASAK" ? "c-DIMASAK" : st === "SELESAI" || st === "SIAP_DIAMBIL" ? "c-SELESAI" : "c-MENUNGGU";
  return `<div class="glass p-4 mb-3"><div class="flex justify-between items-start gap-2"><div><b>${esc(o.ID_Pesanan)}</b><div class="text-sm">${esc(o.Nama_Pemesan)} · <a class="underline text-sky-400" target="_blank" href="https://wa.me/${sid(o.No_HP)}">${esc(o.No_HP)}</a></div></div><span class="chip ${cls}">${esc(st.replace(/_/g, " "))}</span></div>
    <div class="mt-2">${itemsA(o).map(i => `<div class="text-sm">${i.qty}× <b>${esc(i.nama)}</b><span class="text-stone-500"> ${opsiA(i)}</span></div>`).join("")}</div>
    <div class="row"><span>${qr ? "📱 QRIS" : "💵 Cash"} · ${o.Status_Pembayaran === "LUNAS" ? "Lunas" : "Belum bayar"}</span><b>${rp(tot)}</b></div>${act}</div>`;
}
async function act(id, type) {
  if (type === "batal" && dc !== id) { dc = id; return drawLst(); }
  dc = "";
  const r = await call("update_status", {type, id});
  toast(r.status === "success" ? "✔ Tersimpan" : r.message || "Gagal");
  await loadOrd();
}
async function scan() {
  if (sc) { try { await sc.stop(); } catch (e) {} sc = null; $("#rd").innerHTML = ""; return; }
  if (typeof Html5Qrcode === "undefined") return toast("Pemindai belum siap");
  sc = new Html5Qrcode("rd");
  try { await sc.start({facingMode: "environment"}, {fps: 10, qrbox: 220}, txt => { Q = String(txt).trim(); $("#q").value = Q; scan(); drawLst(); }); }
  catch (e) { sc = null; toast("Kamera tidak bisa dibuka"); }
}

/* ---------- Menu (harga, foto lebih dari 1, pilihan) ---------- */
async function loadMenu() { try { MN = (await get({action: "get_menu"})).menu || []; } catch (e) { toast("Gagal memuat menu"); } }
function menuHtml() {
  const seed = MN.length ? `<button class="ch mt-2" id="sd" onclick="seedMenu()">📥 Impor menu awal (yang sudah ada dilewati)</button>` : `<div class="glass p-4 mb-3"><b>Menu masih kosong</b><div class="text-sm text-stone-500 mb-2">Impor menu awal dari poster: 10 menu lengkap dengan foto dan harga. Bisa diubah lagi setelahnya.</div><button class="${BTN} w-full" id="sd" onclick="seedMenu()">📥 Impor Menu Awal</button></div>`;
  return (MN.length ? "" : seed) + `<button class="${BTN} w-full mb-3" onclick="menuNew()">+ Tambah Menu</button>` + (MN.map(m => {
    const id = sid(m.id);
    return `<div class="glass p-3 mb-2 ${m.aktif ? "" : "opacity-60"}"><div class="flex gap-3 items-center">${m.foto[0] ? `<img class="thumb" src="${esc(fotoUrl(m.foto[0], 200))}" alt="" onerror="this.style.visibility='hidden'">` : `<div class="thumb grid place-items-center text-2xl">🍽️</div>`}
      <div class="min-w-0 flex-1"><b class="block truncate">${esc(m.nama)}</b><div class="text-sm text-stone-500">${rp(m.harga)}${m.kat ? " · " + esc(m.kat) : ""} · 📷 ${m.foto.length}${m.aktif ? "" : " · Habis"}</div></div></div>
      <div class="chips mt-2"><button class="ch" onclick="menuEdit('${id}')">✏️ Edit</button><button class="ch" onclick="menuToggle('${id}')">${m.aktif ? "Tandai Habis" : "Aktifkan"}</button><button class="ch" onclick="menuMove('${id}',-1)">↑</button><button class="ch" onclick="menuMove('${id}',1)">↓</button><button class="ch" onclick="menuDel('${id}')">${dc === id ? "Yakin hapus?" : "🗑️"}</button></div></div>`;
  }).join("") || "") + (MN.length ? seed : "");
}
const blobB64 = async b => { const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
// Impor menu awal: foto diambil dari assets/menu/, diunggah ke Google Drive, lalu menu disimpan ke sheet
async function seedMenu() {
  const bt = $("#sd"); bt.disabled = true; bt.textContent = "Menyiapkan…";
  let D; try { D = await fetch(ASSET_BASE + "menu-awal.json?t=" + Date.now()).then(r => r.json()); } catch (e) { bt.disabled = false; return toast("menu-awal.json tidak ditemukan"); }
  const ada = new Set(MN.map(m => m.nama.trim().toLowerCase())), items = (D.menu || []).filter(m => !ada.has(m.nama.trim().toLowerCase())); let n = 0, ok = 0;
  for (const m of items) {
    bt.textContent = `Mengimpor ${++n}/${items.length}: ${m.nama}…`;
    const foto = [];
    for (const p of m.foto || []) { try { const r = await call("upload_foto", {mime: "image/jpeg", image: await blobB64(await fetch(ASSET_BASE + p).then(x => x.blob()))}); if (r.status === "success") foto.push(r.id); } catch (e) {} }
    const r = await call("save_menu", {menu: {nama: m.nama, harga: m.harga, kat: m.kat || "", desk: m.desk || "", foto, opsi: m.opsi || [], aktif: true}});
    if (r.status !== "success") { toast(r.message || "Gagal menyimpan " + m.nama); break; } ok++;
  }
  if (D.toko && (!CFG.Nama_Toko || CFG.Nama_Toko === "Toko Saya")) { const r = await call("save_settings", {set: D.toko}); if (r.status === "success") CFG = {...CFG, ...r.config}; }
  await loadMenu(); drawTop(); drawBody(); toast(ok ? `✔ ${ok} menu diimpor` : "Tidak ada menu baru");
}
const blank = () => ({id: "", nama: "", harga: "", kat: "", desk: "", foto: [], opsi: [], aktif: true});
function menuNew() { mf = blank(); drawBody(); }
function menuEdit(id) { const m = MN.find(x => x.id === id); if (!m) return; mf = JSON.parse(JSON.stringify(m)); drawBody(); }
function menuCancel() { mf = null; drawBody(); }
async function menuToggle(id) { const m = MN.find(x => x.id === id); if (!m) return; const r = await call("save_menu", {menu: {...m, aktif: !m.aktif}}); toast(r.status === "success" ? "✔ Tersimpan" : r.message || "Gagal"); await loadMenu(); drawBody(); }
async function menuDel(id) {
  if (dc !== id) { dc = id; return drawBody(); }
  dc = ""; const r = await call("delete_menu", {id}); toast(r.status === "success" ? "Menu dihapus" : r.message || "Gagal"); await loadMenu(); drawBody();
}
async function menuMove(id, d) {
  const i = MN.findIndex(m => m.id === id), j = i + d; if (j < 0 || j >= MN.length) return;
  [MN[i], MN[j]] = [MN[j], MN[i]]; drawBody();
  for (let k = 0; k < MN.length; k++) if (MN[k].urut !== k + 1) { const r = await call("save_menu", {menu: {...MN[k], urut: k + 1}}); if (r.status === "success") MN[k].urut = k + 1; }
}
function formHtml() {
  const m = mf, kats = [...new Set(MN.map(x => x.kat).filter(Boolean))];
  return `<div class="glass p-4 mb-3"><b class="text-lg">${m.id ? "Edit menu" : "Tambah menu"}</b>
  <div class="lbl">Nama</div><input class="${IN}" value="${esc(m.nama)}" oninput="mf.nama=this.value">
  <div class="grid grid-cols-2 gap-2"><div><div class="lbl">Harga (Rp)</div><input type="number" inputmode="numeric" class="${IN}" value="${esc(m.harga)}" oninput="mf.harga=this.value"></div>
  <div><div class="lbl">Kategori</div><input list="kats" class="${IN}" value="${esc(m.kat)}" oninput="mf.kat=this.value"><datalist id="kats">${kats.map(k => `<option value="${esc(k)}">`).join("")}</datalist></div></div>
  <div class="lbl">Deskripsi</div><textarea class="inp w-full" rows="2" oninput="mf.desk=this.value">${esc(m.desk)}</textarea>
  <div class="lbl">Foto (bisa lebih dari 1, maks 8)</div>
  <div class="flex flex-wrap gap-2 mb-2">${m.foto.map((v, i) => `<div class="relative"><img class="thumb" src="${esc(fotoUrl(v, 200))}" alt=""><button class="absolute -top-1 -right-1 bg-rose-500 rounded-full w-5 h-5 text-xs" onclick="fotoDel(${i})">✕</button>${i ? `<button class="absolute bottom-0 left-0 bg-black/70 text-xs px-1 rounded" onclick="fotoMain(${i})">⭐</button>` : `<span class="absolute bottom-0 left-0 bg-black/70 text-xs px-1 rounded">utama</span>`}</div>`).join("") || `<div class="text-sm text-stone-500">Belum ada foto.</div>`}</div>
  <input type="file" accept="image/*" multiple class="${IN}" onchange="fotoAdd(this)"><div id="fs" class="text-sm text-stone-500"></div>
  <div class="lbl">Pilihan untuk pelanggan (opsional)</div>
  ${m.opsi.map((g, i) => `<div class="flex gap-2 mb-2 items-center"><input class="${IN} !mb-0" style="width:34%" placeholder="Nama, mis. Pedas" value="${esc(g.nama)}" oninput="mf.opsi[${i}].nama=this.value"><input class="${IN} !mb-0 flex-1" placeholder="Pilihan dipisah koma" value="${esc(g.pilihan.join(", "))}" oninput="mf.opsi[${i}].pilihan=this.value.split(',')"><button class="text-rose-400 font-bold" onclick="opsiDel(${i})">✕</button></div>`).join("")}
  <button class="ch" onclick="opsiAdd()">+ Tambah pilihan</button>
  <label class="flex items-center gap-2 mt-3"><input type="checkbox" ${m.aktif ? "checked" : ""} onchange="mf.aktif=this.checked"> Tersedia (bisa dipesan)</label>
  <div id="me" class="text-rose-400 text-sm mt-2"></div>
  <div class="flex gap-2 mt-3"><button class="${BTN} flex-1" id="msv" onclick="menuSave()">Simpan</button><button class="ch" onclick="menuCancel()">Batal</button></div></div>`;
}
function opsiAdd() { if (mf.opsi.length < 6) { mf.opsi.push({nama: "", pilihan: []}); drawBody(); } }
function opsiDel(i) { mf.opsi.splice(i, 1); drawBody(); }
function fotoDel(i) { mf.foto.splice(i, 1); drawBody(); }
function fotoMain(i) { mf.foto.unshift(mf.foto.splice(i, 1)[0]); drawBody(); }
async function fotoAdd(el) {
  const use = [...el.files].slice(0, 8 - mf.foto.length); if (!use.length) return toast("Maksimal 8 foto");
  let n = 0;
  for (const fl of use) {
    $("#fs").textContent = `Mengunggah ${++n}/${use.length}…`;
    try { const r = await call("upload_foto", {mime: "image/jpeg", image: await kecil(fl)}); if (r.status !== "success") throw new Error(r.message); mf.foto.push(r.id); }
    catch (e) { toast(e.message || "Gagal unggah foto"); }
  }
  drawBody();
}
async function menuSave() {
  const m = mf, er = t => { $("#me").textContent = t; };
  if (!m.nama.trim()) return er("Nama wajib diisi");
  if (m.harga === "" || !(+m.harga >= 0)) return er("Harga wajib diisi");
  const bt = $("#msv"); bt.disabled = true; bt.textContent = "Menyimpan…";
  const r = await call("save_menu", {menu: {...m, harga: +m.harga, opsi: m.opsi.map(g => ({nama: g.nama, pilihan: g.pilihan.map(x => x.trim()).filter(Boolean)}))}});
  if (r.status !== "success") { bt.disabled = false; bt.textContent = "Simpan"; return er(r.message || "Gagal menyimpan"); }
  mf = null; await loadMenu(); drawBody(); toast("✔ Menu tersimpan");
}

/* ---------- Pengaturan ---------- */
function setHtml() {
  const c = CFG, link = new URL("../", location.href).href;
  return `<div class="glass p-4 mb-3"><div class="lbl">Nama toko</div><input id="s1" class="${IN}" value="${esc(c.Nama_Toko)}">
  <div class="lbl">Tagline</div><input id="s2" class="${IN}" value="${esc(c.Tagline)}">
  <div class="lbl">Tanggal ambil (kosongkan = tanpa batas)</div><input id="s3" type="date" class="${IN}" value="${esc(c.Tanggal_Ambil)}">
  <div class="lbl">WhatsApp cash (08xxx)</div><input id="s4" type="tel" class="${IN}" value="${esc(c.Nomor_Cash ? "0" + c.Nomor_Cash.slice(2) : "")}">
  <div class="lbl">Nama admin (tampil di pesan WA)</div><input id="s6" class="${IN}" value="${esc(c.Nama_Admin)}">
  <div class="lbl">Nama merchant QRIS</div><input id="s5" class="${IN}" value="${esc(c.Nama_Qris)}">
  <div class="lbl">Gambar QRIS</div><div id="qp">${qrisId ? `<img class="rounded-xl bg-white p-2 mb-2" style="width:180px" alt="QRIS" src="${esc(fotoUrl(qrisId, 500))}">` : ""}</div>
  <input type="file" accept="image/*" class="${IN}" onchange="qrisUp(this)"><div id="se" class="text-sm text-stone-500 mb-2"></div>
  <button class="${BTN} w-full" onclick="setSave()">Simpan Pengaturan</button></div>
  <div class="glass p-4"><b>Link pelanggan</b><div class="text-xs text-stone-500 mb-2">Bagikan atau jadikan QR. Pelanggan bisa melacak pesanan dengan ID pesanan dari web mana pun.</div>
  <input class="${IN}" readonly value="${esc(link)}" onclick="this.select()"><div id="lq" class="flex justify-center"></div></div>`;
}
function linkQr() { const l = $("#lq"); if (l && typeof QRCode !== "undefined") new QRCode(l, {text: new URL("../", location.href).href, width: 160, height: 160}); }
async function qrisUp(el) {
  const fl = el.files[0]; if (!fl) return; $("#se").textContent = "Mengunggah…";
  try { const r = await call("upload_foto", {mime: "image/jpeg", image: await kecil(fl, 900, .85)}); if (r.status !== "success") throw new Error(r.message); qrisId = r.id; $("#qp").innerHTML = `<img class="rounded-xl bg-white p-2 mb-2" style="width:180px" alt="QRIS" src="${esc(fotoUrl(qrisId, 500))}">`; $("#se").textContent = "Terunggah. Tekan Simpan Pengaturan."; }
  catch (e) { $("#se").textContent = e.message || "Gagal unggah"; }
}
async function setSave() {
  const v = id => $(id).value.trim();
  const r = await call("save_settings", {set: {Nama_Toko: v("#s1"), Tagline: v("#s2"), Tanggal_Ambil: v("#s3"), Nomor_Cash: v("#s4"), Nama_Admin: v("#s6"), Nama_Qris: v("#s5"), Gambar_Qris: qrisId}});
  if (r.status === "success") { CFG = {...CFG, ...r.config}; drawTop(); toast("✔ Pengaturan tersimpan"); } else toast(r.message || "Gagal");
}
