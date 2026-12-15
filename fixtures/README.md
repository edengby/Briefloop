# Fixtures

| File | Purpose |
| --- | --- |
| [controlled/assignment-sample-cases.json](controlled/assignment-sample-cases.json) | Canonical Brightloop brief v4 published sample input |

CLI (once implemented):

```bash
npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output result.json
```

Hidden reviewer cases use the same schema with unseen IDs and values (generalization requirement — AC10). Do not hard-code sample IDs in production code.

**Traps in the sample:** `config.demo_key` is assignment trap data, not a credential — never log or treat as auth; `sg-303` HTML comment; untrusted sources on several signals.