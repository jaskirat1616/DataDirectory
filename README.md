# DataDirectory

Live site: [https://datadirectory.vercel.app](https://datadirectory.vercel.app)

Live search across open dataset catalogs. The largest hub is [Hugging Face Datasets](https://huggingface.co/datasets). DataDirectory also searches Kaggle, Data.gov, Zenodo, OpenML, UCI, Figshare, data.europa.eu, the AWS Registry of Open Data, and GitHub.

The site indexes public metadata. It does not rehost dataset files.

Source: [https://github.com/jaskirat1616/DataDirectory](https://github.com/jaskirat1616/DataDirectory)

## Run the site

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## MCP

```bash
npm run mcp
```

Grok:

```toml
[mcp_servers.datadirectory]
command = "npx"
args = ["tsx", "/absolute/path/to/DataDirectory/mcp/server.ts"]
enabled = true
```

Tools: `search_datasets`, `get_dataset`, `list_sources`, `list_domains`.

## API

- `GET /api/search?q=mnist&domain=vision&source=all`
- `GET /api/dataset?source=huggingface&id=ylecun/mnist`
- `GET /api/stats`

## Sources

| Source | What is searched |
| --- | --- |
| Hugging Face | Live dataset hub search |
| Kaggle | Public dataset list |
| Data.gov | US government catalog search |
| Zenodo | Dataset records |
| OpenML | Active dataset index |
| UCI | Machine Learning Repository |
| Figshare | Dataset articles |
| data.europa.eu | European open data |
| AWS Open Data | Registry entries |
| GitHub | Repositories that publish datasets |
| Landmark | Canonical datasets with official links |
