# Etap 1/3: Webowy kontroler mobilny dla gry "Musimy poważnie porozmawiać"

## Kontekst projektu

Gra multiplayer czasu rzeczywistego: dwaj gracze-czarodzieje walczą ze sobą,
rysując kształty (wzory zaklęć) ruchem telefonu trzymanego w dłoni. Telefon pełni
rolę kontrolera ruchowego, ekran gry wyświetlany jest na desktopie.

Architektura (monorepo, 4 moduły):
- `API/` — serwer Java 21 / Spring Boot, gra po czystym WebSocket
  (biblioteka org.java-websocket, NIE STOMP), stan meczu w pamięci, tick 10/s.
  Kluczowe klasy: `websocket/GameHandler` (serwer WS), `controller/MessageDispatcher`
  (routing po polu `type`), `controller/LobbyController`, `controller/GameController`
  (odbiór ruchu), `model/PatternEngine/RotationVectorParser` (zamiana próbek
  orientacji na punkty 2D), `model/PatternEngine/GestureToScore` (ocena ruchu).
- `DESKTOP/` — klient JavaFX (ekran gry). Nie dotykać.
- `MOBILE/` — istniejący kontroler Android (Java): czyta sensor
  TYPE_ROTATION_VECTOR (kwaternion), wysyła próbki po WS, ma 4 przyciski zaklęć
  i ekran dołączania do lobby. To wzorzec zachowania — przeczytaj
  `GameActivity`, `GameHandler`, `StartActivity` przed implementacją.
- `messenger/` — wspólna biblioteka Java z protokołem: JSON przez Gson,
  dyskryminator w polu `type` (enum `MessageType`). Najważniejsze wiadomości:
  `WelcomeMessage` (sessionId po połączeniu), `LobbyMessage`
  (CREATE_LOBBY/JOIN_LOBBY), `LobbyJoinedMessage`, `GetSpellsListMessage` →
  `AvailableSpellsMessage`, `ReadyMessage` (TOGGLE_READY, `selectedSpells` —
  dokładnie 4 id), `PlayerMoveMessage` (`spellIndex` 0–3, `move` — lista próbek
  orientacji), `MoveResultMessage`, `CountdownMessage`, `RoundStartMessage`,
  `GameOverMessage`.

Stałe konfiguracyjne trzymane są w plikach JSON
(`API/src/main/resources/game-constants.json`) — nowe stałe dodawaj tam lub
w analogicznym pliku frontu, nie hardkoduj.

## Cel etapu

Strona mobilna (kontroler) działająca w Safari na iOS i Chrome na Androidzie,
bez instalacji aplikacji. Serwerowy protokół ma pozostać kompatybilny — stara
apka MOBILE i klient DESKTOP muszą działać bez rekompilacji.

## Wymagania

1. Frontend: TypeScript + Vite, katalog `WEB/` w korzeniu monorepo. Widok
   kontrolera pod ścieżką `/controller`. Na czas dev wystarczy `vite dev` +
   serwer API na localhost; produkcyjna integracja builda będzie w etapie 3.
2. Wspólne typy protokołu: plik `WEB/src/protocol.ts` z typami odwzorowanymi
   1:1 z klas `messenger/` (z komentarzem mapującym na klasę Java — jedyny
   dozwolony wyjątek od zasady "bez komentarzy").
3. Ekrany kontrolera:
   - start/dołączanie: pole nazwy lobby, przyciski JOIN i CREATE oraz przycisk
     "Start" wywołujący zgodę na sensor (patrz pkt 4),
   - wybór zaklęć: GET_SPELLS_LIST → wybór dokładnie 4 → READY (TOGGLE_READY),
   - gra: 4 duże przyciski zaklęć; przytrzymanie = nagrywanie próbek orientacji,
     puszczenie = wysłanie PLAYER_MOVE; feedback wibracją/toastem na
     COUNTDOWN, MOVE_RESULT, GAME_OVER.
4. Sensor: `DeviceOrientationEvent`. Na iOS ≥ 13 wymagane
   `DeviceOrientationEvent.requestPermission()` wywołane z gestu użytkownika.
   Sensor działa tylko w bezpiecznym kontekście — do testów na fizycznym
   telefonie skonfiguruj dev-owy HTTPS (np. vite-plugin-mkcert lub self-signed);
   produkcyjny TLS będzie w etapie 3.
5. **Konwersja danych sensora — krytyczny punkt etapu.** Android wysyła
   kwaternion z ROTATION_VECTOR, przeglądarka daje kąty Eulera
   (alpha/beta/gamma, konwencja Z-X'-Y''). Najpierw przeczytaj
   `RotationVectorParser.processBatch()` i format próbek wysyłanych przez
   `MOBILE/.../GameHandler`. Preferuj konwersję Euler → kwaternion po stronie
   klienta, żeby serwer pozostał bez zmian; jeśli niewykonalne — dodaj nową
   ścieżkę parsowania na serwerze obok starej. Udokumentuj wybór w opisie zmian.
6. Kompatybilność: nie zmieniaj istniejących pól ani wartości `MessageType`.

## Weryfikacja (warunek ukończenia etapu)

- `./mvnw compile` przechodzi w `messenger/` i `API/`; front się buduje.
- Pełny przebieg przeciw działającemu serwerowi: join → wybór 4 zaklęć →
  ready → odliczanie → narysowanie kształtu (emulacja w Chrome DevTools →
  Sensors → Orientation lub fizyczny telefon) → serwer loguje sensowną
  accuracy (nie stałe 0), kontroler dostaje MOVE_RESULT.
- Drugi gracz przez starą apkę MOBILE lub drugą kartę kontrolera — mecz da się
  rozegrać do końca.
- Na iOS Safari: prompt o zgodę na sensor pojawia się i po zgodzie płyną dane.

## Styl

Kod bez komentarzy (poza protocol.ts). Nazewnictwo spójne z istniejącymi
modułami. Logi serwera w stylu istniejących (System.out/err).
Zakończ commitem z działającym stanem.
