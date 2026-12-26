#!/bin/bash

# Writes last month's issue pace report and opens a pull request with it.
# Run by .github/workflows/monthly-issue-pace.yml. Needs gh, jq, GH_TOKEN,
# GITHUB_REPOSITORY and BASE (the default branch).

set -euo pipefail

SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/stdout}"
API="repos/${GITHUB_REPOSITORY}"

report=$(node scripts/issue-pace.mjs --last-month)
date=$(basename "${report}" -issue-pace.md)
branch="stats/${date}-issue-pace"
title="[issues] ${date} pace report"

# a newer report (written by hand mid-month) must not be rolled back
newest=$(basename "$(find reports -name '*-issue-pace.md' | sort | tail -n 1)" -issue-pace.md)
if [[ "${newest}" > "${date}" ]]; then
    echo "A newer report (${newest}) is already here, so ${date} was not written." >> "${SUMMARY}"
    exit 0
fi

if [[ -z "$(git status --porcelain -- reports README_ISSUES.md)" ]]; then
    echo "The ${date} report is already up to date." >> "${SUMMARY}"
    exit 0
fi

# never overwrite a branch: someone may be working on it
if [[ "$(gh api "${API}/git/matching-refs/heads/${branch}" --jq 'length')" != "0" ]]; then
    echo "Branch ${branch} already exists. Merge or delete it, then run this again." >> "${SUMMARY}"
    exit 0
fi

blob() {
    jq -Rs '{content: ., encoding: "utf-8"}' "$1" | gh api "${API}/git/blobs" --input - --jq .sha
}

parent=$(git rev-parse HEAD)
report_sha=$(blob "${report}")
readme_sha=$(blob README_ISSUES.md)
tree=$(jq -n --arg base "$(git rev-parse 'HEAD^{tree}')" \
    --arg report "${report}" --arg report_sha "${report_sha}" --arg readme_sha "${readme_sha}" \
    '{base_tree: $base, tree: [
      {path: $report, mode: "100644", type: "blob", sha: $report_sha},
      {path: "README_ISSUES.md", mode: "100644", type: "blob", sha: $readme_sha}
    ]}' | gh api "${API}/git/trees" --input - --jq .sha)
# no author or committer: that is what makes GitHub sign the commit
commit=$(jq -n --arg message "issue data updated: ${date} pace report and stats" \
    --arg tree "${tree}" --arg parent "${parent}" \
    '{message: $message, tree: $tree, parents: [$parent]}' | gh api "${API}/git/commits" --input - --jq .sha)
gh api "${API}/git/refs" -f ref="refs/heads/${branch}" -f sha="${commit}" --silent

body=$(printf '%s\n\n%s\n\n%s\n' \
    "Monthly issue pace report, written by \`scripts/issue-pace.mjs\`. It touches \`${report}\` and the Quick Stats block of \`README_ISSUES.md\`." \
    "$(sed -n '/^## Headline pace/,/^## By year/p' "${report}" | sed '$d')" \
    "Opened by the monthly-issue-pace workflow. Nothing merges on its own.")

if url=$(gh api "${API}/pulls" -f title="${title}" -f head="${branch}" -f base="${BASE}" -f body="${body}" --jq .html_url); then
    echo "Opened ${url}" >> "${SUMMARY}"
else
    {
        echo "The report is on branch ${branch}, but the pull request could not be opened."
        echo "Open it here: https://github.com/${GITHUB_REPOSITORY}/compare/${BASE}...${branch}?expand=1"
        echo "To let this job open it, turn on \"Allow GitHub Actions to create and approve pull requests\" in Settings > Actions > General."
    } >> "${SUMMARY}"
    exit 1
fi
