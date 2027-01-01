# THARI BOOKS — Telegram book publishing

The public catalogue reads only books with `status = published` from the Supabase RPC `thari_public_book_catalog`. Draft books remain private and do not appear on the website.

## Add a book from the existing Telegram bot

1. Open the existing private chat with `@THARIBOOKS_StoreBot` as an enabled Admin.
2. Send the original book PDF as a Telegram **File**. Files up to 20 MB are accepted.
3. The bot temporarily downloads the PDF and sends it to Gemini for document analysis. The bot suggests the title, author, language, page count, short catalogue description, visible chapter headings, and whether a cover appears in the PDF.
4. Review every suggestion against the original PDF. AI output is only an Admin aid; it is not trusted metadata and does not establish copyright ownership or publication rights.
5. Send the corrected details in this format:

   `/addbook 5000 | စာအုပ်အမည် | စာအုပ်အကြောင်းအရာ`

   Replace the price, title, and description with the verified details. The bot downloads the original PDF again from Telegram, stores it unchanged in the private `thari-books-private` bucket, and creates the book record as `draft`.

If Gemini is unavailable or cannot read the document, the PDF remains pending and Admin can enter the metadata manually. The original PDF is not rewritten. The temporary Gemini file is deleted after analysis where the API confirms deletion.

## Review and publish

- `/book_pending` — list up to 10 draft books.
- `/book_publish BOOK_UUID` — publish a selected draft after Admin review.

Publishing changes only the book's catalogue status. It does not enable sales, create an order, or expose the private PDF file. The website reads the public catalogue and will show the newly published book on its next refresh. Do not publish without the required approval.

## Add the original cover image

Send the cover image as a Telegram **File** (not as a compressed photo) with this caption:

`/bookcover BOOK_UUID`

Accepted formats: JPEG, PNG, WEBP, up to 5 MB. Cover files are stored in the dedicated public `thari-book-covers` bucket so the website can display them. The book PDF remains in the private `thari-books-private` bucket.

## Safety

- Use only the existing `@THARIBOOKS_StoreBot`.
- Only enabled Admins can upload books, upload covers, and publish drafts.
- Verify AI-suggested metadata against the original PDF before use.
- Do not share PDF storage paths or service-role keys with the website.
- The Sales Gate remains closed. No live order or payment test is part of this workflow.
