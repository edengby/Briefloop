# Fresh install (P1-004)

**NOT EXECUTED** for this sign-off package.

Planned steps (not run here):

1. Commit remediation SHA.
2. `docker compose -f docker-compose.yml -f docker-compose.qa.yml` with **new** project name and volume.
3. Clone clean tree at commit SHA; run documented QA command chain.
4. Record image digests and `git status`.