# Etap 3/3: TLS/WSS, integracja builda i deployment gry "Musimy poważnie porozmawiać"

> Wymaga ukończonych etapów 1 i 2 (specs/etap-1-kontroler-mobilny.md,
> specs/etap-2-ekran-3d.md): w `WEB/` istnieją widoki /screen i /controller.

## Kontekst projektu

Monorepo gry multiplayer czasu rzeczywistego:
- `API/` — serwer Java 21 / Spring Boot; HTTP (Spring) + osobny czysty
  WebSocket gry (org.java-websocket, klasa `websocket/GameHandler`, osobny port —
  sprawdź konfigurację w `WebSocketConfig` i `application.properties`).
- `WEB/` — frontend TypeScript + Vite z dwoma widokami: /screen (ekran gry 3D,
  Babylon.js) i /controller (kontroler mobilny używający DeviceOrientationEvent —
  na iOS wymaga bezpiecznego kontekstu, stąd twardy wymóg HTTPS).
- `DESKTOP/` (JavaFX) i `MOBILE/` (Android) — starsze klienty, muszą dalej
  działać; adres serwera mają w swojej konfiguracji.
- `messenger/` — wspólna biblioteka protokołu (Java).
- W korzeniu: `Dockerfile` i `run-all.sh` — przeczytaj je przed zmianami.

Stałe konfiguracyjne w plikach JSON (`game-constants.json`,
`desktop-constants.json`, plik konfiguracyjny w `WEB/`).

## Cel etapu

Produkcyjny deployment: front zbudowany i serwowany przez serwer, całość
dostępna po HTTPS, WebSocket gry po WSS, jedno polecenie uruchamia wszystko.

## Wymagania

1. **Build frontu zintegrowany z resztą**: `WEB/` budowany w pipeline Mavena
   (frontend-maven-plugin w module API) LUB jako etap w Dockerfile (multi-stage:
   node → maven → runtime). Wybierz prostsze i uzasadnij. Wynik builda
   (`dist/`) serwowany przez Spring jako zasoby statyczne: /screen, /controller.
2. **TLS przez reverse proxy Caddy** (automatyczne Let's Encrypt na produkcji,
   wewnętrzny self-signed CA na dev): dodaj `docker-compose.yml` z usługami
   api + caddy. Caddy terminuje TLS i proxuje:
   - `/` → statyczny front + HTTP API,
   - ścieżkę WebSocketu gry → port `GameHandler` (WSS przechodzi przez proxy).
   Domena i e-mail certyfikatu jako zmienne środowiskowe z sensownymi
   wartościami dev.
3. **Konfiguracja klienta webowego**: adres WS nie może być hardkodowany —
   wyprowadź go z `window.location` (wss przy https) z możliwością nadpisania
   w pliku konfiguracyjnym JSON frontu.
4. **Tryb dev bez Dockera**: udokumentuj (README, sekcja "Development")
   uruchomienie lokalne: API + `vite dev` z proxy + dev HTTPS (mkcert) do
   testu sensora na fizycznym iPhone w sieci lokalnej.
5. **Kompatybilność**: stara apka MOBILE i DESKTOP łączą się bez TLS
   bezpośrednio z portem WS — nie zamykaj tej ścieżki na dev; na produkcji
   może być wyłączona (udokumentuj).
6. Zaktualizuj `run-all.sh` i README (sekcja "Deployment": wymagania, zmienne
   środowiskowe, polecenia).

## Weryfikacja (warunek ukończenia etapu)

- `docker compose up` od zera: budują się obrazy, serwer wstaje, /screen
  i /controller dostępne po HTTPS, WS gry działa po WSS (sprawdź pełny mecz
  dwoma kontrolerami przez proxy).
- Na fizycznym iPhone w sieci lokalnej (lub z opisem kroków, jeśli brak
  urządzenia): strona ładuje się po HTTPS bez błędu certyfikatu (dev CA),
  zgoda na sensor działa, mecz da się rozegrać.
- Tryb dev z README działa: API z IDE + vite dev.
- Regresja: DESKTOP i MOBILE łączą się jak dotychczas w trybie dev.

## Styl

Kod bez komentarzy. Konfiguracja przez zmienne środowiskowe i pliki JSON.
Zakończ commitem; nie pushuj bez polecenia.
