# Acceptance

v1 is done when all of these pass.

## Capture

- [ ] Log expense opens camera with no prior category screen
- [ ] AI populate then confirm; user can edit before save
- [ ] Save works offline
- [ ] Cloud failure still saves locally and shows backup pending
- [ ] Mandatory fields block Save; optional fields live under Additional information
- [ ] Entertainment requires a specific one-liner
- [ ] VAT fields hidden when business not registered; required when registered
- [ ] Comma and point decimals accepted
- [ ] Duplicate warning appears; user can still save
- [ ] Poor-photo warning appears; user can still save
- [ ] No-slip path marks evidence outstanding
- [ ] Second photo available only on paid
- [ ] Posted rows cannot be edited in place
- [ ] Change request stores field, old, new, why and applies

## Caps

- [ ] Free blocked from 2nd business, 2nd vehicle, 4th recurring, 6th asset
- [ ] Paid blocked at 4th active business and 4th vehicle
- [ ] Archived business does not count toward cap
- [ ] 21st free AI read in a month does not call the model; manual save still works
- [ ] 201st paid AI read in a month behaves the same unless purchased credits remain
- [ ] R50 pack adds 100 credits that persist up to 12 months
- [ ] Included credits reset on calendar month; purchased do not

## Travel

- [ ] No map SDK and no background location
- [ ] Nickname + registration display
- [ ] Trip reason rejects only-meeting / only-client
- [ ] Odometer photos count as AI reads when extracted

## Periods

- [ ] Mark sent seals the month
- [ ] New log dated in a sealed month is refused with locked copy
- [ ] Change request can still alter a sealed row

## Export

- [ ] Free Excel refuses periods outside this + last month and shows paywall
- [ ] Cover/disclaimer present
- [ ] Preview counts shown before generate
- [ ] Paid cancel flow requires pack download before cloud deletion timer

## Privacy / tone

- [ ] No ad SDK
- [ ] Disclaimer on signup and every export
- [ ] Privacy copy visible at signup, settings, and cloud upsell
- [ ] Light theme only
- [ ] No deductibility amounts or “you can claim” copy

## Wrong business

- [ ] Header shows active business
- [ ] Move to other business creates a change request and moves the row
