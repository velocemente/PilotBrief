# PilotBrief for iPad

The native iPad app (Expo, React Native). It uses the PWA's own parsers and rules, taken from `../index.html`
when the app is built. The PWA is not changed by anything in this folder.

| Folder | What it holds |
|---|---|
| `core/` | Flight logic without screens: number entry, fuel and weights, airports, license keys, operators as data |
| `core/generated/` | The PWA's parsers and rules, and the PDF reader page. Built by `npm run core`, not committed |
| `modules/pdf-viewer/` | The OFP viewer: Apple PDFKit, with its own zoom |
| `src/` | Screens, storage, importing |
| `scripts/` | `build-core`, `build-reader`, `license` |
| `test/` | Tests; `test/demo` is an invented OFP, the only one that may be used for screenshots |

## Taking over a new PWA version

1. Put the new `index.html` in the repository root, or point `PB_INDEX_HTML` at it.
2. `npm run core`. It stops with a message if a function the app needs was renamed or now uses the screen or network.
3. `npm run test:packages`, with `pilotbrief-fixtures` beside this repository (or `PB_FIXTURES`). It compares the app with the PWA on every package.

## Commands

```bash
npm ci
npm run typecheck
npm test                 # numbers, license keys
npm run test:packages    # needs the private test packages; missing packages fail
npm run test:screens     # the screens in a browser, with the invented OFP
npx expo run:ios         # on a Mac
```

Never put real OFP data in this folder, a pull request or a screenshot: the repository is public.

## Design

The screens follow the PilotBrief System design (Style A). Its colours, sizes and widths are in `src/theme.tsx`, its parts
in `src/ui.tsx`. Three things differ on purpose: numbers are shown in full as published (116,400, not 116.4), crew are
shown by role because names are not kept, and the PDF reader is Apple's.

## The OFP is always the original PDF

An uploaded PDF is kept byte for byte and shown only by `src/screens/PdfPages.tsx`, in Apple's PDF reader. Text the app
has taken out of it never stands in for it. A PDF that gives no briefing is still shown, but not kept.

## FCIR/ASAP record

Each time the button is turned on, `core/safety.ts` records the UTC time at once and `src/location.ts` adds the position
when the iPad has one. The position keeps its own time and accuracy; without one the record says so. Location is used
only while the app is open and only after that tap.

## TestFlight

Actions, "iPad app to TestFlight", Run workflow, on `main`. It needs four repository secrets: `APPLE_TEAM_ID`,
`ASC_ISSUER_ID`, `ASC_KEY_ID` and `ASC_KEY_P8` (an App Store Connect team key with the Admin role, which Apple asks for
to sign in the cloud). Every run gets its own build number.

## License keys

`node scripts/license.mjs issue --key <private.pem> --holder "Name" --expires 2027-12-31`

The private key stays outside the repository. Beta keys work in TestFlight builds only. The App Store version must sell
to individuals through Apple (guideline 3.1.1); until that exists, a build with `EXPO_PUBLIC_CHANNEL=store` stops.
