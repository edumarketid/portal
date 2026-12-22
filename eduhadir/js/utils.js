function playBeepSound() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch (e) {}
}

function padZeroTime(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return "00:00";
  const clean = timeStr.trim();
  if (!clean || clean === "undefined" || clean === "null") return "00:00";
  const match = clean.match(/\d{1,2}:\d{2}/);
  if (match) {
    const parts = match[0].split(":");
    let h = parseInt(parts[0], 10);
    let m = parseInt(parts[1], 10);
    if (isNaN(h) || h > 23 || h < 0) h = 0;
    if (isNaN(m) || m > 59 || m < 0) m = 0;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  return "00:00";
}

function parseBool(val, defaultVal = false) {
  if (val === null || val === undefined || val === "") return defaultVal;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  const str = String(val).trim().toLowerCase();
  if (["true", "1", "yes", "ya", "y", "aktif", "active"].includes(str)) return true;
  if (["false", "0", "no", "tidak", "nonaktif", "non-aktif", "inactive"].includes(str)) return false;
  return defaultVal;
}

function formatCleanDateLocal(val) {
  if (!val) return "";
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];

  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const d = String(dmyMatch[1]).padStart(2, "0");
    const m = String(dmyMatch[2]).padStart(2, "0");
    const y = dmyMatch[3];
    return `${y}-${m}-${d}`;
  }

  return str;
}

function downloadCSVTemplate() {
  const csvHeader =
    "ID_SISWA,NISN,NAMA_SISWA,KELAS,TTL\n" +
    'S101,0081234567,Ahmad Fauzi,X TKR 1,"Jakarta, 12 Desember 2012"\n' +
    'S102,0087654321,Siti Rahma,X TKR 1,"Makassar, 15 Februari 2012"\n' +
    'S103,0089988776,Budi Santoso,X TKR 2,"Wakatobi, 20 Maret 2012"';
  const blob = new Blob([csvHeader], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", "Template_Data_Siswa.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseCSVLine(line) {
  const pattern = new RegExp(
    '\\s*("([^"]*(?:""[^"]*)*)"|([^,;]+)|)\\s*(?:[,;]|$)',
    "g"
  );
  const values = [];
  let match;
  while ((match = pattern.exec(line)) !== null) {
    if (match.index === pattern.lastIndex) {
      pattern.lastIndex++;
    }
    const value = match[2] !== undefined ? match[2].replace(/""/g, '"') : match[3];
    if (value !== undefined) {
      values.push(value.trim());
    }
  }
  return values;
}
