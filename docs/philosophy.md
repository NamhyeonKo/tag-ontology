# Philosophy

> **One index for people and AI to find the right book, not a snippet.**
>
> Instead of chunking and embedding document bodies, index only the **map** (concept tags, aliases, descriptions, and their hierarchy) so both humans and AI agents can **explore** the original documents intact.

## 1. The problem: RAG retrieves fragments, not structure

Traditional RAG splits documents into chunks and embeds every paragraph so a vector store can pull similar snippets in one shot. The moment you chunk a document, however, you lose the document-level gist and its relationships to other concepts. Most modern RAG patches (contextual prefixes, parent/child chunks, hierarchical summaries, entity graphs) exist to reconstruct the structure that chunking destroyed.

Agentic retrieval moves in the right direction—searching iteratively, refining queries, and opening full files—but still relies on blind similarity search or guessing exact keywords with `grep`.

## 2. The principle: a textbook's index and table of contents

People do not memorize every sentence of a textbook. They use the **index** at the back to find a concept, check the **table of contents** to see what a section covers, and open the full page only when it matches.

| Book | Tag Ontology | Role |
| --- | --- | --- |
| Back-of-book index | **Concept tags + Tag dictionary** | Maps concepts to documents; broader/narrower/related links replace *"see also"* |
| Table of contents | **Descriptions & headings** | Judge relevance before opening a full document |
| Pages | **Original Markdown & code** | Read intact—never chunked, never rewritten |
| Skimming the text | **Full-text search (`rg`, Obsidian Search)** | Always-available fallback for specific details not in the index |

Indexing only the map keeps the index small, deterministic, and human-readable text even as a vault or repository grows.

## 3. One shared map for humans and AI agents

The difference between a second brain and RAG is only **who builds and reads the index**. Because the tag dictionary is a plain JSON file with SKOS-style relations (`broader`, `related`, `aliases`, `facet`), **humans and AI agents share the exact same map**:

- **Humans** browse, edit, and visually explore concept hierarchies in [Obsidian](https://github.com/tag-ontology/obsidian-tag-ontology) and [VS Code](https://github.com/tag-ontology/vscode-tag-ontology).
- **AI agents** inspect the tag catalog, run deterministic set/hierarchy queries (including descendant roll-up and `AND`/`OR`/`NOT`), check candidate metadata, and open only the needed source files via [TOW (`tag-ontology-wiki`)](https://github.com/tag-ontology/tag-ontology-wiki).

## 4. Five principles

1. **Leave source documents untouched.** Indexing lives in metadata and the dictionary JSON (or `.tow/` overlay files when even frontmatter should not be touched).
2. **Deterministic engine for set and hierarchy logic.** Models suggest and choose tags; deterministic code decides which documents match.
3. **Humans own the vocabulary.** AI proposes tags and dictionary edits; humans review and approve them. Visual graph editing keeps vocabulary governance sustainable.
4. **Same query, same answer everywhere.** Obsidian, VS Code, the CLI, and agent skills all run on the shared [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) core.
5. **Coexist with full-text search.** The concept map is the primary exploration path; full-text search (`rg`, BM25, native search) remains the fallback for granular facts.
