# DataDirectory

Live site: [https://datadirectory.vercel.app](https://datadirectory.vercel.app)

Live search across open dataset catalogs. [DataCite](https://commons.datacite.org/) holds the largest set of dataset DOIs, about 80 million. [Hugging Face Datasets](https://huggingface.co/datasets) is the largest open machine-learning hub. [GBIF](https://www.gbif.org/) publishes biodiversity datasets and more than 3.9 billion occurrence records. DataDirectory also searches Kaggle, Data.gov, data.gov.uk, NASA Earthdata, Zenodo, OpenML, UCI, Figshare, data.europa.eu, the AWS Registry of Open Data, GitHub dataset repositories, Dryad, CERN Open Data, Open Canada, data.gov.au, NCBI GEO, PANGAEA, HDX, data.gouv.fr, NYC Open Data, data.gov.ie, OpenNeuro, World Bank, CDC, Chicago, Calgary, Edmonton, Los Angeles, Washington State, and New York State.

Occurrence records are observations inside GBIF datasets. They are not separate datasets. No public catalog contains every dataset on Earth.

The site indexes public metadata. It does not rehost dataset files.

Source: [https://github.com/jaskirat1616/DataDirectory](https://github.com/jaskirat1616/DataDirectory)

## Launch videos

- [DataDirectory Motion](launch/DataDirectory-Motion.mp4) runs 22.9 seconds and features the live interface, robot footage, joint traces, and solar observations.
- [Original launch video](launch/DataDirectory.mp4) runs 15 seconds and shows search, previews, and MCP.

Both videos are 1080p MP4 files. See the [footage and data credits](launch/DataDirectory-Motion-credits.txt) and [LeRobot dataset license](launch/Apache-2.0.txt).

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
| DataCite | Dataset DOIs from repositories worldwide |
| GBIF | Biodiversity datasets |
| data.gov.uk | UK government catalog |
| NASA Earthdata | Earth science collections |
| Dryad | Research datasets |
| CERN Open Data | Particle physics records |
| Open Canada | Canadian government catalog |
| data.gov.au | Australian government catalog |
| NCBI GEO | Gene expression series |
| PANGAEA | Earth science datasets |
| HDX | Humanitarian Data Exchange |
| data.gouv.fr | French open data |
| NYC Open Data | New York City datasets |
| data.gov.ie | Irish open data |
| OpenNeuro | Neuroimaging datasets |
| World Bank | DataBank collections and indicator definitions |
| CDC | Public health datasets |
| Chicago Open Data | Public datasets and sample records |
| Calgary Open Data | Public datasets and sample records |
| Edmonton Open Data | Public datasets and sample records |
| Los Angeles Open Data | Public datasets and sample records |
| Washington State | Public datasets and sample records |
| New York State | Public datasets and sample records |
| Landmark | Canonical datasets with official links |
