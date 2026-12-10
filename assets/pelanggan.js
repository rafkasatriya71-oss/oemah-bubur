/* ============ PELANGGAN (Makan di tempat / Ambil) ============ */
let MENU = [], KATS = ["Semua"], KAT = "Semua", cart = [], f = {}, co = {nama:"", hp:"", pay:"QRIS", tipe:(() => { try { return localStorage.getItem("tipe") || ""; } catch (e) { return ""; } })()}, lastBukti;
const menuOf = id => MENU.find(m => m.id === id);
const total = () => cart.reduce((a, c) => a + (menuOf(c.id) ? menuOf(c.id).harga * c.qty : 0), 0);
const hpCash = () => CFG.Nomor_Cash ? "0" + CFG.Nomor_Cash.slice(2) : "";
const tipeMakan = o => /makan/i.test(o.Tipe_Pesanan);
const tipeLbl = o => tipeMakan(o) ? "🍽️ Makan di tempat" : "🥡 Ambil";
const tipeOpt = (v, i, t, d) => `<button class="pay ${co.tipe === v ? "on" : ""}" onclick="setCo('tipe','${v}')"><span class="pi">${i}</span><span><b>${t}</b><br><small>${d}</small></span></button>`;
const payOpt = (v, i, t, d) => `<button class="pay ${co.pay === v ? "on" : ""}" onclick="setCo('pay','${v}')"><span class="pi">${i}</span><span><b>${t}</b><br><small>${d}</small></span></button>`;
const opsiTxt = i => Object.entries(i.opsi || {}).map(([k, v]) => esc(k) + ": " + esc(v)).join(" · ") + (i.cat ? (Object.keys(i.opsi || {}).length ? " · " : "") + "📝 " + esc(i.cat) : "");

// Foto: bisa lebih dari 1, digeser ke samping
const car = (m, big) => { const n = (m.foto || []).length; return `<div class="ph ${big ? "big" : ""} ${n ? "" : "nofoto"}" data-e="🍽️">${n ? `<div class="car" onscroll="cnt(this)">${m.foto.map(v => `<img src="${esc(fotoUrl(v, big ? 900 : 500))}" alt="" loading="lazy" onerror="imgErr(this)">`).join("")}</div>${n > 1 ? `<span class="cnt">1/${n}</span>` : ""}` : ""}</div>`; };
function cnt(el) { const s = el.parentNode.querySelector(".cnt"); if (s) s.textContent = (Math.round(el.scrollLeft / el.clientWidth) + 1) + "/" + el.children.length; }

const idOk = v => /^[A-Z0-9-]{4,40}$/.test(v);
function lacak() { const v = $("#lid").value.trim().toUpperCase(); if (!idOk(v)) { $("#lid").value = ""; return $("#lid").placeholder = "ID tidak valid, contoh: ORD-1202-AB3C"; } localStorage.setItem("oid", v); track(v); }
async function cust() {
  muat();
  const qid = (new URLSearchParams(location.search).get("id") || "").trim().toUpperCase(); // link ?id=ID-PESANAN langsung membuka status pesanan
  if (idOk(qid)) { localStorage.setItem("oid", qid); try { history.replaceState(null, "", location.pathname); } catch (e) {} }
  if (localStorage.getItem("oid")) return track(localStorage.getItem("oid"));
  await loadConfig();
  if (!GAS_WEBAPP_URL) return setupKode();
  cart = [];
  $("#app").innerHTML = `<div class="hero"><span class="pill">🍽️ Makan di tempat · 🥡 Ambil</span><h1>${esc(CFG.Nama_Toko || "Self Order")}</h1><p>${esc(CFG.Tagline || "")}</p></div>
    <div class="glass p-3 mb-3 flex gap-2 items-center"><input id="lid" class="${IN} !mb-0 flex-1" placeholder="Sudah pesan? Masukkan ID pesanan" autocapitalize="characters"><button class="${BTN}" onclick="lacak()">Lacak</button></div>
    <div id="mn" class="text-center text-stone-500">Memuat menu…</div><div id="bar"></div><div id="sheet"></div>`;
  try { MENU = (await get({action:"get_menu"})).menu || []; } catch (e) { return $("#mn").innerHTML = `Gagal memuat menu (server lambat atau tidak terjangkau).<br><button class="btn mt-3" onclick="cust()">Coba lagi</button>`; }
  drawMenu();
}
const prod = m => `<div class="prod">${car(m)}<div class="pb"><b class="menu-t">${esc(m.nama)}</b><div class="text-sm text-stone-500">${rp(m.harga)}</div>${m.desk ? `<div class="dsc text-xs text-stone-500 mt-1">${esc(m.desk)}</div>` : ""}
  <button class="${BTN} w-full mt-2" ${m.aktif ? "" : "disabled"} onclick="openSheet('${sid(m.id)}')">${m.aktif ? "+ Pesan" : "Habis"}</button></div></div>`;
function setKat(i) { KAT = KATS[i]; drawMenu(); }
function drawMenu() {
  KATS = ["Semua", ...new Set(MENU.map(m => m.kat).filter(Boolean))];
  const list = MENU.filter(m => KAT === "Semua" || m.kat === KAT);
  $("#mn").className = "";
  $("#mn").innerHTML = (KATS.length > 2 ? `<div class="chips mb-3">${KATS.map((k, i) => `<button class="ch ${k === KAT ? "on" : ""}" onclick="setKat(${i})">${esc(k)}</button>`).join("")}</div>` : "") +
    `<div class="grid">${list.map(prod).join("") || `<div class="text-stone-500 text-center" style="grid-column:1/-1">Menu belum tersedia.</div>`}</div>`;
}
function drawBar() {
  const t = total();
  $("#bar").innerHTML = t ? `<div class="bar"><div><div class="text-xs text-stone-500">Total</div><b class="text-xl">${rp(t)}</b></div><button class="${BTN}" onclick="drawCo()">Checkout →</button></div>` : "";
}
function openSheet(id) {
  const m = menuOf(id); if (!m) return;
  f = {id, q:1, cat:"", opsi:Object.fromEntries(m.opsi.map(g => [g.nama, g.pilihan[0]]))};
  $("#sheet").innerHTML = `<div class="ov" onclick="closeSheet()"></div><div class="sh"><div class="grab"></div>${car(m, true)}
    <h2 class="menu-t text-xl">${esc(m.nama)}</h2><div class="text-sm text-stone-500">${rp(m.harga)}</div>${m.desk ? `<p class="text-sm mt-2" style="white-space:pre-line">${esc(m.desk)}</p>` : ""}
    <div class="lbl">Jumlah</div><div class="step"><button onclick="stp(-1)">−</button><b id="sq">1</b><button onclick="stp(1)">+</button></div>
    ${m.opsi.map((g, gi) => `<div class="lbl">${esc(g.nama)}</div><div class="chips" id="og${gi}">${optHtml(m, gi)}</div>`).join("")}
    <input class="${IN} mt-3" placeholder="Catatan (opsional)" oninput="f.cat=this.value">
    <button class="${BTN} w-full" id="sb" onclick="saveItem()">Tambah • ${rp(m.harga)}</button></div>`;
}
const optHtml = (m, gi) => m.opsi[gi].pilihan.map((p, pi) => `<button class="ch ${f.opsi[m.opsi[gi].nama] === p ? "on" : ""}" onclick="setOp(${gi},${pi})">${esc(p)}</button>`).join("");
function setOp(gi, pi) { const m = menuOf(f.id); f.opsi[m.opsi[gi].nama] = m.opsi[gi].pilihan[pi]; $("#og" + gi).innerHTML = optHtml(m, gi); }
function stp(d) { f.q = Math.max(1, Math.min(99, f.q + d)); $("#sq").textContent = f.q; $("#sb").textContent = "Tambah • " + rp(menuOf(f.id).harga * f.q); }
function saveItem() {
  const same = cart.find(c => c.id === f.id && c.cat === f.cat && JSON.stringify(c.opsi) === JSON.stringify(f.opsi));
  if (same) same.qty += f.q; else cart.push({id:f.id, qty:f.q, opsi:{...f.opsi}, cat:f.cat});
  closeSheet(); drawBar();
}
function closeSheet() { $("#sheet").innerHTML = ""; }
function setCo(k, v) { co[k] = v; drawCo(); }
function rmItem(i) { cart.splice(i, 1); drawBar(); cart.length ? drawCo() : closeSheet(); }
function drawCo() {
  $("#sheet").innerHTML = `<div class="ov" onclick="closeSheet()"></div><div class="sh"><div class="grab"></div><h2 class="menu-t text-xl">Keranjang</h2>
    ${cart.map((c, i) => { const m = menuOf(c.id); return `<div class="row"><div>${c.qty}× ${esc(m.nama)}<div class="text-xs text-stone-500">${opsiTxt(c)}</div></div><button onclick="rmItem(${i})">✕</button></div>`; }).join("")}
    <div class="lbl">Makan di tempat atau ambil?</div>
    ${tipeOpt("MAKAN", "🍽️", "Makan di tempat", "Dinikmati di sini")}
    ${tipeOpt("AMBIL", "🥡", "Ambil", "Dibawa pulang / dibungkus")}
    <input class="${IN} mt-2" placeholder="Nama pemesan" value="${esc(co.nama)}" oninput="co.nama=this.value">
    <input type="tel" class="${IN}" placeholder="No. WhatsApp (08xxx)" value="${esc(co.hp)}" oninput="co.hp=this.value">
    <div class="lbl">Cara pembayaran</div>
    ${payOpt("QRIS", "📱", "QRIS (transfer)", "Scan QRIS, transfer, lalu kirim bukti dan nama pengirim. Dikonfirmasi manual oleh admin.")}
    ${payOpt("OFFLINE", "💵", "Bayar Cash", hpCash() ? "Bayar tunai ke nomor " + hpCash() + " (WhatsApp). Pesanan diproses setelah pembayaran dikonfirmasi." : "Bayar tunai ke admin. Pesanan diproses setelah pembayaran dikonfirmasi.")}
    <div id="ce" class="text-red-600 text-sm mt-2"></div>
    <button class="${BTN} w-full mt-2" onclick="submitOrder()">${co.pay === "QRIS" ? "Lanjut Bayar QRIS" : "Pesan & Bayar Cash"} • ${rp(total())}</button></div>`;
}
async function submitOrder() {
  if (!co.nama.trim() || !co.hp.trim()) return $("#ce").textContent = "Nama dan No. WhatsApp wajib diisi";
  if (!co.tipe) return $("#ce").textContent = "Pilih makan di tempat atau ambil";
  const r = await api({action:"create_order", nama:co.nama.trim(), hp:co.hp.trim(), metode:co.pay, tipe:co.tipe, items:cart.map(c => ({id:c.id, qty:c.qty, opsi:c.opsi, cat:c.cat}))});
  if (r.status !== "success") return $("#ce").textContent = r.message || "Gagal";
  localStorage.setItem("oid", r.id); try { localStorage.setItem("tipe", co.tipe); } catch (e) {}
  track(r.id);
}

const LBL = {MENUNGGU_BAYAR:"Menunggu Bayar 💳", ANTRI:"Antri 🕒", DIMASAK:"Sedang Dibuat ⏳", SIAP_DIAMBIL:"Siap ✅", SELESAI:"Selesai ✅", BATAL:"Dibatalkan ⛔"};
const CLS = {DIMASAK:"c-DIMASAK", SIAP_DIAMBIL:"c-SELESAI", SELESAI:"c-SELESAI"};
const itemsOf = o => { try { return JSON.parse(o.Detail_Item) || []; } catch (e) { return []; } };
async function track(id) {
  muat();
  await loadConfig();
  if (!GAS_WEBAPP_URL) return setupKode();
  $("#app").innerHTML = `<div id="t"></div>`;
  let built = false, alerted = false; lastBukti = undefined;
  const tick = async () => {
    let r; try { r = await get({action:"get_order_by_id", id}); } catch (e) { return; }
    const o = r.order;
    if (!o) return $("#t").innerHTML = `<div class="${CARD}">Pesanan tidak ditemukan.</div><button class="${BTN}" onclick="newOrder()">Pesan baru</button>`;
    const batal = o.Status_Pesanan === "BATAL", lunas = o.Status_Pembayaran === "LUNAS";
    if (!built) {
      built = true;
      $("#t").innerHTML = `<div class="${CARD}"><div class="text-sm">ID Pesanan</div><div class="text-xl font-bold">${esc(o.ID_Pesanan)}</div><div class="text-xs text-stone-500">Simpan ID ini: dengan ID ini kamu bisa cek status pesanan kapan saja, dari alamat web mana pun. <button class="underline" onclick="navigator.clipboard&&navigator.clipboard.writeText('${sid(o.ID_Pesanan)}');this.textContent='Tersalin ✓'">Salin ID</button></div>
        <div>${esc(o.Nama_Pemesan)} · ${rp(o.Total_Harga)}</div><span class="chip mt-1">${tipeLbl(o)}</span> <span class="chip mt-1">${o.Metode_Pembayaran === "QRIS" ? "📱 QRIS" : "💵 Bayar Cash"}</span>
        <div class="mt-2">${itemsOf(o).map(i => `<div class="text-sm">${i.qty}× ${esc(i.nama)}<span class="text-stone-500"> ${opsiTxt(i)}</span></div>`).join("")}</div></div>
        <div id="pay" class="${CARD} flex flex-col items-center"></div><div id="st"></div><button class="${BTN} mt-3" onclick="newOrder()">Pesan baru</button>`;
      const box = $("#pay");
      if (lunas || batal) box.remove();
      else if (o.Metode_Pembayaran === "QRIS") box.innerHTML = qrisBox(o);
      else {
        box.innerHTML = `<div class="mb-1 font-bold">Bayar Cash</div><div class="text-sm text-stone-500 mb-2 text-center">${hpCash() ? `Hubungi ${hpCash()} lewat WhatsApp, sebutkan ID pesanan, lalu bayar cash.` : "Tunjukkan QR ini ke admin lalu bayar cash."} Pesanan diproses setelah pembayaran dikonfirmasi.</div><div id="qr"></div>
          ${CFG.Nomor_Cash ? `<a class="${BTN} mt-3" target="_blank" href="https://wa.me/${CFG.Nomor_Cash}?text=${encodeURIComponent("Halo, saya mau bayar cash untuk pesanan " + o.ID_Pesanan)}">💬 Chat WhatsApp ${hpCash()}</a>` : ""}<div class="text-xs text-stone-500 mt-2 text-center">Atau tunjukkan QR di atas ke admin saat membayar.</div>`;
        if (typeof QRCode !== "undefined") new QRCode($("#qr"), {text:o.ID_Pesanan, width:200, height:200}); else $("#qr").textContent = o.ID_Pesanan;
      }
    }
    if (!lunas && !batal && o.Metode_Pembayaran === "QRIS") drawBukti(o);
    if ((lunas || batal) && $("#pay")) $("#pay").remove();
    const siap = o.Status_Pesanan === "SIAP_DIAMBIL";
    $("#st").innerHTML = (o.Status_Pesanan === "ANTRI" ? `<div class="${CARD} text-center">🕒 Pesananmu sudah masuk antrian.</div>` : "") + (siap ? `<div class="ready">${tipeMakan(o) ? "✅ PESANAN SIAP! Silakan ambil di kasir." : "✅ PESANAN SIAP DIAMBIL!"}</div>` : "") +
      `<div class="${CARD}"><div class="row">Status<span class="chip ${CLS[o.Status_Pesanan] || "c-MENUNGGU"}">${LBL[o.Status_Pesanan] || esc(o.Status_Pesanan)}</span></div></div>`;
    if (siap && !alerted) { alerted = true; beep(); }
  };
  await tick();
  tm = setInterval(tick, 4000);
}

// ---- QRIS manual: scan, transfer, kirim bukti + nama pengirim ----
const qrisBox = o => `<div class="mb-1 font-bold">Bayar via QRIS</div>
  <div class="text-sm text-stone-500 mb-2 text-center">Scan QRIS di bawah, transfer <b>tepat ${rp(o.Total_Harga)}</b>, lalu kirim bukti transfer dan nama pengirim. Admin akan memeriksa dan mengonfirmasi.</div>
  ${CFG.Gambar_Qris ? `<img src="${esc(fotoUrl(CFG.Gambar_Qris, 700))}" alt="QRIS" class="rounded-xl bg-white p-2" style="width:260px;max-width:100%">` : `<div class="text-red-600 text-sm">QRIS belum diatur admin. Pilih bayar cash.</div>`}
  ${CFG.Nama_Qris ? `<div class="text-sm mt-1">Atas nama: <b>${esc(CFG.Nama_Qris)}</b></div>` : ""}<div id="bk" class="w-full mt-3"></div>`;
function drawBukti(o) {
  const b = $("#bk"); if (!b || lastBukti === o.Bukti_URL) return; lastBukti = o.Bukti_URL;
  b.innerHTML = (o.Bukti_URL ? `<div class="ready" style="font-size:14px">✅ Bukti terkirim${o.Nama_Pengirim ? " (a.n. " + esc(o.Nama_Pengirim) + ")" : ""}. Menunggu dicek admin. Halaman ini otomatis berubah setelah lunas.</div><div class="text-xs text-stone-500 my-2">Salah kirim? Kirim ulang di bawah.</div>` : "") +
    `<input id="nk" class="${IN}" placeholder="Nama pengirim (sesuai m-banking / e-wallet)" maxlength="60" value="${esc(o.Nama_Pengirim || "")}">
    <input id="fk" type="file" accept="image/*" class="${IN}"><div id="be" class="text-red-600 text-sm mb-1"></div>
    <button class="${BTN} w-full" id="kb3" onclick="kirimBukti('${sid(o.ID_Pesanan)}')">Kirim Bukti Transfer</button>
    ${CFG.Nomor_Cash ? `<a class="underline text-sm block text-center mt-2" target="_blank" href="https://wa.me/${CFG.Nomor_Cash}?text=${encodeURIComponent("Halo, bukti transfer QRIS pesanan " + o.ID_Pesanan)}">Gagal upload? Kirim lewat WhatsApp</a>` : ""}`;
}
async function kirimBukti(id) {
  const nama = $("#nk").value.trim(), fl = $("#fk").files[0], er = $("#be"), bt = $("#kb3");
  if (!nama) return er.textContent = "Isi nama pengirim";
  if (!fl) return er.textContent = "Pilih foto bukti transfer";
  er.textContent = ""; bt.disabled = true; bt.textContent = "Mengirim...";
  try { const r = await api({action:"upload_bukti", id, nama, mime:"image/jpeg", image: await kecil(fl)}); if (r.status !== "success") throw new Error(r.message || "Gagal"); }
  catch (x) { er.textContent = x.message || "Gagal mengirim, coba lagi"; bt.disabled = false; bt.textContent = "Kirim Bukti Transfer"; }
}
function newOrder() { localStorage.removeItem("oid"); clearInterval(tm); try { history.replaceState(null, "", location.pathname); } catch (e) {} cust(); }
