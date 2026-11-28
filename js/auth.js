/* AtomKəşf — Supabase Auth (Google OAuth) & Realtime Database Sync Service */
window.AtomKesf = window.AtomKesf || {};

window.AtomKesf.Auth = (function () {
  const CONFIG_OVERRIDE_KEY = "atomkesf_supabase_override_v1";
  let client = null;
  let activeConfig = { url: "", publishableKey: "" };
  let authListenerBound = false;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeAvatarUrl(url) {
    if (typeof url !== "string") return "";
    const trimmed = url.trim();
    if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed)) {
      return trimmed;
    }
    return "";
  }

  function readRuntimeConfig() {
    const fileCfg = window.ATOMKESF_SUPABASE_CONFIG || {};
    const fileUrl = (fileCfg.url || "").trim().replace(/\/+$/, "");
    const fileKey = (fileCfg.publishableKey || "").trim();

    if (fileUrl && fileKey) {
      return { url: fileUrl, publishableKey: fileKey, source: "file" };
    }

    try {
      const raw = localStorage.getItem(CONFIG_OVERRIDE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const lsUrl = (parsed.url || "").trim().replace(/\/+$/, "");
        const lsKey = (parsed.publishableKey || "").trim();
        if (lsUrl && lsKey) {
          return { url: lsUrl, publishableKey: lsKey, source: "localStorage" };
        }
      }
    } catch (e) {
      // Ignore storage errors
    }

    return { url: "", publishableKey: "", source: "none" };
  }

  function saveRuntimeConfig(url, publishableKey) {
    const cleanUrl = (url || "").trim().replace(/\/+$/, "");
    const cleanKey = (publishableKey || "").trim();

    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cleanUrl) && !/^https?:\/\/.+/.test(cleanUrl)) {
      throw new Error("Düzgün Supabase Project URL daxil edin (məs: https://xxxx.supabase.co).");
    }
    if (!cleanKey || cleanKey.startsWith("sb_secret_")) {
      throw new Error("Düzgün Publishable Key (və ya anon public key) daxil edin. Gizli (secret) açar istifadə etməyin!");
    }

    try {
      localStorage.setItem(
        CONFIG_OVERRIDE_KEY,
        JSON.stringify({ url: cleanUrl, publishableKey: cleanKey })
      );
    } catch (e) {
      throw new Error("Brauzer yaddaşına yazmaq mümkün olmadı.");
    }

    client = null;
    authListenerBound = false;
    return initClient();
  }

  function clearRuntimeConfig() {
    try {
      localStorage.removeItem(CONFIG_OVERRIDE_KEY);
    } catch (e) {}
    client = null;
    authListenerBound = false;
  }

  function initClient() {
    activeConfig = readRuntimeConfig();
    if (!activeConfig.url || !activeConfig.publishableKey) {
      client = null;
      return null;
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      console.error("Supabase JS SDK yüklənmədi.");
      return null;
    }

    if (!client) {
      client = window.supabase.createClient(activeConfig.url, activeConfig.publishableKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true
        }
      });
    }
    return client;
  }

  function isConfigured() {
    const cfg = readRuntimeConfig();
    return Boolean(cfg.url && cfg.publishableKey);
  }

  function isFileProtocol() {
    return window.location.protocol === "file:";
  }

  function getClient() {
    return client || initClient();
  }

  function getConfigInfo() {
    return readRuntimeConfig();
  }

  function extractGoogleIdentity(user) {
    const meta = (user && user.user_metadata) || {};
    const email = (user && user.email) || "";
    const fullName =
      (meta.full_name || meta.name || (email ? email.split("@")[0] : "") || "Gənc Kimyaçı")
        .trim()
        .slice(0, 80);
    const avatarUrl = safeAvatarUrl(meta.avatar_url || meta.picture || "");
    return { id: user.id, email, fullName, avatarUrl };
  }

  async function signInWithGoogle() {
    if (isFileProtocol()) {
      throw new Error(
        "Google ilə giriş 'file://' üzərindən işləmir. Saytı lokal server (məs: http://localhost:5500) və ya Vercel (https://...) üzərindən açın."
      );
    }
    const sb = getClient();
    if (!sb) {
      throw new Error("Supabase URL və Publishable Key hələ konfiqurasiya edilməyib.");
    }

    const redirectTo = window.location.origin + window.location.pathname;
    const { data, error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo
      }
    });

    if (error) {
      throw error;
    }
    return data;
  }

  async function signOut() {
    const sb = getClient();
    if (!sb) return;
    const { error } = await sb.auth.signOut();
    if (error) throw error;
  }

  async function getSession() {
    const sb = getClient();
    if (!sb) return null;
    const { data, error } = await sb.auth.getSession();
    if (error) {
      console.error("Session xətası:", error);
      return null;
    }
    return data ? data.session : null;
  }

  function onAuthStateChange(callback) {
    const sb = getClient();
    if (!sb || authListenerBound) return null;
    authListenerBound = true;
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return data ? data.subscription : null;
  }

  async function loadOrCreateProfile(user) {
    const sb = getClient();
    if (!sb || !user) return null;

    const identity = extractGoogleIdentity(user);

    const { data, error } = await sb
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Profil oxunma xətası:", error);
      throw error;
    }

    if (data) {
      // Refresh Google avatar if missing in DB
      if (!data.avatar_url && identity.avatarUrl) {
        await sb
          .from("profiles")
          .update({ avatar_url: identity.avatarUrl })
          .eq("id", user.id);
        data.avatar_url = identity.avatarUrl;
      }
      return data;
    }

    // Create initial profile row if trigger hasn't created one yet
    const newRow = {
      id: user.id,
      full_name: identity.fullName,
      avatar_url: identity.avatarUrl || null,
      grade: "7B",
      school: "Bakı 132-134 nömrəli Təhsil Kompleksi",
      xp: 0,
      discoveries_count: 0,
      unlocked_ids: [],
      bonus_unlocked_ids: [],
      quiz_answers: {},
      latest_achievement: "Laboratoriyaya Qoşuldu"
    };

    const { data: inserted, error: insertError } = await sb
      .from("profiles")
      .upsert(newRow, { onConflict: "id" })
      .select("*")
      .single();

    if (insertError) {
      console.error("Profil yaratma xətası:", insertError);
      throw insertError;
    }

    return inserted;
  }

  async function syncProfile(userId, payload) {
    const sb = getClient();
    if (!sb || !userId) return null;

    const cleanPayload = {
      id: userId,
      full_name: String(payload.full_name || "Gənc Kimyaçı").trim().slice(0, 80) || "Gənc Kimyaçı",
      avatar_url: safeAvatarUrl(payload.avatar_url) || null,
      grade: ["7A", "7B", "8A", "8B", "Digər"].includes(payload.grade) ? payload.grade : "7B",
      school: String(payload.school || "Bakı 132-134 nömrəli Təhsil Kompleksi").trim().slice(0, 120) || "Bakı 132-134 nömrəli Təhsil Kompleksi",
      xp: Math.max(0, Math.floor(Number(payload.xp) || 0)),
      discoveries_count: Math.max(0, Math.floor(Number(payload.discoveries_count) || 0)),
      unlocked_ids: Array.isArray(payload.unlocked_ids) ? payload.unlocked_ids : [],
      bonus_unlocked_ids: Array.isArray(payload.bonus_unlocked_ids) ? payload.bonus_unlocked_ids : [],
      quiz_answers: payload.quiz_answers && typeof payload.quiz_answers === "object" ? payload.quiz_answers : {},
      latest_achievement: String(payload.latest_achievement || "Laboratoriyaya Qoşuldu").trim().slice(0, 140)
    };

    const { data, error } = await sb
      .from("profiles")
      .upsert(cleanPayload, { onConflict: "id" })
      .select("*")
      .single();

    if (error) {
      console.error("Profil sinxronizasiya xətası:", error);
      throw error;
    }

    return data;
  }

  async function fetchLeaderboard(limit = 100) {
    const sb = getClient();
    if (!sb) return [];

    const { data, error } = await sb
      .from("profiles")
      .select("id, full_name, avatar_url, grade, school, xp, discoveries_count, latest_achievement, updated_at")
      .order("xp", { ascending: false })
      .order("discoveries_count", { ascending: false })
      .order("updated_at", { ascending: true })
      .limit(limit);

    if (error) {
      console.error("Liderbord oxunma xətası:", error);
      throw error;
    }

    return (data || []).map((row) => ({
      id: row.id,
      userId: row.id,
      name: row.full_name || "Gənc Kimyaçı",
      avatarUrl: safeAvatarUrl(row.avatar_url || ""),
      grade: row.grade || "7B",
      school: row.school || "Bakı 132-134 nömrəli Təhsil Kompleksi",
      discoveries: Number(row.discoveries_count) || 0,
      xp: Number(row.xp) || 0,
      latestAchievement: row.latest_achievement || "",
      updatedAt: row.updated_at || null,
      isRealUser: true,
      scope: ["class", "school", "republic"]
    }));
  }

  async function fetchJournal(limit = 50) {
    const sb = getClient();
    if (!sb) return [];

    const { data, error } = await sb
      .from("lab_journal")
      .select("id, user_id, student_name, grade, compound, bond_type, xp, status, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Jurnal oxunma xətası:", error);
      return [];
    }

    return (data || []).map((row) => ({
      id: `sb-j-${row.id}`,
      userId: row.user_id,
      studentName: row.student_name,
      grade: row.grade,
      compound: row.compound,
      bondType: row.bond_type,
      xp: Number(row.xp) || 0,
      timestamp: formatTimestamp(row.created_at),
      status: row.status || "Təsdiqlənib ✅",
      isReal: true
    }));
  }

  async function insertJournalEntry(entry) {
    const sb = getClient();
    if (!sb || !entry || !entry.userId) return null;

    const { data, error } = await sb
      .from("lab_journal")
      .insert({
        user_id: entry.userId,
        student_name: String(entry.studentName || "Gənc Kimyaçı").slice(0, 80),
        grade: String(entry.grade || "7B"),
        compound: String(entry.compound || "").slice(0, 120),
        bond_type: String(entry.bondType || "").slice(0, 80),
        xp: Math.max(0, Math.floor(Number(entry.xp) || 0)),
        status: String(entry.status || "Təsdiqlənib ✅").slice(0, 60)
      })
      .select("*")
      .single();

    if (error) {
      console.error("Jurnal yazma xətası:", error);
      return null;
    }

    return data;
  }

  function formatTimestamp(isoString) {
    if (!isoString) return "İndi";
    try {
      const date = new Date(isoString);
      const now = new Date();
      const hh = String(date.getHours()).padStart(2, "0");
      const mm = String(date.getMinutes()).padStart(2, "0");
      const sameDay =
        date.getDate() === now.getDate() &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();
      if (sameDay) return `Bu gün, ${hh}:${mm}`;
      const dd = String(date.getDate()).padStart(2, "0");
      const mo = String(date.getMonth() + 1).padStart(2, "0");
      return `${dd}.${mo}.${date.getFullYear()} ${hh}:${mm}`;
    } catch (e) {
      return "İndi";
    }
  }

  return {
    escapeHtml,
    safeAvatarUrl,
    initClient,
    isConfigured,
    isFileProtocol,
    getClient,
    getConfigInfo,
    saveRuntimeConfig,
    clearRuntimeConfig,
    extractGoogleIdentity,
    signInWithGoogle,
    signOut,
    getSession,
    onAuthStateChange,
    loadOrCreateProfile,
    syncProfile,
    fetchLeaderboard,
    fetchJournal,
    insertJournalEntry
  };
})();
