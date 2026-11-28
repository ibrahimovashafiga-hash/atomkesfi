# AtomKəşf — İnteraktiv Kimyəvi Formula Konstruktoru

7–8-ci sinif şagirdləri və kimya müəllimləri üçün hazırlanmış futuristik, interaktiv kimya laboratoriyası veb-tətbiqi. Google hesabı ilə qeydiyyat/giriş və Supabase əsaslı canlı Liderlər Lövhəsi ilə təchiz olunub.

---

## Əsas Linklər (Növbəti Dəfə İşləmək Üçün)

| Xidmət | Link |
|---|---|
| **Canlı Sayt (Vercel Production)** | https://atomkesfi-beta.vercel.app |
| **GitHub Repozitoriyası** | https://github.com/ibrahimovashafiga-hash/atomkesfi |
| **Vercel Layihə Paneli** (`ibrahimova.shafiga@gmail.com`) | https://vercel.com/ibrahimovashafiga-4232/atomkesfi |
| **Supabase Layihə Paneli** (`atomkesf`, ref: `myqyuhqvidguacjmrfck`) | https://supabase.com/dashboard/project/myqyuhqvidguacjmrfck |
| **Supabase Cədvəllər (`profiles`, `lab_journal`)** | https://supabase.com/dashboard/project/myqyuhqvidguacjmrfck/editor |
| **Supabase SQL Editor** | https://supabase.com/dashboard/project/myqyuhqvidguacjmrfck/sql/new |
| **Supabase Google Auth Ayarları** | https://supabase.com/dashboard/project/myqyuhqvidguacjmrfck/auth/providers |
| **Supabase URL Configuration** | https://supabase.com/dashboard/project/myqyuhqvidguacjmrfck/auth/url-configuration |
| **Google Cloud Console (OAuth Credentials)** | https://console.cloud.google.com/apis/credentials |

> **Google OAuth Redirect URI (Google Cloud Console üçün):**  
> `https://myqyuhqvidguacjmrfck.supabase.co/auth/v1/callback`

---

## Xüsusiyyətlər
- **Google ilə Məcburi Giriş (Supabase Auth):** İstifadəçilər brauzerdə açıq olan Google hesabları ilə bir kliklə daxil olurlar; ad, avatar, sinif və məktəb məlumatları Supabase-də saxlanılır.
- **Canlı Liderlər Lövhəsi (Həm Ana Səhifə, Həm Ayrıca Bölmə):** Şəxsi reytinq paneli, ilk 3 yer üçün podium (`🥇🥈🥉`), `Sinif / Məktəb / Respublika` filtrləri, axtarış, real Google istifadəçiləri + demo şagirdlər.
- **Formula Konstruktoru:** 7 əsas element (`H, O, Na, Cl, Ca, C, S`) ilə 12 tədris birləşməsinin (`H₂O, NaCl, CO₂, CaO, CH₄, HCl, H₂S, Na₂O, CaCl₂, Na₂S, CaS, CS₂`) dinamik valentlik sintezi.
- **Dinamik SVG Rabitə Vizuallaşdırıcısı:** Tək kovalent, qoşa kovalent və ion rabitələrinin bucaq və elektron cütləri ilə animasiyalı göstərilməsi.
- **Elementlər Cədvəli:** K, L, M, N elektron təbəqələrinin animasiyalı Bohr modeli.
- **Maddələr Kolleksiyası:** Filtrli kataloq və elmi pasportlar.
- **Tapşırıqlar & Sınaq:** XP qazandıran interaktiv kimya testləri (Supabase ilə sinxron).
- **Müəllim Paneli:** Elektron laboratoriya jurnalı (`lab_journal`) və CSV hesabat ixracı.

---

## Layihə Strukturu

```text
atomkesf/
├── index.html               # Əsas HTML, Google giriş ekranı, profil modalı və SPA görünüşləri
├── vercel.json              # Vercel statik yerləşdirmə konfiqurasiyası
├── css/
│   └── styles.css           # Glassmorphism və neon animasiya stilləri
├── js/
│   ├── supabase-config.js   # Supabase Project URL və public Publishable Key
│   ├── auth.js              # Google OAuth, sessiya, profil, liderbord və jurnal sinxronizasiyası
│   ├── data.js              # Elementlər, birləşmələr, sınaq sualları və demo reytinq
│   ├── chemistry-engine.js  # Valentlik analizi və səviyyə/nişan hesablaması
│   ├── visualizer.js        # 2D SVG molekul və Bohr atom vizuallaşdırıcısı
│   ├── views.js             # Elementlər, Kolleksiya, Sınaq, Liderlər Lövhəsi və Müəllim Paneli
│   └── app.js               # Əsas tətbiq idarəetməsi və hadisələr
└── supabase/
    └── schema.sql           # profiles, lab_journal cədvəlləri, RLS siyasətləri, indekslər və trigger
```

---

## Necə Yeniləmək Olar?

1. **Kodda dəyişiklik etdikdə:** Dəyişiklikləri GitHub-da `ibrahimovashafiga-hash/atomkesfi` reposunun `main` branch-inə yükləyin (push/commit) — **Vercel avtomatik olaraq** https://atomkesfi-beta.vercel.app ünvanını yeniləyəcək.
2. **Lokalda test etmək üçün:** Google OAuth `file://` üzərindən işləmədiyi üçün qovluğu HTTP serverdə açın (məsələn `http://localhost:5500`).
3. **Bütün Gmail istifadəçilərinə icazə:** Google Cloud Console → **Google Auth Platform → Audience** bölməsində tətbiqi **Production** (`Publish App`) rejiminə keçirin ki, istənilən şagird öz Google hesabı ilə daxil ola bilsin.
