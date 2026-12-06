# Mapped reference review

## Evidence and limits

Reviewed the public home page, FAQ and registration page during Step 2.

- https://mpped.com/
- https://mpped.com/faq
- https://mpped.com/register

This is a public-page review, not a completed signed-in product walkthrough. Public demonstrations and FAQ descriptions do not prove how every authenticated screen behaves.

The current FAQ states that account creation requires US residency and age 18+, and describes Pro access for product features. This differs from the assignment's description of free access. Do not misrepresent eligibility or claim access to screens we have not used. If eligible access becomes available, supplement this review before final submission.

## Observed public workflow

1. Upload a resume and answer background questions.
2. Review extracted facts, including education, experience, activities and interests.
3. View people ranked by relevance and common connections.
4. Inspect professional background, experience and education.
5. Review and edit an email while the person's background is visible alongside it.
6. Explicitly approve sending through a connected mailbox.
7. Track progress from initial outreach to a conversation.

The home page publicly illustrates steps 1-6. The FAQ describes pipeline tracking, draft review and manually recording Gmail replies.

## Patterns to adapt to our product

| Reference pattern | Our implementation plan |
| --- | --- |
| Resume and background facts | Editable manual profile first; CV parsing is an enhancement |
| Ranked bankers | Ranked Indian startup founders from our own sourced database |
| Shared connections | Supported skill, sector, education, experience or interest overlap |
| Professional detail panel | Founder background, company facts and evidence links |
| Personal email editor | Editable subject and body grounded in stored facts |
| Approved sending | Server-enforced self-only test recipient |
| Pipeline | Persistent outreach status and manually entered notes |

## Deliberate scope decisions

- Build an original interface; do not copy the reference's code or assets.
- Show unknown information honestly rather than inventing background or emails.
- Treat SMTP delivery and inbox replies as distinct states. We cannot claim automatic reply detection without implementing it.
- Calendar integration, billing, mass sending and automated follow-ups are not assignment requirements.
- Preserve source URLs and retrieval dates when collecting real startup records in Step 3.
