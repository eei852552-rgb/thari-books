# THARI BOOKS — Telegram book publishing

The public catalogue reads only books with `status = published` from the Supabase RPC `thari_public_book_catalog`. Draft books remain private and do not appear on the website.

## Add a book from the existing Telegram bot

1. Open the existing private chat with `@THARIBOOKS_StoreBot` as an enabled Admin.
2. Send the book PDF as a file. PDF files up to 50 MB are accepted.
3. In the next message, send:

   `/addbook 5000 | စာအုပ်အမည် | စာအုပ်အကြောင်းအရာ`

   Replace the price, title, and description with the correct book details. The original PDF is stored in the private book bucket and the book record is created as `draft`.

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
