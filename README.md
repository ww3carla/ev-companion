# EV Companion

Aplicație mobilă de portofoliu pentru urmărirea manuală a încărcărilor unei mașini electrice. Expo SDK 57, React Native, TypeScript strict și Expo Router. Interfață în engleză, temă închisă, accent verde electric. Datele personale rămân local în SQLite.

## Pornire pe Windows și iPhone

```powershell
npm.cmd ci
npm.cmd start
```

Deschide proiectul în Expo Go pe iPhone prin codul QR din terminal. Telefonul și PC-ul trebuie să fie în aceeași rețea; permite accesul Node prin Windows Firewall pentru rețele private. Folosește o versiune Expo Go compatibilă cu SDK 57 și urmează cerințele de autentificare afișate de Expo CLI/Expo Go. Versiunea instalată efectiv pe telefon nu poate fi verificată de pe acest PC.

La implementare, registrul npm a confirmat Expo 57.0.27, iar [pagina oficială Expo Go](https://expo.dev/go) indica SDK 57. Consultă [configurarea iPhone](https://docs.expo.dev/get-started/set-up-your-environment/?device=physical&mode=expo-go&platform=ios) și [compatibilitatea SDK](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/) dacă telefonul refuză proiectul. Nu actualiza individual React sau React Native: folosește `npx.cmd expo install --check` și versiunile Expo.

Pe acest PC există un executabil `npm` inaccesibil în System32; `npm.cmd` evită această coliziune. iOS Simulator necesită macOS; pe Windows folosim iPhone fizic. Node 26.5.0 a fost disponibil la implementare; preferă o versiune Node LTS acceptată de SDK pentru dezvoltare curentă.

## Funcționalități

- Configurare și editare mașină, baterie manuală opțională, autonomie estimată.
- Home cu costul și energia lunii curente, ultima încărcare și calculator.
- Istoric cu filtre lunare, detalii, adăugare, editare și ștergere confirmată.
- Statistici lunare, preț mediu ponderat și grafic accesibil pentru ultimele șase luni.
- Calculator de energie și cost, fără pierderi de încărcare.
- Export prin share sheet și import JSON din Files, previzualizare, confirmare și înlocuire tranzacțională.
- Demo editabil în memorie, resetat la fiecare intrare și separat de datele personale.
- Ștergere confirmată a datelor personale. Fără cont, backend sau telemetrie proprie.

## Structură și explicația codului

```text
app/                  Rute Expo Router; patru taburi și ecrane secundare
src/features/         Ecrane grupate pe profile, home, charging, insights, settings
src/ui/               Componente comune și token-uri vizuale
src/domain/           Modele Zod, formule, agregări, conversii și validare formulare
src/data/             Contract Repository, SQLite persistent și demo în memorie
src/state/            Context pentru repository-ul activ, date și modul demo
src/__tests__/        Teste de domeniu și componente
```

O rută exportă ecranul funcționalității. Ecranul citește datele prin `useApp()` și salvează prin `mutate(repository => ...)`. Repository-ul ascunde SQLite. Contextul recitește datele după salvare, actualizând toate taburile. Formularele păstrează valorile local, inclusiv dacă salvarea eșuează, și afișează eroarea pentru reîncercare.

Schemele Zod sunt sursa tipurilor TypeScript și sunt reutilizate în formulare, repository și import. Datele sunt validate integral înainte de restaurare. Costurile sunt numere întregi în bani, energia în Wh. Conversia textului zecimal rotunjește direct la aceste unități, evitând eroarea binară pentru valori precum `1.005` RON. Capacitatea și consumul sunt în kWh, respectiv kWh/100 km. Punctul și virgula sunt acceptate în formulare.

Data încărcării se introduce în format local `YYYY-MM-DD HH:mm`; se verifică inclusiv zilele calendaristice invalide, apoi se salvează ISO. Statisticile delimitează lunile în fusul local al telefonului. Media este cost total / energie totală; încărcările gratuite contribuie la energia totală. Bateria curentă este o înregistrare separată, niciodată dedusă din istoric.

SQLite folosește WAL și migrarea inițială versionată cu `PRAGMA user_version = 1`. O versiune de bază mai nouă este refuzată fără ștergere. Restaurarea și ștergerea completă se fac într-o tranzacție exclusivă. Migrațiile viitoare trebuie adăugate incremental. Schema backup-ului este `{ version: 1, exportedAt, data: { vehicle, battery, sessions } }`; duplicatele de ID și datele invalide sunt respinse. Importul are limită de 20 MB și 50.000 de sesiuni. Exporturile JSON conțin datele introduse de utilizator și nu sunt criptate.

## Verificări

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npx.cmd expo install --check
npx.cmd expo export --platform ios
npm.cmd run format
```

Testele acoperă formule, rezultat zero, rotunjiri, medie ponderată, luni fără date, date calendaristice invalide, încărcări viitoare, backup-uri valide/invalide, izolarea demo-ului, configurarea mașinii și reîncercarea unei salvări eșuate. Testul repository-ului rulează SQL real prin `node:sqlite`, cu un adaptor pentru interfața Expo: verifică migrarea, CRUD, redeschiderea și rollback-ul la o eroare de scriere. Acest test necesită Node 22.13+ și nu înlocuiește verificarea SQLite nativă pe iPhone. Exportul iOS verifică bundle-ul JavaScript/Hermes; nu echivalează cu rularea pe telefon.

La 8 octombrie 2026, `npm audit` raporta 65 de probleme în arborele de dependențe (16 moderate, 49 high), inclusiv dependințe tranzitive Expo/Metro/Jest. `npm audit fix` nu le-a eliminat; remedierea forțată propunea schimbări incompatibile de SDK/React Native/Jest. Nu s-a folosit `--force`. Reanalizează raportul înainte de distribuție și actualizează coordonat SDK-ul când există o versiune stabilă compatibilă. Compatibilitatea Expo și trecerea testelor nu înseamnă un audit de securitate complet.

## Acceptanță pe iPhone — de efectuat

1. Configurează mașina fără baterie. Verifică invitația din Home, apoi actualizează bateria.
2. Adaugă o încărcare gratuită, una plătită cu virgulă zecimală și una într-o lună anterioară. Verifică filtrele, detaliile, editarea și anularea/confirmarea ștergerii.
3. Confirmă că istoricul nu schimbă bateria. Verifică totalurile și calculatorul pentru țintă egală și țintă mai mică.
4. Închide complet și redeschide aplicația; datele personale trebuie păstrate.
5. Exportă în Files, modifică datele și importă backup-ul. Verifică previzualizarea, anularea, confirmarea și restaurarea. Un JSON invalid nu trebuie să schimbe nimic.
6. Intră în demo, modifică datele, ieși și confirmă datele personale. Reintră și verifică resetarea demo-ului.
7. După încărcarea aplicației, activează modul avion și încearcă toate fluxurile locale. Expo Go are nevoie de server pentru încărcarea inițială a bundle-ului în dezvoltare.
8. Verifică tastatura, scroll-ul pe ecrane mici, VoiceOver, texte mărite și share sheet. Testează ștergerea datelor doar după export.

## Demonstrație de portofoliu (2 minute)

Deschide „Explore demo” → prezintă bateria manuală și costul lunar → adaugă o încărcare → arată statisticile și media ponderată → estimează o încărcare 20–80% → ieși din demo și explică separarea datelor → prezintă backup-ul și structura repository/domain/UI.

Publicarea în App Store, conturile, conectarea la mașină, hărțile și sincronizarea sunt în afara MVP-ului.
