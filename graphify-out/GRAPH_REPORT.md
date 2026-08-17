# Graph Report - FrontEnd  (2026-08-09)

## Corpus Check
- 14 files · ~2,494 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 27 nodes · 14 edges · 1 communities detected
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]

## God Nodes (most connected - your core abstractions)
1. `useTickerData()` - 2 edges
2. `DashboardPage()` - 2 edges

## Surprising Connections (you probably didn't know these)
- `DashboardPage()` --calls--> `useTickerData()`  [INFERRED]
  src\pages\DashboardPage.jsx → src\hooks\useTickerData.js

## Communities

### Community 0 - "Community 0"
Cohesion: 0.5
Nodes (2): useTickerData(), DashboardPage()

## Knowledge Gaps
- **Thin community `Community 0`** (4 nodes): `useTickerData()`, `DashboardPage()`, `useTickerData.js`, `DashboardPage.jsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Not enough signal to generate questions. This usually means the corpus has no AMBIGUOUS edges, no bridge nodes, no INFERRED relationships, and all communities are tightly cohesive. Add more files or run with --mode deep to extract richer edges._