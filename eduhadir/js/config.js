// SUPABASE CLIENT INITIALIZATION (Pusat Kendali Portal Sekolah & EduMarket.id)
const DEFAULT_SUPABASE_URL = "https://dxajtfkjewarkcohnizt.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR4YWp0ZmtqZXdhcmtjb2huaXp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3MjM3MjYsImV4cCI6MjExMjI5OTcyNn0.2oRM49BZNiBCwbrdikXKusqzpr4grQOqR0RGB9B1uUM";

// Jika URL Supabase sebelumnya masih mengarah ke proyek lama, perbarui otomatis ke Portal Sekolah
const existingUrl = localStorage.getItem("SUPABASE_URL");
if (!existingUrl || existingUrl.includes("nbwpnhshhpfqtmbwewgk")) {
  localStorage.setItem("SUPABASE_URL", DEFAULT_SUPABASE_URL);
  localStorage.setItem("SUPABASE_ANON_KEY", DEFAULT_SUPABASE_ANON_KEY);
}
if (!localStorage.getItem("SUPABASE_ANON_KEY")) {
  localStorage.setItem("SUPABASE_ANON_KEY", DEFAULT_SUPABASE_ANON_KEY);
}

const SUPABASE_URL = localStorage.getItem("SUPABASE_URL") || DEFAULT_SUPABASE_URL;
const SUPABASE_ANON_KEY = localStorage.getItem("SUPABASE_ANON_KEY") || DEFAULT_SUPABASE_ANON_KEY;
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Resolusi & Penyimpanan Identitas Sekolah Aktif Berbasis NPSN (dan sekolah_id)
function resolveActiveSchoolContext() {
  const params = new URLSearchParams(window.location.search);
  const urlNpsn = (params.get("npsn") || "").trim();
  const urlSchoolId = (params.get("sekolah_id") || "").trim();
  const urlSchoolName = (params.get("nama_sekolah") || "").trim();

  if (urlNpsn) {
    localStorage.setItem("SCHOOL_NPSN", urlNpsn);
    localStorage.setItem("EDUMARKET_NPSN", urlNpsn);
  }
  if (urlSchoolId) {
    localStorage.setItem("SCHOOL_ID", urlSchoolId);
    localStorage.setItem("EDUMARKET_SCHOOL_ID", urlSchoolId);
  }
  if (urlSchoolName) {
    localStorage.setItem("SCHOOL_NAME", urlSchoolName);
    localStorage.setItem("EDUMARKET_SCHOOL_NAME", urlSchoolName);
  }

  const resolvedNpsn = (
    localStorage.getItem("SCHOOL_NPSN") ||
    localStorage.getItem("EDUMARKET_NPSN") ||
    ""
  ).trim();

  const resolvedSchoolId = (
    localStorage.getItem("SCHOOL_ID") ||
    localStorage.getItem("EDUMARKET_SCHOOL_ID") ||
    ""
  ).trim();

  const resolvedSchoolName = (
    localStorage.getItem("SCHOOL_NAME") ||
    localStorage.getItem("EDUMARKET_SCHOOL_NAME") ||
    ""
  ).trim();

  if (resolvedNpsn && !localStorage.getItem("SCHOOL_NPSN")) {
    localStorage.setItem("SCHOOL_NPSN", resolvedNpsn);
  }
  if (resolvedSchoolId && !localStorage.getItem("SCHOOL_ID")) {
    localStorage.setItem("SCHOOL_ID", resolvedSchoolId);
  }
  if (resolvedSchoolName && !localStorage.getItem("SCHOOL_NAME")) {
    localStorage.setItem("SCHOOL_NAME", resolvedSchoolName);
  }

  return {
    npsn: resolvedNpsn,
    sekolahId: resolvedSchoolId,
    schoolName: resolvedSchoolName
  };
}

const initialSchoolCtx = resolveActiveSchoolContext();
let ACTIVE_NPSN = initialSchoolCtx.npsn;
let ACTIVE_SCHOOL_ID = initialSchoolCtx.sekolahId;

// State Global Aplikasi
let html5QrCode = null, isCameraActive = false, db = null, cachedStudents = [];
let fetchedTodayAttendance = [], fetchedAttendanceHistory = [], fetchedTindakLanjutHistory = [], fetchedHariLiburList = [];
let parsedBatchStudents = [];
let currentScanSession = "PAGI", myPieChart = null, myBarChart = null;
let isManualTimeMode = false;
let customScanDateOverride = null;
let customScanTimeOverride = null;
let currentUserRole = localStorage.getItem("USER_ROLE") || "PETUGAS";
let isProcessingScan = false;
let currentTLTab = "pending";
let activeCameraFacingMode = "environment";

const DAYS_LIST = [
  { key: "sun", label: "Minggu (Ekstrakurikuler)" },
  { key: "mon", label: "Senin" },
  { key: "tue", label: "Selasa" },
  { key: "wed", label: "Rabu" },
  { key: "thu", label: "Kamis" },
  { key: "fri", label: "Jumat" },
  { key: "sat", label: "Sabtu" }
];

const DEFAULT_TIME_CONFIGS = {
  sun: { active: false, pStart: "06:00", pLimit: "07:25", sStart: "12:00", sLimit: "13:45" },
  mon: { active: true,  pStart: "06:00", pLimit: "07:25", sStart: "12:00", sLimit: "13:45" },
  tue: { active: true,  pStart: "06:00", pLimit: "07:25", sStart: "12:00", sLimit: "13:45" },
  wed: { active: true,  pStart: "06:00", pLimit: "07:25", sStart: "12:00", sLimit: "13:45" },
  thu: { active: true,  pStart: "06:00", pLimit: "07:25", sStart: "12:00", sLimit: "13:45" },
  fri: { active: true,  pStart: "06:00", pLimit: "07:25", sStart: "10:00", sLimit: "11:45" },
  sat: { active: true,  pStart: "06:00", pLimit: "07:25", sStart: "12:00", sLimit: "13:45" }
};
