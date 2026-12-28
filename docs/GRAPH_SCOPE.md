# Website knowledge graph

Use Graphify in the website checkout requested by the user. The active graph is an incremental index. Older material can remain in the base graph. Check a result's source path against the checkout before relying on it. Old graph totals, wiki articles, GraphML and query notes are dated snapshots.

## Refresh scope

- Use the installed Graphify skill and its incremental update procedure. Detect locally, compare the changed set to the scope below and preserve unrelated manifest entries. Back up the last graph before merging. Respect the shrink guard. Do not upload the checkout, read private intake packets or use paid inference for a local refresh.
- Include website implementation and tests in src, api, server, shared, the live import tools in data-format-v2/scripts, build and validation scripts, the local intake and review tools, root build configuration and active project instructions. Use the workflow directory to select current guides. Include the question intake and Apple design entry points.
- Skip bulk media, raw and generated question data, backups, archives, individual import jobs, copied examples, verification receipts, generated bundles, vendor material, historical plans and secrets. Never infer approval from a graph node. No local student records, credentials or private worksheet contents belong in graph exports.
- Refresh changed code structurally. For changed guides, extract supported concepts, explicit references and clearly marked inferences. Do not stamp omitted or partial documents as complete. Check changed paths, community labels, endpoint diagnostics, token accounting and a representative query. Review the diff in graphify-out before sharing. The graph directory contains tracked files.

## Start here

Open [interactive overview](../graphify-out/graph.html), [report](../graphify-out/GRAPH_REPORT.md) or [data](../graphify-out/graph.json). From the repository root try `graphify query "src_app_learning_learningprovider_learningprovider"` or `graphify query "src_app_utils_studentfeedback_studentfeedback"`. Short names such as LearningProvider and studentFeedback match both code and this guide. Use the full IDs to resolve them. Read the matching functions and tests in the [architecture map](ARCHITECTURE_ENCYCLOPEDIA.md). A graph query cannot show a student's real session, current production state or correctness of a medical key.
