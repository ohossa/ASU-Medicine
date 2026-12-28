# Retired implementation plan

The original audit prompt assumed a different checkout, pending refactors and disposable local changes. Its bulk staging, dependency removal and rollback instructions are retired. Git history preserves the original document.

Start with [AGENTS.md](AGENTS.md) and the [workflow directory](docs/AGENT_SKILLS_AND_MEMORY_PLAYBOOK.md). Verify the requested issue in this worktree, change only the affected files and test the result. Preserve existing changes and keep the work local unless publication is authorized.
