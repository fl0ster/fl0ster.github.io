# Slajdy: Jak zrobić grę na Game Boya w GB Studio

Prezentacja jako strona www (three.js), 20 slajdów według `../Draft.md`.
Działa w pełni offline: three.js, fonty i generator QR są w `vendor/` i `fonts/`.

## Uruchomienie

Moduły ES wymagają serwera (nie otwieraj `index.html` przez `file://`):

```bash
cd slides-new
python3 -m http.server 8080
# albo: npx serve .
```

Potem otwórz http://localhost:8080 w Chrome i naciśnij **F** (pełny ekran).

## Sterowanie

| Klawisz | Akcja |
|---|---|
| → ↓ PgDn Spacja Enter | dalej (kolejny krok / slajd) |
| ← ↑ PgUp Backspace | wstecz |
| Home / End | pierwszy / ostatni slajd |
| F | pełny ekran |
| P | widok prelegenta (`presenter.html`: notatki, czas, następny krok; steruje prezentacją) |
| O | mapa strony (lista slajdów, kliknij, żeby przejść) |
| B lub . | wygaszenie ekranu |

Adres `#/numer/krok` (np. `#/3/5`) otwiera konkretny slajd i krok.

## Struktura

- `index.html`: treść slajdów (`<section data-scene>`), kroki to `data-step="n"`, notatki prelegenta w `<aside class="notes">`
- `css/style.css`: styl (retro web + fiolet Foul Deamon)
- `js/main.js`: nawigacja, skalowanie 1920×1080, widok prelegenta
- `js/states.js`: **stan sceny 3D dla każdego slajdu** (kamera, obiekty, etykiety, ekran GB): tu najłatwiej poprawić kadrowanie
- `js/stage3d.js`: scena three.js, płynne przejścia, etykiety 3D → HTML
- `js/models/`: proceduralne modele (Game Boy DMG / Pocket / Light / Color, kartridże, warstwy PPU, `cartlab.js`: rozłożony kartridż z modułami na slajdzie 4); konkurencja (Lynx, Game Gear, Supervision) oraz Pocket / Light / Color na osi czasu (slajd 2) to zdjęcia na płaszczyznach 3D (`assets/rivals/`)
- `js/screen.js`: ekran GB 160×144 renderowany z assetów gry (tła, sprite’y, font `gbs-mono`, ramka 9-slice), z przełączaniem palety
- `js/tiles.js`: slajd 6, liczenie unikalnych kafelków 8×8 na żywo z `mage_1_1_bg.png`
- `js/sound.js`: slajd 7, oscyloskopy 4 kanałów APU i ich brzmienie (klik w okno lub klawisze 1–4, 5 = wszystkie razem)
- `assets/game/`: kopie assetów z `FoulDeamonICommandThee/`

## Do uzupełnienia (`assets/TODO/`)

Wrzuć pliki o tych nazwach, a prezentacja sama je podmieni (do tego czasu widać pasek „UNDER CONSTRUCTION”):

| Plik | Gdzie |
|---|---|
| `author.jpg` | slajd 1, okno about_me (kwadrat) |
| `gbstudio-logo.png` | slajd 9 + etykieta kartridża GB Studio w 3D (przezroczyste tło) |
| `scene-platformer.png` | slajd 10, Platformer (160×144 lub podobne proporcje) |
| `scene-adventure.png` | slajd 10, Adventure |
| `scene-shmup.png` | slajd 10, Shoot ’Em Up |
| `scene-pointnclick.png` | slajd 10, Point and Click |

Do sprawdzenia:
- Wartości zmiennych na slajdzie 17 (debugger) są poglądowe i animowane; prawdziwe pokazujesz w GB Studio.
- Modele 3D Game Boyów są uproszczone (proceduralne, bez logotypów).

## Licencje zależności

- Zdjęcia konsol w `assets/rivals/` (wycięte z tła i pomniejszone): Evan-Amos, Wikimedia Commons, **domena publiczna**:
  [Atari-Lynx-I-Handheld.png](https://commons.wikimedia.org/wiki/File:Atari-Lynx-I-Handheld.png),
  [Game-Gear-Handheld.jpg](https://commons.wikimedia.org/wiki/File:Game-Gear-Handheld.jpg),
  [Watara_Supervision_Flat.jpg](https://commons.wikimedia.org/wiki/File:Watara_Supervision_Flat.jpg),
  [Game-Boy-Pocket-FL.png](https://commons.wikimedia.org/wiki/File:Game-Boy-Pocket-FL.png),
  [Game-Boy-Light-FL.png](https://commons.wikimedia.org/wiki/File:Game-Boy-Light-FL.png),
  [Nintendo-Game-Boy-Color-FL.png](https://commons.wikimedia.org/wiki/File:Nintendo-Game-Boy-Color-FL.png)

- three.js 0.187 (MIT): `vendor/three/LICENSE`
- qrcode-generator 2.0.4 (MIT)
- Fonty z Fontsource (SIL OFL 1.1): Silkscreen, Instrument Serif, JetBrains Mono
