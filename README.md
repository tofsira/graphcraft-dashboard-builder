# Graph Craft Dashboard Builder

Turn a CSV or spreadsheet into an interactive dashboard in your browser. Start with an example or bring your own data, then arrange and resize charts, metrics, and tables on a grid.

**[Try the live demo](https://tofsira.github.io/graphcraft-dashboard-builder/?demo=1)** · [Explore chart types](https://www.graphcraft.app/) · [Run locally](#run-locally) · [Contribute](CONTRIBUTING.md)

![Dashboard editor showing a product growth dashboard with KPI cards, charts, and a data table](docs/dashboard-preview.png)

## Find the right chart with Graph Craft

Deciding how to show a trend, compare groups, or explain how parts make up a whole? [Graph Craft](https://www.graphcraft.app/) is a chart reference with visual examples and practical guidance on when to use each chart type. Browse the guide in [English](https://www.graphcraft.app/) or [Thai](https://www.graphcraft.app/th/), then try your choice in the dashboard builder.

## Try it

1. Open the demo to load the product growth dashboard.
2. Click a widget to edit it, or drag and resize widgets in Edit mode.
3. Open **Data** to import CSV or Excel data, then use **Export** to save the result.

The demo uses sample data. Imported data is processed in the browser.

## Run locally

Use Node.js 24, the version used in CI.

```sh
git clone https://github.com/tofsira/graphcraft-dashboard-builder.git
cd graphcraft-dashboard-builder
npm ci
npm run dev
```

Open the local URL printed by Vite. To use a specific port, run `npm run dev -- --port <port>` with an available port number.

Run `npm run build` to build the static site into `dist/`. Run `node scripts/check-data.ts` to check data import and parsing.

## Reuse the builder

Use this repository as a starting point for your own dashboard. The editor entry point is [src/App.tsx](src/App.tsx). To reuse it in an existing project, also bring over the modules under [src/dash](src/dash), the UI primitives under [src/components/ui](src/components/ui), the shared utility under [src/lib](src/lib), and the styles in [src/index.css](src/index.css). Use the dependencies in [package.json](package.json) and configure the `@/` alias to point to `src/`.

## Main libraries

| Library | What it does |
| --- | --- |
| [React](https://react.dev/) | Application UI |
| [shadcn/ui](https://ui.shadcn.com/) | UI components |
| [Recharts](https://recharts.org/) | Charts |
| [React Grid Layout](https://github.com/react-grid-layout/react-grid-layout) | Draggable and resizable widgets |

## License

[MIT](LICENSE). UI components and chart examples include code from [shadcn/ui](https://github.com/shadcn-ui/ui), also under MIT. Installed dependencies retain their own licenses.
