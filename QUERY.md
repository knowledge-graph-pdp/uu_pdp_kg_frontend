# Query console

Run backend on port 8000 and `npm run dev` for frontend. Open `/#/query`.
Editor supports SELECT and ASK, Ctrl/Cmd+Enter, five examples, RDF typed values and links to Explore. Examples do not execute until Run is selected. Edited queries require confirmation before replacement.

Limits: 20,000 characters, 200 returned rows, 10-second backend worker deadline and 15-second browser timeout. Queries use the local main and concept graphs. Updates, SERVICE and FROM are rejected. A busy backend returns a retry message.

Manual checks: execute five examples, ASK false, empty SELECT, malformed query, forbidden query, click an entity URI, edit after running (result retains executed query), keyboard shortcut, navigate during request, and narrow screen/table overflow.
