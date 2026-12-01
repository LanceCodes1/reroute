Ship the current branch:
1. Run npx vitest run, npx tsc --noEmit, npm run lint, npm run build. Stop if any of them fails.
2. Draft the prompt-log entry from `git log main..HEAD` and the spec's Definition of Done. Leave a "Verified (Lance):" section with TODO lines for me to fill in.
3. Show me the entry. After my OK, commit "Log <task>" and push.
4. Open a PR with gh (title "<TASK>: <name>"; body = what it adds, known limitations, checks, preview link). Don't merge.
