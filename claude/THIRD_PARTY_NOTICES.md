# Third-party notices

SnapDAG for Claude is released under the MIT License (see `LICENSE` at the repository root).

`dist/server.mjs` bundles the following packages. Their license texts are in each package as published on npm.

| Package | Version | License |
|---|---|---|
| @modelcontextprotocol/sdk | 1.32.2 | MIT |
| ajv | 8.20.0 | MIT |
| ajv-formats | 3.0.1 | MIT |
| fast-deep-equal | 3.1.3 | MIT |
| fast-uri | 3.1.9 | BSD-3-Clause |
| json-schema-traverse | 1.0.0 | MIT |
| zod | 3.25.76 | MIT |
| zod-to-json-schema | 3.25.2 | ISC |

`skills/snapdag/app/index.html` loads Mermaid from cdn.jsdelivr.net at run time to draw diagrams; it is not bundled.
