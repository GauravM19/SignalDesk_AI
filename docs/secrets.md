# Environment-file hygiene

Keep real API keys and deployment settings in private environment files or host
secret settings. Only empty/placeholder `.env.example` templates belong in Git.
This repository's API key example values must stay empty.

## Local checks before committing

From the repository root:

```powershell
git check-ignore --no-index .env
git ls-files -- .env
node scripts/check-secret-files.mjs
node --test scripts/secret-files.test.mjs
```

The first command should print `.env`; the second should print nothing. The Node
guard checks all tracked paths, including nested `.env.local`, `.env.production`
and case variants. It prints filenames only and never reads private file contents.
It exits unsuccessfully outside a Git checkout instead of claiming a clean result.

Git ignore rules help prevent accidental normal `git add` operations. They do not
untrack existing files, erase Git history or stop `git add -f`. If a private file
has already been tracked, remove that exact file from the index while preserving
the local copy, inspect the staged diff, and rotate any exposed credentials.
Do not assume deleting a file from the latest revision removes earlier exposure.

## Docker contexts

All three Compose build contexts (`frontend`, `node-ai`, `java-service`) exclude
dotenv files, Git metadata, local dependencies and generated build outputs.
Secrets should be passed at runtime, not copied into images. The frontend's broad
`COPY . .` is protected by its context's `.dockerignore`; `.gitignore` alone does
not filter Docker build context. Rebuild images after adopting these exclusions.

Tests check the required Docker ignore patterns, not an actual Docker image or
daemon. Docker build/image inspection remains a separate acceptance check.

## CI and limits

CI runs the environment-file tests and tracked-path guard before application jobs.
A force-added private environment file causes that check to fail, and dependent
build/test jobs are skipped. **CI runs after a push: it cannot prevent the first
exposure of a secret that was pushed.** Run the local guard before committing too.

This is a filename policy, not a general content/credential scanner. It cannot
detect a key pasted into TypeScript, screenshots, logs or an allowed example file.
Review every selected diff and use appropriate secret scanning for deployment.
Do not share `.env`, resolved Compose configuration, full container environment
inspection output or raw provider exceptions. Keep keys out of `NEXT_PUBLIC_*`.
