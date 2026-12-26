# GitHub Issues Management Tools

This repository contains tools for managing and searching through all GitHub issues from the `haxtheweb/issues` repository.

## Quick Stats

- **Total Issues**: 3,552 (as of 2026-12-25)
- **Open Issues**: 67
- **Closed Issues**: 3,485
- **Issue Range**: #1 to #3570
- **Pace (closed vs opened)**: last 7 days 42 closed / 20 opened; last 30 days 190 closed / 164 opened; 2026 YTD 1,182 closed / 1,037 opened. See [reports/2026-12-25-issue-pace.md](reports/2026-12-25-issue-pace.md) for yearly and monthly trends, label breakdowns, and issue-level sourcing. Earlier snapshots: [reports/2026-11-30-issue-pace.md](reports/2026-11-30-issue-pace.md), [reports/2026-11-17-issue-pace.md](reports/2026-11-17-issue-pace.md).
- **Trend**: November 2026 is the strongest month on record (288 closed / 228 opened) and December to date is second for closes (148 closed / 129 opened). Open backlog fell from 85 on 2026-11-30 to 67, and the closure rate rose from 97.5% to 98.1%.

## Tools Available

### 1. `fetch_issues.sh` - Issue Data Fetcher

Downloads all GitHub issues and saves them locally for fast searching.

```bash
./fetch_issues.sh
```

**Features:**
- Fetches all issues (open and closed) with full text
- Saves data as JSON with complete metadata
- Creates human-readable summary
- Handles GitHub API limitations gracefully
- Creates symlink to latest data for easy access

**Output Files:**
- `issues_data/all_issues_TIMESTAMP.json` - Raw JSON data
- `issues_data/latest_issues.json` - Symlink to most recent data
- `issues_data/issues_summary_TIMESTAMP.md` - Human-readable summary

### 2. `query_issues.sh` - Issue Search Tool

Query and search through locally cached issues.

```bash
# Show statistics
./query_issues.sh stats

# Search by keyword
./query_issues.sh search "web component"

# Find specific issue
./query_issues.sh number 2422

# Filter by state
./query_issues.sh state open
./query_issues.sh state closed

# Filter by author
./query_issues.sh author btopro

# Show recent issues
./query_issues.sh recent 20

# List all labels
./query_issues.sh labels

# Filter by label
./query_issues.sh label bug
```

## Data Structure

Each issue contains:
- `number` - Issue number
- `title` - Issue title
- `body` - Full issue description/body text
- `state` - "OPEN" or "CLOSED"
- `author` - Author information
- `createdAt`/`updatedAt` - Timestamps
- `closedAt` - Close timestamp (null while open); used for the pace reports in `reports/`
- `labels` - Array of labels
- `assignees` - Array of assignees
- `url` - GitHub URL

## File Exclusions

The following files are gitignored to prevent accidentally committing large data files:
- `issues_data/` directory
- `*.issues.json` files
- `all_issues*.json` files
- `issue_cache*.json` files

## Usage Examples

### Finding Issues About Specific Topics
```bash
# Find accessibility issues
./query_issues.sh search "accessibility"

# Find HAXcms-related issues
./query_issues.sh label HAXcms

# Find recent bugs
./query_issues.sh label bug | head -20
```

### Research & Analysis
```bash
# Get overview of issue activity
./query_issues.sh stats

# See what specific author has worked on
./query_issues.sh author nikkimk

# Find open enhancement requests
./query_issues.sh label enhancement
```

### Keeping Data Current
Run the fetch script periodically to update your local cache:

```bash
# Update issue data
./fetch_issues.sh

# The script will create new timestamped files and update the symlink
```

## Performance Notes

- Initial fetch takes ~30-60 seconds for 3,400+ issues
- Local searches are nearly instantaneous
- All issue text is included for full-text search capabilities
- Data is stored efficiently as JSON for fast processing with `jq`

## Top Contributors

1. **btopro** - 2,898 issues (84.8%)
2. **nikkimk** - 75 issues
3. **Peter12G** - 58 issues
4. **WilliamMRose** - 43 issues
5. **rickhumphries** - 37 issues

## Most Common Labels

1. **HAX Lab ♎+🃏+🔥 > 💸** - 272 issues
2. **Features/Enhancements** - 254 issues
3. **API / Backend** - 206 issues
4. **UI / UX / Design System** - 189 issues
5. **HAX Core** - 178 issues
