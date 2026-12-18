# Steward Console

A modern Vue 3 + TypeScript demo console for managing domain experts, ontology knowledge, data connectors, MCP servers, and agent tasks.

## Tech Stack

- Vue 3 + TypeScript
- Vite 6
- Pinia
- Vue Router
- lucide-vue-next

## Quickstart

Requirements:

- Node.js 20+ (Node.js 22 recommended)
- npm

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the URL printed above (by default `http://localhost:5180`).

> The demo runs with local mock data and requires no backend or network connection at runtime.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm install` | Install project dependencies |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and build a production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript type checking |

## Key Pages

- **Tasks** — Agent conversations with task metrics, connector/MCP `@` references, and Extract Concepts.
- **Domain Experts** — Interactive concept map, glossary panel, glossary table view, Briefing guide, and Schema Infering guide.
- **Connector Metadata** — Manage supported data connectors and visibility settings.
- **MCP Server** — Browse MCP servers, exposed APIs, and published status.
- **Task Templates** — Explore reusable agent workflow templates.

## Docker

Build the image locally:

```bash
docker build -t steward-console .
docker run --rm -p 8080:80 steward-console
```

Open `http://localhost:8080`.

The included GitHub Actions workflow publishes multi-architecture images to GitHub Container Registry (`ghcr.io`). You can run the workflow manually and specify a custom `image_tag` input.
