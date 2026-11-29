# Physical acceptance test

Run this with isolated products and a test store or a clearly marked test stock area. Record the tester, device, network, printer model, browser and result for every step.

## Devices

| Device | Required check |
| --- | --- |
| Helper phone 1 | Install the PWA, allow microphone access, create and submit an order |
| Helper phone 2 | Submit a separate order while phone 1 is active |
| Helper phone 3 | Submit a third separate order and test reconnect after a network interruption |
| Billing desktop | Receive all orders, claim one, finalize it and reprint |
| Admin device | Confirm inventory, order and staff pages require the admin role |
| 80 mm printer | Print one stored invoice and check paper width, margins, clipping and readable totals |

## Voice checks

Record a Hindi, English and Hinglish order using the representative commands in the release brief. Include a fractional loose quantity, two package variants of one product, an ambiguous item, shop background noise and an unknown item. Confirm the transcript, match and quantity manually before applying each result. Record processing time and whether the staff member corrected it.

## Billing and printing

1. Record starting stock for an isolated SKU.
2. Create three orders from three helpers without sharing a draft.
3. Confirm they appear at the billing counter and claim one order.
4. Finalize once, verify the amount, invoice metadata and one sale movement.
5. Print to an 80 mm roll using the printer’s 80 mm paper setting. Check alignment, wrapping and readability.
6. Print the same stored invoice as A4. Check totals, tax treatment, header, footer and date.
7. Cancel a print dialog, reprint, and verify the stock and ledger did not change.
8. Change the isolated product’s price and confirm the completed invoice remains unchanged.

## Sign-off

Mark each device, voice sample and print check as pass, fail or needs follow-up. A physical test does not authorize changes to shop stock. Reconcile any test stock through the audited inventory workflow.
