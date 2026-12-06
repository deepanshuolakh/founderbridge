# Founder-email research and cost methodology

## Working sample

`data/email-research.json` contains eight publicly listed business contacts: one explicitly attributed founder address, one founder-name match with unconfirmed ownership, and six shared company inboxes. These are research evidence, not a mailing list. Customer-support, event and care addresses retain their published purposes and are not automatically recommended for job outreach.

The individual DrDroid address is supported by a founder-authored [company blog article](https://notes.drdroid.io/using-connectors-with-dr-droid) and the [current official events page](https://drdroid.io/events). The Kailash address appears on the [company site](https://www.kailashlabs.com/) but owner attribution is only a name match; it remains explicitly unconfirmed. Shared founders/support inboxes are not attributed to individuals.

## Workflow

1. Establish company and founder identity using published company or founder sources.
2. Look for explicitly published business contact information on official team pages, founder-authored posts or business contact pages. Record the exact source, review date, attribution evidence and published purpose.
3. Keep inferred address patterns separate from published addresses. A name match alone does not confirm ownership. This sample contains no guessed addresses.
4. Validate syntax and the relationship between a candidate, its company and any named founder. Shared contacts cannot be assigned to a founder.
5. Check the domain's public DNS mail records. Cache repeated domains. Store the result, MX records, timestamp and error separately from discovery evidence.
6. Keep mailbox existence, catch-all behaviour and ownership confirmation distinct. No SMTP verification or real-recipient send was performed. No mailbox is marked verified.

The local checker recognises MX, null MX, no MX with possible implicit A/AAAA routing, NXDOMAIN and inconclusive DNS failures. A timeout must not become an invalid-address claim. This follows [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321) and [RFC 7505](https://www.rfc-editor.org/rfc/rfc7505).

## Reproduce

From the web directory:

```bash
npm run email:import
npm run email:inspect
npm run email:check-domains
npm run email:cost
```

Importing is offline. Domain checking requires DNS connectivity and sends only domain lookups: it neither connects to mail servers nor sends email. The timestamped public-domain sample is saved to `data/research/email-domain-checks.json`; results may change when rerun. The first run found MX records on all seven unique domains. That establishes mail-domain routing evidence, not eight working mailboxes.

The importer preserves checks when only discovery context changes, invalidates old checks when the actual address changes, and rejects older source snapshots. A composite database foreign key prevents attaching an address to a founder at a different company. Database checks stop these DNS-only records from being labelled verified mailboxes.

## Cost per 1,000 founders

This approach uses public-source manual research, open-source software and local DNS checks. There are no paid API fees in this implementation. That does not make labour, electricity, hardware or future hosting free.

Illustrative labour scenarios at an assumed ₹300/hour:

| Research time per founder | Hours for 1,000 founders | Labour cost | Incremental paid API fees |
| --- | --- | --- | --- |
| 2 minutes | 33.33 | ₹10,000 | ₹0 |
| 3 minutes | 50 | ₹15,000 | ₹0 |
| 5 minutes | 83.33 | ₹25,000 | ₹0 |

These are explicit planning assumptions, not measured research throughput or a vendor quote. Formula: founders × minutes per founder ÷ 60 × hourly rate. DNS checks scale with unique domains; this sample's eight addresses require seven domain checks.

This estimates processing 1,000 founder targets, not finding or verifying 1,000 mailboxes. The small manually selected sample cannot establish a general discovery rate. A statistically credible discovery-yield estimate and deliverability rate remain unmeasured. We do not present a cost per 1,000 verified addresses because none have been mailbox-verified.

## Remaining limits

Published contacts can become stale or be restricted to a specific purpose. Public visibility does not establish consent or job-outreach suitability. Accurate mailbox validation can be inconclusive because of catch-all domains, anti-enumeration behaviour and blocked probes. Any later provider integration must retain those limitations and respect the brief's free-tool constraint. All assignment sends must be restricted to the user's own test address.
