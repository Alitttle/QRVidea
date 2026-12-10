# Account content management

Apply `db/user-content.sql` to the configured cuplayer database before deploying the API and admin together. Schema synchronization is disabled in production.

All `/content` endpoints require the existing `x-auth-token` management token and return the standard `portResult` envelope. Ownership is derived from the token, never from request parameters.

| Method | Path | Request | Result |
| --- | --- | --- | --- |
| POST | `/content/upload` | `{name, mime, size}` | `{id, upload: {url, fields}}`; one-object upload grant, pending record |
| POST | `/content/:id/complete` | none | Owned record after storage size verification; retry is safe |
| POST | `/content/:id/cancel` | none | Cancel a pending upload and release its trial byte reservation; uploaded fragments retain the existing cleanup schedule |
| POST | `/content/link` | `{url}` | Active HTTP(S) link; same owner and normalized URL reuse one record |
| GET | `/content` | `page=1&keyword=&trash=0` | `{list, total}`, 25 per page; `trash=1` lists deleted content |
| POST | `/content/:id/delete` | none | Move owned active content to trash |
| POST | `/content/:id/restore` | none | Restore owned deleted content with the same ID and QR URL |
| POST | `/content/:id/purge` | none | Remove deleted content and its storage object permanently |
| GET | `/media/content/:id` | none | Public active content metadata only; no owner or storage credentials |
| GET | `/media/content/:id/open` | none | Redirect to the stored HTTP(S) URL for an active link, using the same public-access policy |
| GET | `/media/content/:id/source` | optional Range header | Proxy private storage; supports media ranges and attachment downloads |

Account upload completion removes the object from the anonymous seven-day cleanup queue. Deleted content cannot be accessed through the public content endpoints. The browser continues to recognize existing `v-` anonymous shares and old local share IDs. Historical anonymous or browser-only uploads have no verifiable account owner and cannot be automatically assigned to an account; re-upload those items to save them to content management.

Guest workspaces retain the existing per-file, total-byte and QR limits. In private or billing-disabled deployments, registered accounts can create content regardless of a historical trial record. Trial videos are checked with server-side ffprobe before publishing. Completed account files cannot be accessed through the anonymous share endpoint. Public account content checks the account's trial access policy. Purge releases the trial byte reservation after removing the storage object.

The admin content list merges account content with existing video, image, audio and PDF lists. Each source loads in batches of 25; Load more fetches the next batch, and loaded rows are deduplicated and ordered by upload time. Legacy video editing and material management remain available. Existing material deletion keeps its original lifecycle; the new content trash supports all five generator types and the existing video trash.

## Platform content review

`GET /super-manager/content-review/list` requires a platform super-admin `x-auth-token`. It reads completed, active records from the same `user_content` table as the owner list, including guest workspaces. Pending uploads and content moved to trash are excluded. The response uses `portResult` with `data: { page, pageSize, total, list }`.

- `page` defaults to 1. `pageSize` defaults to 20 and is capped at 100.
- `type` optionally filters `video`, `image`, `link`, `audio`, or `file`.
- `keyword` matches part of the content name or the exact content, account, or uploader ID.
- Rows include `id`, `name`, `type`, `accountId`, `accountName`, `accountType` (`trial`, `registered`, or `null` when missing), `createdAt`, `size`, and the saved `url` for link rows. Internal storage IDs and credentials are excluded.

The quick-create view uses the existing share page for media preview. The video review queue continues to use the [video review API](video-review-api.md). The platform list uses the existing content table and requires no additional migration.
