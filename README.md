<img src="assets/icon.svg" width="64" height="64" alt="">

# logos

A Next.js app with Base Web, its light and dark themes, and Carbon React icons.

```sh
npm install
npm run dev
```

Open http://localhost:3000. The starter page includes a theme toggle. Wrap additional UI in the existing `Providers` component and use `useTheme()` from `app/providers.js` to access the selected theme. Import Carbon icons from `@carbon/icons-react`.

Base Web has dependencies with older React peer ranges; `.npmrc` preserves the installation settings required by its current dependency tree.
