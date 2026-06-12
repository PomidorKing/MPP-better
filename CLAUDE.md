# Musimy poważnie porozmawiać

Gra multiplayer czasu rzeczywistego: dwaj gracze rysują wzory zaklęć ruchem
telefonu (kontroler), walka wyświetlana jest na ekranie gry.

## Moduły

- `API/` — serwer Java 21 / Spring Boot; gra po czystym WebSocket
  (org.java-websocket, NIE STOMP), stan meczu w pamięci, tick 10/s.
- `DESKTOP/` — klient ekranu gry (JavaFX). Build: `./mvnw compile`.
- `MOBILE/` — kontroler Android (Java, sensor TYPE_ROTATION_VECTOR).
- `messenger/` — wspólna biblioteka protokołu (klasy wiadomości, JSON/Gson,
  dyskryminator w polu `type` / enum `MessageType`). Budować i instalować
  (`./mvnw install`) przed kompilacją API i DESKTOP.

## Reguły

- Kod bez komentarzy.
- Stałe konfiguracyjne wyłącznie w plikach JSON
  (`API/src/main/resources/game-constants.json`,
  `DESKTOP/src/main/resources/desktop-constants.json`) wczytywanych przez
  `GameConstants` / `DesktopConstants`; nie hardkodować wartości.
- Protokół tylko rozszerzać: nie zmieniać istniejących pól ani wartości
  `MessageType` — starsze klienty (DESKTOP, MOBILE) muszą działać bez
  rekompilacji.
- Logi serwera w stylu istniejących (System.out/err).
- Weryfikacja po zmianach: `./mvnw compile` w `messenger/`, `API/`, `DESKTOP/`.

## Plany rozwoju

Specyfikacje etapów (web kontroler iOS/Android, ekran 3D, TLS/deployment)
w `specs/etap-*.md` — realizować w kolejności, każdy etap kończyć
działającym, zacommitowanym stanem.
