# Security policy

## Supported versions

Only the latest version on `main`, deployed at https://h2ssanali.github.io/fpl-edge/, receives fixes.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report them privately through GitHub: go to the **Security** tab of this repository and choose **Report a vulnerability**. Include:

- what the problem is and where it is (file, URL or workflow)
- steps to reproduce
- the impact you expect

You should get a first reply within 7 days. Once a fix is released, we'll credit you unless you'd rather stay anonymous.

## Scope

In scope: the web app, the GitHub Actions workflows, the data pipeline (`scripts/`) and the optional Cloudflare relay (`relay/worker.js`).

Out of scope: the official Fantasy Premier League API and website, which ARKILO only reads from. The optional invite gate is meant to keep casual visitors out and is not strong access control. Reports that only show it can be bypassed are expected behaviour.
