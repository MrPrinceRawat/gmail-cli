---
name: gmail
description: Read, send, and manage Gmail from the terminal. Use when the user wants to check inbox, read emails, compose/reply/forward messages, search, archive, star, trash, or manage labels.
argument-hint: [command] [args]
user-invocable: true
allowed-tools: Bash(node *), Bash(npx *)
---

# Gmail CLI

Manage Gmail directly from the terminal using gmail-cli.

## Setup

If not set up yet, run:
```bash
npx @mrprincerawat/gmail-cli setup
```

## Commands

Run commands with `npx @mrprincerawat/gmail-cli [command]`:

### Read
```bash
npx @mrprincerawat/gmail-cli inbox                    # List recent emails (interactive)
npx @mrprincerawat/gmail-cli inbox --json              # List as JSON (for parsing)
npx @mrprincerawat/gmail-cli inbox --limit 10          # Limit results
npx @mrprincerawat/gmail-cli read 1                    # Read first email
npx @mrprincerawat/gmail-cli search "from:john@test.com"  # Search
npx @mrprincerawat/gmail-cli labels                    # List labels
```

### Send
```bash
npx @mrprincerawat/gmail-cli compose user@example.com -s "Subject" -b "Body text"
npx @mrprincerawat/gmail-cli reply 1                   # Reply to email #1
npx @mrprincerawat/gmail-cli forward 1 user@example.com
```

### Manage
```bash
npx @mrprincerawat/gmail-cli archive 1
npx @mrprincerawat/gmail-cli star 1
npx @mrprincerawat/gmail-cli trash 1
```

## Task

$ARGUMENTS

1. Parse what the user wants to do with Gmail
2. Build the appropriate command
3. For reading/searching: use `--json` flag to get parseable output
4. For sending: always include `-s` (subject) and `-b` (body) flags
5. Execute the command and present results clearly
6. For compose: confirm recipient and subject before sending
7. NEVER send an email without the user explicitly confirming the content
