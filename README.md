# Andmekvaliteedi Audiitor

> **Lõpeta tabelite kaos avalikus sektoris — enne kui see jõuab Power BI-sse.**

Brauseripõhine auditeerimistööriist, mis tuvastab Exceli failides ebajärjekindlad valemid, andmetüüpide anomaaliad ja varjatud käsitsi muudatused. Kogu töötlus toimub lokaalselt sinu brauseris. Andmeid ei saadeta kunagi serverile.

---

## Sisukord

- [Projekti ülevaade](#projekti-ülevaade)
- [Privaatsusgarantii](#privaatsusgarantii)
- [Funktsionaalsus](#funktsionaalsus)
- [Alustamine](#alustamine)
- [Tehniline virn](#tehniline-virn)
- [Arhitektuur](#arhitektuur)
- [Panustamine](#panustamine)
- [Litsents](#litsents)

---

## Projekti ülevaade

Avaliku sektori analüütikud töötavad Exceli tabelitega, mis on kogunud kuude või aastate jooksul muudatusi mitmelt erinevalt kasutajalt. Tulemuseks on fail, kus veeru D valemil on kuus erinevat varianti, rea 47 lahter asendati käsitsi kõvakodeeritud arvuga ning kuupäevaveeru lahtritest 12% on salvestatud tekstina.

Mitte keegi ei märka seda — kuni Power BI dashboard läheb katki.

**Andmekvaliteedi Audiitor** loodi selleks, et need probleemid leida enne, kui andmed jõuavad mõnda järgmisesse süsteemi. See vastab kahele küsimusele, millele Excel ise vastata ei suuda:

1. **Kas selle veeru loogika on järjekindel?** Kas iga valem järgib sama struktuurset mustrit, või on keegi sisestanud vaikiva kõrvalekalde?
2. **Kas selle veeru andmed on see, mis nad väidavad end olevat?** Kas esineb tüübikonflikte, tühje-aga-mitte-tühje lahtreid või anomaalseid väärtusi, mis põhjustavad mõõdiku vaikiva ebaõnnestumise?

Väljundiks on veerupõhine auditiaruanne koos konsistentsuse skooriga (0–100), valemimustrite jaotuse ja lahtrispetsiifilise anomaaliate tabeliga — kõik eksporditavad struktureeritud XLSX failina sidusrühmadele jagamiseks.

---

## Privaatsusgarantii

**Andmed ei lahku sinu arvutist.** See ei ole poliitikadeklaratsioon — see on arhitektuuriline fakt.

Rakendus töötab täielikult sinu brauseri kaardil, kasutades kliendipoolset JavaScripti. Kui avad Exceli faili:

1. Brauser loeb faili mällu, kasutades [File API-t](https://developer.mozilla.org/en-US/docs/Web/API/File_API).
2. [SheetJS (xlsx)](https://sheetjs.com/) parsib binaarset Exceli formaati protsessisiseselt.
3. Auditi mootor (TypeScript, kompileeritud JavaScriptiks) käivitab kogu analüüsi mälus oleva andmestruktuuri vastu.
4. React kuvab tulemused otse sellest mälus olevast olekust.

Puudub backend API, WebSocket, analüütikaotspunkt ja teleeringimine. Rakendust saab kasutada täielikult võrguühenduseta pärast esialgset lehe laadimist.

### GDPR-ühilduvus

Kuna isikuandmeid ei edastata ühelegi serverile, puudub rakendusel andmetöötleja, volitatud töötleja ja andmeedastus GDPR artikli 4 tähenduses. Millekski nõusoleku andmiseks pole alust ning vastavuse auditeerimiseks pole vaja muud kui kinnitada, et lähtekood ei sisalda võrgukutseid välistele teenustele — mida võid repositooriumit kontrollides ise veenduda.

---

## Funktsionaalsus

| Funktsionaalsus | Kirjeldus |
|---|---|
| **Valemite audit** | Eraldab ja normaliseerib iga valemi. Grupeerib struktuuri järgi. Märgistab veerud, millel on üle 2 erineva mustri, kõrge riskiga. |
| **Käsitsi alistuste tuvastamine** | Tuvastab lahtrid, kus valem asendati kõvakodeeritud väärtusega — kõige levinum vaikivate vigade allikas. |
| **Andmetüübi järjekindlus** | Tuvastab tüübitaseme anomaaliad: arvud tekstina, kuupäevad segaformaatides, ootamatud tühjad lahtrid. |
| **Konsistentsuse skoor** | 0–100 skoor veeru kohta. Alla 70 märgistatakse keskmise riskiga; mustrite rikkumistega veerud märgistatakse kõrge riskiga. |
| **Power BI hoiatused** | Veeru taseme hoiatused konkreetselt probleemide kohta, mis lõhuksid Power BI mõõdikuid või seoseid. |
| **XLSX eksport** | Ekspordi täielik auditiaruanne struktureeritud Exceli failina andmeomanike või haldusmeeskondadega jagamiseks. |
| **Ainult lokaalne töötlus** | Võrgupäringuid pole. Töötab võrguühenduseta. Kontot pole vaja. |

---

## Alustamine

### Nõuded

- **Node.js** 18 või uuem (lokaalseks arenduseks)
- **Kaasaegne Chromium-brauser** — Chrome 113+, Edge 113+ või samaväärne
  - Chrome 113 on minimaalne versioon, kuna tööriist tugineb kaasaegsetele ES2023 JavaScripti funktsioonidele ja File System Access API-le lohistamise käsitlemiseks.
  - Firefox ja Safari on funktsionaalselt toetatud põhilise auditeerimise voo jaoks.

### Käivitamine lokaalselt

```bash
# Klooni repositoorium
git clone https://github.com/your-org/excel-data-integrity-auditor.git
cd excel-data-integrity-auditor

# Paigalda sõltuvused
npm install

# Käivita arendusserver
npm run dev
```

Ava brauser aadressil `http://localhost:5173`.

### Tootmiseks ehitamine

```bash
npm run build
```

Väljund kaustas `dist/` on täielikult staatiline sait — serverit pole vaja. Majuta suvalises staatilises hostis (GitHub Pages, Netlify, siseserver) või ava `dist/index.html` otse brauseris.

---

## Tehniline virn

| Kiht | Tehnoloogia | Eesmärk |
|---|---|---|
| UI raamistik | **React 19** | Komponentide renderdamine ja olekuhaldus |
| Keel | **TypeScript 5** | Tüübiturvaline auditi loogika ja andmemudelid |
| Ehitusvahend | **Vite** | Kiire arendusserver ja tootmisjärgne pakkimine |
| Exceli parsimine | **SheetJS (xlsx)** | Kliendipoolne binaarformaat koos täieliku valemite eraldamisega |
| AI metaandmete kiht | **WebLLM** | Brauserisisene LLM-järeldus semantiliseks veeru analüüsiks (põhiaudit ei vaja GPU-d) |
| Stiilid | **Tailwind CSS** | Utiliidipõhine stiilimine ilma väliste CSS-sõltuvusteta |
| Eksport | **SheetJS write API** | Struktureeritud XLSX auditiaruande genereerimine |

### Miks WebLLM ja mitte API?

Enamik AI-toega tööriistu saadab sinu andmed pilve API-le (OpenAI, Anthropic jne). WebLLM käivitab kvantiseeritud keelemudelit otse brauseris, kasutades WebGPU-d. See tähendab, et semantiline analüüs — mõistmine, mida veerg *tähendab* väljaspool oma andmetüüpi — on võimalik ilma ühtegi lahtri väärtust masinast välja saatmata.

WebLLM-põhised funktsioonid on täiendavad: põhiaudit (valemite järjekindlus, tüübianomaaliad, riskiskoor) töötab nullist ML-sõltuvusteta ja annab tulemusi koheselt. LLM-i abiga funktsioonid aktiveeruvad, kui mudel on laaditud.

---

## Arhitektuur

Auditi konveier on **hübriidmootor**, mis koosneb kahest sõltumatust kihist, mis toodavad ühe ühtse raporti.

```
Exceli fail (.xlsx / .xls)
        │
        ▼
┌───────────────────────┐
│   SheetJS parsija     │  Eraldab: lahtreid väärtused, valemistringid,
│   (excelParser.ts)    │  andmetüübid, lehe struktuur
└──────────┬────────────┘
           │
     ┌─────┴──────┐
     │            │
     ▼            ▼
┌─────────────┐  ┌──────────────────────────┐
│  Natiivne   │  │  WebLLM metaandmete kiht │
│  TS auditi  │  │  (WebLLMClient.ts)       │
│  mootor     │  │                          │
│  (audit     │  │  Semantiline veeru mõte  │
│  Service)   │  │  Veeru nime järeldamine  │
│             │  │  Kontekstuaalsed         │
│             │  │  riskinoted              │
└──────┬──────┘  └────────────┬─────────────┘
       │                      │
       └──────────┬───────────┘
                  ▼
        ┌──────────────────┐
        │   AuditReport    │  Veeru kohta: riskitase, konsistentsuse
        │   (audit.ts)     │  skoor, valemimustrid, anomaaliad,
        └──────────────────┘  Power BI hoiatused
```

### 1. kiht — natiivne TypeScripti auditi mootor

**Fail:** `src/services/audit/excelAuditService.ts`

See kiht teostab deterministlikku, reeglipõhist analüüsi parsitud lahtriandmete põhjal. Töötab sünkroonselt ja annab tulemused iga faili kohta, olenemata sellest, kas LLM-kiht on aktiivne.

Vastutusala:
- **Valemite eraldamine** — loeb toorvalelistringid SheetJS-i lahtri metaandmetest (`c.f`)
- **Mustrite normaliseerimine** — eemaldab reamspetsiifilised viited struktuursete mustrite saamiseks (nt `SUM(B{r}:C{r})`) ja grupeerib lahtrid mustri järgi
- **Alistuste tuvastamine** — võrdleb valemidomineerivate veergude lahtreid väärtusepõhiste lahtrite leidmiseks
- **Tüübi klassifitseerimine** — järeldab iga veeru domineeriva andmetüübi ja märgistab kõrvalekalded
- **Riskiskoreerimine** — rakendab kaalutud reegleid 0–100 konsistentsuse skoori ja Kõrge/Keskmine/Madal riskitaseme saamiseks

### 2. kiht — WebLLM metaandmete kiht

**Fail:** `src/services/llm/WebLLMClient.ts`

See kiht kasutab brauserisisest keelemudelit, et arutleda veergude *semantilise mõtte* üle — teave, mida ainuüksi väärtustest ja valemitest tuletada ei saa.

Vastutusala:
- Järeldab, milleks veerg on *mõeldud* (nt "see näib olevat eelarve eraldise veerg") päiste ja väärtuste näidiste põhjal
- Genereerib inimloetavaid kirjeldusi tuvastatud anomaaliate kohta
- Toodab kontekstuaalseid Power BI riskinoteid, mis selgitavad, *miks* konkreetne ebajärjekindlus põhjustab mõõdiku ebaõnnestumise

LLM saab ainult veeru päised, järeldatud tüübid ja väikese anonüümitud väärtuste näidise (mitte täielikku andmekogumit). See toodab struktureeritud JSON-i, mis ühendatakse `ColumnAudit` objektiga.

### Andmevoo tüübid

Põhitüübid on defineeritud kaustas `src/types/`:

- **`audit.ts`** — `AuditReport`, `ColumnAudit`, `AnomalyCell`, `FormulaPattern`, `RiskLevel`, `AuditPhase`
- **`excel.ts`** — SheetJS-ist pärit töötlemata parsitud lehe struktuurid

---

## Panustamine

Panused on teretulnud. Palun ava enne oluliste muudatuste jaoks pull request'i esitamist issue, et arutada lähenemist.

### Arenduskonventsioonid

- TypeScripti range režiim on lubatud — `any` ilma kommentaarita, mis selgitab põhjust, ei ole lubatud
- Komponendid on kolokaeeritud oma tüüpidega, kui need on komponendispetsiifilised
- Auditi mootoril (`excelAuditService.ts`) peavad puuduma käitusaegsed sõltuvused LLM-kihist — kaks kihti on sõltumatult testitavad
- Teleerimist, jälgimist ega väliseid võrgukutseid ei tohi lisada

### Testide käivitamine

```bash
npm run test
```

---

## Litsents

MIT — vaata täpsemalt failist [LICENSE](LICENSE).

---

*Loodud selleks, et muuta avaliku sektori andmehaldus praktiliseks, mitte valusaks.*
#   d a t a - q u a l i t y - a u d i t o r  
 