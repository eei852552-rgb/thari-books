# THARI BOOKS — Telegram book publishing

The public catalogue reads only books with `status = published` from the Supabase RPC `thari_public_book_catalog`. Draft books remain private and do not appear on the website.

## Add a book from the existing Telegram bot

1. Open the existing private chat with `@THARIBOOKS_StoreBot` as an enabled Admin.
2. Send the book PDF as a file. PDF files up to 20 MB are accepted.
3. The bot temporarily stores the upload reference and asks the configured Gemini document model to read the PDF, including visual/scanned pages when supported. It suggests the title, author, language, page count, short catalogue description, and visible chapter headings.
4. Review the extracted suggestions. They are not trusted as facts until Admin checks them against the original PDF. Then send:

   `/addbook 5000 | စာအုပ်အမည် | စာအုပ်အကြောင်းအရာ`

   Replace the price and correct any inaccurate or missing metadata. The original PDF is downloaded again from Telegram, stored unchanged in the private book bucket, and the book record is created as `draft`.

If Gemini analysis is unavailable or cannot read a page, the PDF remains pending and the bot asks Admin to enter the metadata manually. AI never publishes a book or changes its PDF.

## Review and publish

- `/book_pending` — list up to 10 draft books.
- `/book_publish BOOK_UUID` — publish a selected draft after Admin review.

Publishing changes only the book's catalogue status. It does not enable sales, create an order, or expose the private PDF file. The website reads the public catalogue and will show the newly published book on its next refresh.

## Add the original cover image

Send the cover image as a Telegram **File** (not as a compressed photo) with this caption:

`/bookcover BOOK_UUID`

Accepted formats: JPEG, PNG, WEBP, up to 5 MB. Cover files are stored in the dedicated public `thari-book-covers` bucket so the website can display them. The book PDF remains in the private `thari-books-private` bucket.

## Safety

- Use only the existing `@THARIBOOKS_StoreBot`.
- Only enabled Admins can upload books, upload covers, and publish drafts.
- Do not share PDF storage paths or service-role keys with the website.
- The Sales Gate remains closed. No live order or payment test is part of this workflow.
