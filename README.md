# Graph Craft Dashboard Builder

Build dashboards in the browser with React, shadcn/ui, and Recharts. Start with a sample dashboard or bring your own data, then arrange charts and other widgets on a grid.

## Main libraries

- [React](https://react.dev/) for the application UI.
- [shadcn/ui](https://ui.shadcn.com/) for UI components.
- [Recharts](https://recharts.org/) for charts.
- [React Grid Layout](https://github.com/react-grid-layout/react-grid-layout) for arranging and resizing dashboard widgets.

## Run locally

Use Node.js 22.12 or newer in a supported release line.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To use a specific port, run `npm run dev -- --port <port>` with an available port number.

Run `npm run build` to type-check the app and create a production build in `dist/`.

## Source layout

- `src/dash/` contains the dashboard editor, templates, widgets, and data handling.
- `src/components/` contains chart examples and UI components.

See [data handling](DATA-HANDLING.md) and [chart coverage](CHART-COVERAGE.md) for more details.

## License

The project uses the [MIT License](LICENSE). UI components and chart examples include code from [shadcn/ui](https://github.com/shadcn-ui/ui), also under MIT. Installed dependencies retain their own licenses.
