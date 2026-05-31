import { useRef } from "react";

interface LandingPageProps {
  onFileSelected: (file: File) => void;
}

export function LandingPage({ onFileSelected }: LandingPageProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) onFileSelected(f);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFileSelected(f);
  };

  return (
    <div className="min-h-screen bg-white text-gray-900">

      {/* ── Nav ───────────────────────────────────────────────────────────────── */}
      <nav className="border-b border-gray-100 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold tracking-tight">Andmekvaliteedi Audiitor</span>
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">
              Avalik sektor
            </span>
          </div>
          <span className="text-xs text-gray-400">Kontot pole vaja · Andmed jäävad sinu arvutisse</span>
        </div>
      </nav>

      {/* ── Hero ──────────────────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-600 bg-blue-50 border border-blue-100 rounded-full px-4 py-1.5 mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          Loodud avaliku sektori analüütikutele
        </div>

        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-gray-900 leading-tight mb-6">
          Lõpeta tabelite kaos.<br />
          <span className="text-blue-600">Enne kui see jõuab Power&nbsp;BI-sse.</span>
        </h1>

        <p className="text-lg text-gray-500 max-w-2xl mx-auto mb-4 leading-relaxed">
          Iga analüütik teab seda tunnet: dashboard läheb punaseks ja kusagil jagatud Exceli faili
          sügavuses asendati valem käsitsi arvuga — kommentaarita, jäljetult, kuude eest.
        </p>
        <p className="text-lg text-gray-500 max-w-2xl mx-auto mb-12 leading-relaxed">
          <strong className="text-gray-700">Andmekvaliteedi Audiitor</strong> tabab need vaikivad vead
          enne, kui need levivad edasi. Pilve üleslaadimine puudub. Sisselogimist pole. Ootamist pole.
        </p>

        {/* Upload CTA */}
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileRef.current?.click()}
          className="group max-w-xl mx-auto flex flex-col items-center justify-center gap-4 border-2 border-dashed border-gray-200 rounded-2xl p-14 cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all duration-200"
        >
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleChange} />
          <div className="w-14 h-14 rounded-2xl bg-blue-50 group-hover:bg-blue-100 flex items-center justify-center text-2xl transition-colors">
            📊
          </div>
          <div className="text-center">
            <p className="text-base font-semibold text-gray-800">Laadi Excel fail auditi jaoks üles</p>
            <p className="text-sm text-gray-400 mt-1">.xlsx või .xls · Töödeldakse täielikult sinu brauseris</p>
          </div>
          <span className="text-xs px-4 py-2 rounded-xl bg-blue-600 text-white font-medium group-hover:bg-blue-700 transition-colors">
            Vali fail
          </span>
        </div>

        <p className="mt-5 text-xs text-gray-400">
          Lohista ja kukuta ka töötab — tulemused ilmuvad sekunditega.
        </p>
      </section>

      {/* ── Pain ──────────────────────────────────────────────────────────────── */}
      <section className="bg-gray-50 border-y border-gray-100 py-16">
        <div className="max-w-5xl mx-auto px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 text-center mb-10">
            Auditeerimata tabelite varjatud hind
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PAIN_POINTS.map((p) => (
              <div key={p.title} className="bg-white rounded-2xl border border-gray-200 p-6">
                <div className="text-2xl mb-4">{p.icon}</div>
                <h3 className="text-sm font-semibold text-gray-900 mb-2">{p.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ──────────────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Kõik, mida audiitor vajab. Midagi muud pole.</h2>
          <p className="text-base text-gray-500 max-w-xl mx-auto">
            Kolm fokuseeritud moodulit, mis toovad päevavalgele selle, mida tabelid tahtlikult varjavad.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {FEATURES.map((f) => (
            <div key={f.title} className="flex flex-col gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-xl">{f.icon}</div>
              <div>
                <h3 className="text-base font-semibold text-gray-900 mb-1">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.body}</p>
              </div>
              <ul className="space-y-1.5">
                {f.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-xs text-gray-500">
                    <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ── Trust ─────────────────────────────────────────────────────────────── */}
      <section className="bg-slate-900 text-white py-16">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <h2 className="text-2xl font-bold mb-3">Sinu andmed ei lahku kunagi sinu arvutist.</h2>
          <p className="text-slate-400 text-base max-w-2xl mx-auto mb-10 leading-relaxed">
            Avalikus sektoris ei ole andmete konfidentsiaalsus vabatahtlik — see on seaduslik kohustus.
            See tööriist projekteeriti sellest piirangust lähtudes esimesest päevast peale.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {TRUST_MARKERS.map((t) => (
              <div key={t.label} className="bg-slate-800 rounded-xl border border-slate-700 p-5 text-left">
                <div className="text-xl mb-3">{t.icon}</div>
                <p className="text-sm font-semibold text-white mb-1">{t.label}</p>
                <p className="text-xs text-slate-400 leading-relaxed">{t.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ──────────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Üleslaadimisest tulemusteni sekunditega</h2>
        </div>
        <div className="flex flex-col md:flex-row items-start gap-0">
          {HOW_IT_WORKS.map((step, i) => (
            <div key={step.title} className="flex-1 flex flex-col items-center text-center px-4">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold mb-4">
                {i + 1}
              </div>
              <h3 className="text-sm font-semibold text-gray-900 mb-2">{step.title}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Final CTA ─────────────────────────────────────────────────────────── */}
      <section className="bg-blue-600 py-16 text-center text-white">
        <div className="max-w-2xl mx-auto px-6">
          <h2 className="text-3xl font-bold mb-4">Valmis esimest faili auditeerima?</h2>
          <p className="text-blue-100 mb-8 leading-relaxed">
            Registreerumist pole. Paigaldamist pole. Võrgupäringuid pole. Kukuta fail sisse
            ja saad täieliku konsistentsusraporti sekunditega.
          </p>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white text-blue-700 font-semibold hover:bg-blue-50 transition-colors text-base"
          >
            <span>Laadi Excel fail auditi jaoks üles</span>
            <span>→</span>
          </button>
          <p className="text-blue-200 text-xs mt-4">Toetab .xlsx ja .xls · Kogu töötlus on lokaalne</p>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────────────── */}
      <footer className="border-t border-gray-100 py-8">
        <div className="max-w-5xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <span>Andmekvaliteedi Audiitor — avatud lähtekood</span>
          <span>GDPR-ühilduv disainiga · Teleeringimine puudub · Küpsiseid pole</span>
        </div>
      </footer>
    </div>
  );
}

// ── Static content ─────────────────────────────────────────────────────────────

const PAIN_POINTS = [
  {
    icon: "⚠️",
    title: "Vaikivad alistused, mida keegi ei märka",
    body: "Üks lahter muudeti valemist käsitsi arvuks — kolm kuud hiljem on eelarve aruanne vale ja keegi ei tea, miks.",
  },
  {
    icon: "🔀",
    title: "Ebajärjekindel valemiloogika",
    body: "Veergudel, mis peaksid kasutama sama arvutust, on kuus erinevat valemivarianti. Iga analüütik parandas oma read omamoodi.",
  },
  {
    icon: "📉",
    title: "Power BI pärib kõik vead",
    body: "Dashboardid on täpselt nii usaldusväärsed kui lähteandmed. Vigane tüüpimise ja segaformaadid lõhuvad mõõdikud enne, kui raport avataksegi.",
  },
];

const FEATURES = [
  {
    icon: "🔒",
    title: "Lokaalne töötlus",
    body: "Sinu tabel ei lahku kunagi brauseri kaardilt. Kogu parsimine, analüüs ja aruandlus toimub täielikult sinu masinas, kasutades natiivseid brauseri API-sid.",
    bullets: [
      "Serveripoolne üleslaadimine puudub täielikult",
      "Töötab täielikult võrguühenduseta pärast esimest laadimist",
      "Failisuurus ega metaandmed ei leki kuhugi",
    ],
  },
  {
    icon: "🧮",
    title: "Valemite audit",
    body: "Iga valem igas lahtris eraldatakse, normaliseeritakse ja grupeeritakse mustriteks. Kõrvalekalded veeru enamusest märgistatakse kohe.",
    bullets: [
      "Tuvastab käsitsi alistused (valem → väärtus)",
      "Grupeerib valemivariandid struktuuri järgi",
      "Märgistab veerud, millel on üle 2 erineva valemi, kõrge riskiga",
    ],
  },
  {
    icon: "📋",
    title: "Konsistentsuse raport",
    body: "Veerupõhine konsistentsuse skoor (0–100) tabab andmetüüpide triivi, segaformaate ja anomaalseid väärtusi, mis rikuksid Power BI mudelit.",
    bullets: [
      "Tüübitaseme anomaaliate tuvastus (arv tekstina jne)",
      "Lahtrispetsiifiline anomaaliate tabel reaadressidega",
      "Eksporditav XLSX auditiaruanne sidusrühmadele jagamiseks",
    ],
  },
];

const TRUST_MARKERS = [
  {
    icon: "🛡️",
    label: "Andmed jäävad sinu arvutisse",
    body: "Faili sisu laaditakse ainult brauseri mällu. Serverile ei saadeta mitte midagi, mitte kunagi.",
  },
  {
    icon: "🇪🇺",
    label: "GDPR-ühilduv disainiga",
    body: "Lokaalne töötlus tähendab, et puudub andmetöötleja, andmeedastus ja nõusolekukohustus.",
  },
  {
    icon: "📂",
    label: "Kontot pole, sisselogimist pole",
    body: "Puudub backend, mille vastu autentida. Ava rakendus, laadi fail üles, saad raporti.",
  },
  {
    icon: "🔓",
    label: "Täielikult avatud lähtekoodiga",
    body: "Iga rida auditi mootorist on avalikult kontrollitav. Varjatud loogikat ega musta kasti hindamist pole.",
  },
];

const HOW_IT_WORKS = [
  {
    title: "Laadi oma Excel fail üles",
    body: "Lohista ja kukuta või klõpsa valimiseks. Toetab .xlsx ja .xls formaate.",
  },
  {
    title: "SheetJS parsib valemid",
    body: "Iga valem, väärtus ja andmetüüp eraldatakse kliendipoolselt. Teisendust pole, kadusid pole.",
  },
  {
    title: "Auditi mootor töötab lokaalselt",
    body: "TypeScripti reeglid tuvastavad ebajärjekindlused, anomaaliad ja riskantsed mustrid veeru kaupa.",
  },
  {
    title: "Vaata üle ja ekspordi",
    body: "Uuri leide brauseris või ekspordi täielik XLSX auditiaruanne meeskonnaga jagamiseks.",
  },
];
