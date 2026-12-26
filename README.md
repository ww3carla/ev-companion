# EV Companion

[![CI](https://github.com/ww3carla/ev-companion/actions/workflows/ci.yml/badge.svg)](https://github.com/ww3carla/ev-companion/actions/workflows/ci.yml)

Aplicație mobilă de portofoliu pentru urmărirea manuală a încărcărilor unei mașini electrice. Expo SDK 58, React Native, TypeScript strict și Expo Router. Interfață în engleză, temă închisă, accent verde electric. Datele personale rămân local în SQLite.

## Pornire pe Windows și iPhone

```powershell
npm.cmd ci
npm.cmd start
```

Deschide proiectul în Expo Go pe iPhone prin codul QR din terminal. Telefonul și PC-ul trebuie să fie în aceeași rețea; permite accesul Node prin Windows Firewall pentru rețele private. Instalează Expo Go din App Store: pe iPhone, aplicația acceptă un singur SDK, cel mai recent, deci proiectul trebuie ținut la zi. Apoi urmează cerințele de autentificare afișate de Expo CLI/Expo Go. Versiunea instalată efectiv pe telefon nu poate fi verificată de pe acest PC.

La 22 decembrie 2026, App Store oferea Expo Go 58.0.9. Consultă [configurarea iPhone](https://docs.expo.dev/get-started/set-up-your-environment/?device=physical&mode=expo-go&platform=ios) și [compatibilitatea SDK](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/) dacă telefonul refuză proiectul. Nu actualiza individual React sau React Native: folosește `npx.cmd expo install --check` și versiunile Expo.

Pe acest PC există un executabil `npm` inaccesibil în System32; `npm.cmd` evită această coliziune. iOS Simulator necesită macOS; pe Windows folosim iPhone fizic. Node 26.5.0 a fost disponibil la implementare; preferă o versiune Node LTS acceptată de SDK pentru dezvoltare curentă.

## Funcționalități

- Configurare și editare mașină, baterie manuală opțională, autonomie estimată.
- Home cu costul și energia lunii curente, ultima încărcare și calculator.
- Istoric cu filtre lunare, detalii, adăugare, editare și ștergere confirmată. Data și ora se aleg cu selectorul nativ.
- Statistici lunare, preț mediu ponderat și grafic accesibil pentru ultimele șase luni.
- Calculator de energie și cost, fără pierderi de încărcare.
- Planificator de încărcare: pe baza tarifului tău (preț standard și, opțional, un interval de noapte), găsește cea mai ieftină oră de pornire ca mașina să ajungă la ținta dorită până la ora plecării. Arată costul, economia față de pornirea imediată și poate programa o notificare locală.
- Export prin share sheet și import JSON din Files, previzualizare, confirmare și înlocuire tranzacțională.
- Demo editabil în memorie, resetat la fiecare intrare și separat de datele personale.
- Vibrații scurte la salvare, eroare și selecție; barele și cardurile sunt animate cu Reanimated și respectă setarea Reduce Motion.
- Ștergere confirmată a datelor personale. Fără cont, backend sau telemetrie proprie.

## Structură și explicația codului

```text
app/                  Rute Expo Router; patru taburi și ecrane secundare
src/features/         Ecrane grupate pe profile, home, charging, insights, settings
src/ui/               Componente comune și token-uri vizuale
src/domain/           Modele Zod, formule, agregări, conversii și validare formulare
src/data/             Contract Repository, SQLite persistent și demo în memorie
src/state/            Context (repository activ, profil, mod demo) și hook-uri de interogare
src/__tests__/        Teste de domeniu, componente și SQL real
.maestro/             Fluxuri E2E Maestro
.github/workflows/    CI la fiecare push și E2E la cerere
src/__benchmarks__/   Măsurători pentru repository (`npm.cmd run bench`)
```

O rută exportă ecranul funcționalității. Contextul ține în memorie doar profilul mașinii și bateria. Ecranele cer exact ce afișează prin `useRepositoryQuery(repository => ...)`, de exemplu totalurile lunii sau o pagină de istoric, și salvează prin `mutate(repository => ...)`. Repository-ul ascunde SQLite. După fiecare salvare contextul crește un număr de revizie, iar interogările ecranelor deschise rulează din nou. Formularele păstrează valorile local, inclusiv dacă salvarea eșuează, și afișează eroarea pentru reîncercare.

Schemele Zod sunt sursa tipurilor TypeScript și sunt reutilizate în formulare, repository și import. Datele sunt validate integral înainte de restaurare. Costurile sunt numere întregi în bani, energia în Wh. Conversia textului zecimal rotunjește direct la aceste unități, evitând eroarea binară pentru valori precum `1.005` RON. Capacitatea și consumul sunt în kWh, respectiv kWh/100 km. Punctul și virgula sunt acceptate în formulare.

Data încărcării se introduce în format local `YYYY-MM-DD HH:mm`; se verifică inclusiv zilele calendaristice invalide, apoi se salvează ISO. Statisticile delimitează lunile în fusul local al telefonului. Media este cost total / energie totală; încărcările gratuite contribuie la energia totală. Bateria curentă este o înregistrare separată, niciodată dedusă din istoric.

SQLite folosește WAL și migrări numerotate, aplicate pe rând, fiecare într-o tranzacție exclusivă împreună cu `PRAGMA user_version`. Versiunea 1 (aplicația 1.0) păstra fiecare înregistrare ca document JSON. Versiunea 2 trece pe coloane reale (`vehicle_profile`, `battery_reading`, `charging_sessions`), cu constrângeri `CHECK` și un index pe `(date_ms, id)`. Migrarea citește și validează integral datele vechi înainte să modifice ceva; un rând invalid oprește migrarea și lasă baza 1.0 neatinsă. Versiunea 3 adaugă tabelul `charging_preferences` pentru puterea încărcătorului și tarif. Prețurile sunt stocate ca numere întregi de bani pe MWh, adică exact 4 zecimale de RON/kWh. O bază de date mai nouă decât aplicația este refuzată fără ștergere. Restaurarea și ștergerea completă se fac într-o tranzacție exclusivă, cu o singură instrucțiune pregătită pentru toate sesiunile. O migrare publicată nu se modifică; schimbările viitoare se adaugă ca migrare nouă. Schema backup-ului este `{ version: 2, exportedAt, data: { vehicle, battery, preferences, sessions } }`. Backup-urile `version: 1` din 1.0 se importă în continuare, fără tarif; duplicatele de ID și datele invalide sunt respinse. Importul are limită de 20 MB și 50.000 de sesiuni. Exporturile JSON conțin datele introduse de utilizator și nu sunt criptate.

## Verificări

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run bench
npx.cmd expo install --check
npx.cmd expo export --platform ios
npm.cmd run format
```

Testele planificatorului acoperă tarif unic, interval peste miezul nopții, încărcări mai lungi decât intervalul ieftin, plecare în interiorul intervalului, timp insuficient și conversia exactă a prețurilor. Testele acoperă și formule, rezultat zero, rotunjiri, medie ponderată, luni fără date, date calendaristice invalide, încărcări viitoare, backup-uri valide/invalide, izolarea demo-ului, configurarea mașinii și reîncercarea unei salvări eșuate. Testul repository-ului rulează SQL real prin `node:sqlite`, cu un adaptor pentru interfața Expo: verifică migrarea 1.0 → 2 cu date reale, oprirea migrării la un rând invalid, refuzul unei baze mai noi, CRUD, redeschiderea și rollback-ul la o eroare de scriere. Pe 500 de sesiuni, fiecare interogare SQL trebuie să dea același rezultat ca repository-ul din memorie, iar paginile trebuie să acopere fiecare sesiune exact o dată, inclusiv sesiuni cu aceeași oră. Acest test necesită Node 22.13+ și nu înlocuiește verificarea SQLite nativă pe iPhone. Exportul iOS verifică bundle-ul JavaScript/Hermes; nu echivalează cu rularea pe telefon.

La fiecare push pe `main` și la fiecare pull request, GitHub Actions rulează Prettier, typecheck, lint, Jest și exportul bundle-ului iOS.

Workflow-ul „E2E (Android)” se pornește manual din tabul Actions. Generează proiectul Android, construiește un APK release, pornește un emulator și rulează fluxurile Maestro:

- `add-charge.yaml`: configurează mașina, adaugă o încărcare cu selectorul nativ de dată, repornește aplicația și verifică datele din SQLite nativ;
- `planner-demo.yaml`: verifică planificatorul, mesajul pentru o țintă invalidă și faptul că demo-ul nu lasă date după repornire.

E2E rulează doar pe Android și nu înlocuiește verificările pe iPhone.

La 26 decembrie 2026, pe SDK 58, `npm audit` raporta 24 de probleme (20 moderate, 4 high, niciuna critică), în dependențe tranzitive Expo și Jest. Remedierea forțată (`--force`) ar propune versiuni incompatibile cu SDK-ul, deci nu s-a folosit. Compatibilitatea Expo și trecerea testelor nu înseamnă un audit de securitate complet.

## Cum alege planificatorul ora

Codul este în `src/domain/planner.ts`, fără dependențe de React. Încărcarea e tratată ca un singur bloc continuu, la putere constantă, cu 10% pierderi. Durata se rotunjește în sus la minut.

Costul unui bloc se schimbă liniar cât timp nici începutul, nici sfârșitul lui nu trec peste o schimbare de preț. Deci minimul se află într-unul dintre puncte: acum, cea mai târzie pornire posibilă, sau o pornire ori un sfârșit care cad exact pe o schimbare de preț. Planificatorul calculează costul exact doar pentru aceste puncte, nu pentru fiecare minut. La cost egal alege pornirea cea mai devreme, ca să rămână rezervă dacă mașina încarcă mai încet. Intervalele de preț se construiesc din miezul nopții local al fiecărei zile, deci un interval 22:00–07:00 urmează ceasul și la schimbarea orei.

Limite cunoscute: nu știe de tarife diferite în weekend, de curba de încărcare a mașinii sau de încărcarea în mai multe bucăți.

## Performanță

Înainte, fiecare salvare recitea toate sesiunile, iar ecranele calculau totalurile și sortau istoricul în JavaScript. Lista din Charging randa toate cardurile deodată într-un `ScrollView`. Acum:

- totalurile lunare și graficul pe șase luni sunt calculate în SQL, cu un interval de milisecunde pentru fiecare lună locală, ca să folosească indexul;
- istoricul se încarcă în pagini de 30, cu paginare keyset (`(date_ms, id) < (?, ?)`), nu cu `OFFSET`, deci pagina 100 costă cât pagina 1;
- lista folosește `FlatList`, care randează doar rândurile din apropierea ecranului;
- filtrul de luni sare din lună în lună prin index, fără să citească toate rândurile.

`npm.cmd run bench` compară cele două variante pe aceleași date. Valorile de mai jos sunt medianele a 9 rulări pe un PC Windows, cu SQLite din Node, în memorie. Arată diferența de muncă, nu timpii de pe iPhone. Coloana „Înainte” reproduce fluxul vechi peste schema nouă.

| Sesiuni | Import complet | Înainte: citire totală + JS | Acum: interogări SQL |
| ------: | -------------: | --------------------------: | -------------------: |
|   1.000 |        ≈ 35 ms |                     ≈ 20 ms |               < 1 ms |
|  10.000 |   ≈ 220–260 ms |                    ≈ 200 ms |             ≈ 1–2 ms |
|  50.000 |        ≈ 1,2 s |                 ≈ 0,9–1,1 s |               ≈ 3 ms |

Timpii pe iPhone și fluiditatea derulării nu au fost măsurate încă (vezi pasul 9 de mai jos).

## Acceptanță pe iPhone — de efectuat

1. Configurează mașina fără baterie. Verifică invitația din Home, apoi actualizează bateria.
2. Adaugă o încărcare gratuită, una plătită cu virgulă zecimală și una într-o lună anterioară. Verifică filtrele, detaliile, editarea și anularea/confirmarea ștergerii.
3. Confirmă că istoricul nu schimbă bateria. Verifică totalurile și calculatorul pentru țintă egală și țintă mai mică.
4. Închide complet și redeschide aplicația; datele personale trebuie păstrate.
5. Exportă în Files, modifică datele și importă backup-ul. Verifică previzualizarea, anularea, confirmarea și restaurarea. Un JSON invalid nu trebuie să schimbe nimic.
6. Intră în demo, modifică datele, ieși și confirmă datele personale. Reintră și verifică resetarea demo-ului.
7. După încărcarea aplicației, activează modul avion și încearcă toate fluxurile locale. Expo Go are nevoie de server pentru încărcarea inițială a bundle-ului în dezvoltare.
8. Verifică tastatura, scroll-ul pe ecrane mici, VoiceOver, texte mărite și share sheet. Testează ștergerea datelor doar după export.
9. În Settings, apasă „Demo with 10,000 sessions (dev)” (doar în dezvoltare). Derulează istoricul pe „All time” până jos și schimbă lunile; notează dacă apar sacadări. Ieși din demo și verifică datele personale.
10. Pe un telefon care are deja date din versiunea 1.0, pornește noua versiune: datele trebuie să rămână identice după migrare. Exportă un backup înainte.
11. Deschide planificatorul din Home, introdu tariful și salvează-l. Verifică ora propusă pentru o plecare dimineața, apoi apasă „Remind me”, acceptă permisiunea și confirmă că notificarea apare la ora planificată (și cu aplicația închisă). Refuză permisiunea o dată și verifică mesajul de eroare.
12. La adăugarea unei încărcări, alege data și ora din selectorul nativ: zilele viitoare trebuie să fie blocate. În planificator, schimbă „Ready by” și orele tarifului. Verifică aspectul pe tema închisă și etichetele în VoiceOver.
13. Salvează o încărcare și încearcă o salvare invalidă: vibrațiile trebuie să difere. Verifică animația barelor din Home și Insights, apoi activează Reduce Motion în Settings → Accessibility → Motion: valorile finale trebuie să apară imediat.

## Demonstrație de portofoliu (2 minute)

Deschide „Explore demo” → prezintă bateria manuală și costul lunar → adaugă o încărcare → arată statisticile și media ponderată → estimează o încărcare 20–80% → ieși din demo și explică separarea datelor → prezintă backup-ul și structura repository/domain/UI.

Publicarea în App Store, conturile, conectarea la mașină, hărțile și sincronizarea sunt în afara MVP-ului.
