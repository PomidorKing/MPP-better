# Etap 2/3: Ekran gry 3D (Babylon.js) dla gry "Musimy poważnie porozmawiać"

> Wymaga ukończonego etapu 1 (specs/etap-1-kontroler-mobilny.md):
> istnieje katalog `WEB/` z widokiem /controller i plikiem `src/protocol.ts`.

## Kontekst projektu

Gra multiplayer czasu rzeczywistego: dwaj gracze-czarodzieje walczą ze sobą,
rysując kształty ruchem telefonu (kontroler = strona mobilna z etapu 1,
ścieżka /controller w `WEB/`). Ekran gry wyświetlany jest na komputerze/TV.

Architektura (monorepo):
- `API/` — serwer Java 21 / Spring Boot, czysty WebSocket (org.java-websocket),
  stan meczu w pamięci, tick 10/s.
- `DESKTOP/` — dotychczasowy ekran gry w JavaFX 2D. **To wzorzec zachowania** —
  przed implementacją przeczytaj `controller/GameController`,
  `utils/AnimationEngine`, `controller/ReadyController`, `controller/LobbyController`,
  `controller/StartController` oraz `DESKTOP/src/main/resources/effects_index.json`.
  Moduł zostaje w repo, nie rozwijać.
- `WEB/` — frontend TypeScript + Vite z etapu 1: widok /controller oraz
  `src/protocol.ts` (typy wiadomości zmapowane 1:1 z modułu `messenger/`).
- `messenger/` — protokół (JSON/Gson, dyskryminator `type`). Dla ekranu istotne:
  `GameStateUpdateMessage` (stan graczy: hp, mana, maxHp, maxMana, wins, ready,
  efekty statusowe + lista `CombatEventMessage`: HIT/HEAL/BLOCKED/STATUS_APPLIED
  z polem value), `MoveResultMessage` (playerId, spellId, castDurationMs,
  status: SUCCESS/FAILED_MANA/FAILED_ACCURACY/FAILED_DEATH, accuracyRating,
  actualTargetId, result.points — narysowany ruch), `RoundStartMessage` /
  `ShapeMessage` (wzór: lista punktów 2D), `CountdownMessage` (3,2,1,0),
  `RoundOverMessage`, `GameOverMessage` (winnerId, reason), `LobbyJoinedMessage`,
  `MessageType.LOBBY_DESTROYED`.

Stałe konfiguracyjne w plikach JSON (wzór: `API/src/main/resources/game-constants.json`,
`DESKTOP/src/main/resources/desktop-constants.json`) — stałe ekranu 3D do
analogicznego pliku w `WEB/`.

## Cel etapu

Widok `/screen` w `WEB/`: pełnoprawny ekran gry 3D renderowany przez
**Babylon.js**, odwzorowujący zachowanie klienta JavaFX. Protokół bez zmian;
stary klient DESKTOP ma nadal działać.

## Wymagania

1. Scena 3D: arena, dwóch czarodziejów naprzeciw siebie (modele glTF — proste
   placeholdery lub darmowe assety CC0; struktura kodu ma pozwalać na łatwą
   podmianę modeli), kamera statyczna z delikatnym ruchem idle.
2. Odwzoruj logikę animacji z `AnimationEngine` w 3D:
   - stany postaci: idle, atak (cast), trafienie (hit flash/knockback), śmierć,
   - pocisk zaklęcia lecący łukiem od rzucającego do celu; harmonogram czasowy
     jak w JavaFX: stały czas ataku, czas lotu wyliczany z
     `MoveResultMessage.castDurationMs`, obsługa rzutu na samego siebie
     (actualTargetId == playerId → efekt bez pocisku),
   - particle effect przy uderzeniu (kolor wg spellId — mapowanie efektów
     znajdziesz w `effects_index.json`),
   - pływające liczby obrażeń/leczenia nad postacią (CombatEventMessage:
     HIT czerwone "-N", HEAL zielone "+N", BLOCKED/STATUS_APPLIED tekstowo),
   - teksty centralne: odliczanie (3,2,1 → "Battle!"), ocena ruchu
     (AMAZING/GOOD/DECENT z kolorami jak w JavaFX), "Round Won/Lost",
     "GAME OVER / YOU WON / YOU LOST / DRAW".
3. HUD (HTML/CSS nakładka nad canvasem): paski HP i many obu graczy, liczniki
   wygranych rund, aktywne efekty statusowe; podgląd wzoru do narysowania
   i ostatniego narysowanego ruchu (canvas 2D, punkty z RoundStartMessage/
   ShapeMessage i MoveResultMessage.result.points — logika rysowania wzorowana
   na `DESKTOP/.../ShapeDrawer`).
4. Przepływ ekranów jak w JavaFX: start → lobby (CREATE_LOBBY jako host) →
   ready → gra → game over (przyciski: restart meczu = RESTART_MATCH, powrót
   do menu = DESTROY_LOBBY; obsłuż też LOBBY_DESTROYED i powrót stanu do LOBBY).
5. W widoku lobby wyświetl QR kod (lekka biblioteka JS, np. qrcode) z adresem
   strony /controller, żeby gracze dołączali telefonami.
6. Wykrywanie hosta: ekran po połączeniu dostaje WelcomeMessage z sessionId —
   przeanalizuj, jak DESKTOP rozróżnia host/enemy (GameStateManager,
   GameStateUtils) i odwzoruj to.

## Weryfikacja (warunek ukończenia etapu)

- Front się buduje; `./mvnw compile` w `API/` i `messenger/` bez zmian/regresji.
- Pełny mecz: /screen na desktopie + dwa kontrolery (/controller, emulacja
  sensora w DevTools dopuszczalna): lobby z QR → ready → odliczanie → rzuty
  zaklęć z animacją pocisku i particle → spadające HP na HUD → wynik rundy →
  game over → restart działa.
- Regresja: stary klient DESKTOP (JavaFX) nadal łączy się z serwerem i działa.

## Styl

Kod bez komentarzy (poza protocol.ts). Stałe wizualne (rozmiary, czasy animacji,
kolory) do pliku JSON w `WEB/`, nie inline. Zakończ commitem.
