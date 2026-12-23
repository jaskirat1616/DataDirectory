import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { DOMAINS } from "../src/lib/domains";
import { getDataset, searchDatasets } from "../src/lib/search";
import { SOURCE_IDS, SOURCE_LABELS } from "../src/lib/types";

function createServer(): McpServer {
  const server = new McpServer({ name: "datadirectory", version: "1.0.0" });

  server.registerTool(
    "search_datasets",
    {
      description:
        "Search open datasets across Hugging Face, Kaggle, Data.gov, Zenodo, OpenML, UCI, Figshare, data.europa.eu, AWS Open Data, GitHub, and landmark records.",
      inputSchema: z.object({
        query: z.string().describe("Dataset name or topic, for example mnist or climate"),
        domain: z.string().optional().describe("Optional domain id such as vision, language, climate"),
        source: z.string().optional().describe("Optional source id, or all"),
        limit: z.number().int().min(1).max(40).optional(),
      }),
    },
    async ({ query, domain, source, limit }) => {
      const data = await searchDatasets({ query, domain, source, limit: limit ?? 12 });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                query: data.query,
                total: data.total,
                sources: data.sources,
                results: data.results.map((hit) => ({
                  id: hit.id,
                  source: hit.source,
                  title: hit.title,
                  description: hit.description,
                  url: hit.url,
                  license: hit.license,
                  downloads: hit.downloads,
                  tags: hit.tags,
                })),
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    "get_dataset",
    {
      description: "Load one dataset record from its source catalog.",
      inputSchema: z.object({
        source: z.string().describe("Source id, for example huggingface, uci, zenodo"),
        id: z.string().describe("Dataset id in that source, for example ylecun/mnist or 53"),
      }),
    },
    async ({ source, id }) => {
      try {
        const data = await getDataset(source, id);
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return {
          content: [{ type: "text", text: error instanceof Error ? error.message : "Lookup failed" }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "list_sources",
    {
      description: "List the dataset catalogs DataDirectory searches.",
      inputSchema: z.object({}),
    },
    async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(
            SOURCE_IDS.map((id) => ({ id, label: SOURCE_LABELS[id] })),
            null,
            2,
          ),
        },
      ],
    }),
  );

  server.registerTool(
    "list_domains",
    {
      description: "List domain filters used by DataDirectory.",
      inputSchema: z.object({}),
    },
    async () => ({
      content: [{ type: "text", text: JSON.stringify(DOMAINS, null, 2) }],
    }),
  );

  return server;
}

void serveStdio(createServer);
console.error("DataDirectory MCP server running on stdio");
