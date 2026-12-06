# Startup data sourcing and evidence

## Current sample

The user prefers technology startups broadly. This snapshot contains 26 India-connected technology product companies and 39 founders across ten editorial sectors and seven cities. It includes six companies sourced through official company sites rather than the YC directory. Some are established bootstrapped/product scale-ups, explicitly described as such in their selection notes; none is silently labelled a tiny early-stage team. Specific personal role preferences are still unknown and belong in the user-profile step.

Eighteen companies are in Bengaluru; the other eight span Chennai, Coimbatore, Gurugram, Hyderabad, Kochi and Mumbai. The sample remains Bengaluru/AI weighted, but is broader than the original 20-company set. This is a technical-interest shortlist, not a verified list of current vacancies.

## Evidence model

Every company and founder retains source URLs, review dates and source notes. Additional sources state exactly what they support: identity, product, India presence, founder role or background. We reviewed official product pages for the original sample and added company/contact/founder sources for the expansion. Readable content is not treated as blanket factual verification. Product topics and selection reasons remain editorial fields.

Founder background is represented as 89 typed, individually sourced facts: education, employment, founded companies, research affiliations, projects and explicit interests. An internship, research affiliation, created product and employment are not interchangeable. Empty facts remain unknown. The older JSON lists in the database are derived compatibility projections; new matching logic must use typed facts and their relationship details.

India connection is explicit: an accelerator-listed location versus a documented India office. For example, Facilio's official contact page identifies New York as global HQ while listing Chennai and Bengaluru offices. We do not turn an Indian office into an Indian-HQ claim.

## Review holds and access limits

Kailash Labs' official site describes deployed robot stations while the YC entry describes specialised video models. Ressl's official site emphasises workflow teammates while the directory describes agent training. Redapto has conflicting CTO/CEO labels in its directory profile. These three records are retained with reasons and excluded from normal recommendation queries until reconciled. They are visible in inspection and quality reports.

CORE, Rowboat Labs and Solari had no readable or accessible official page content in this review. Their directory evidence remains available, and no company-site corroboration is claimed. Product corroboration is also withheld for the two conflicting product descriptions. The quality report exposes these gaps. Review dates record when the public page was inspected, not when every underlying fact last changed.

## How to inspect

Run `npm run data:quality` for source coverage, missing background, city/sector distributions and review holds. Run `npm run db:inspect` for actual database counts. `npm run db:studio` opens the visual browser at localhost:5555. Catalogue search is paginated and excludes review holds and source reviews older than 90 days by default; explicit inspection options can include them.

## Source register

| Company | India city | Founders sampled | Main source |
| --- | --- | --- | --- |
| SuperKalam | Bengaluru | Aseem Gupta, Vimal Singh Rathore | [Source](https://www.ycombinator.com/companies/superkalam) |
| DrDroid | Bengaluru | Siddarth Jain, Dipesh Mittal | [Source](https://www.ycombinator.com/companies/drdroid) |
| Clueso | Bengaluru | Prajwal Prakash, Neel Balar | [Source](https://www.ycombinator.com/companies/clueso) |
| Floworks | Bengaluru | Sudipta Biswas | [Source](https://www.ycombinator.com/companies/floworks) |
| SuperAPI | Bengaluru | Adithya Kavuluru | [Source](https://www.ycombinator.com/companies/superapi) |
| CORE | Bengaluru | Manoj Koncha, Manik Aggarwal | [Source](https://www.ycombinator.com/companies/heysol) |
| xPay | Bengaluru | Rakshit Bansal, Aniket Gupta | [Source](https://www.ycombinator.com/companies/xpay) |
| Yenmo | Bengaluru | Aryan Agarwal | [Source](https://www.ycombinator.com/companies/yenmo) |
| Infinity | Bengaluru | Sidharth Choraria, Sourav Choraria | [Source](https://www.ycombinator.com/companies/infinity) |
| Rowboat Labs | Bengaluru | Arjun Maheswaran | [Source](https://www.ycombinator.com/companies/rowboat-labs) |
| Paasa | Gurugram | Nitish Sahni | [Source](https://www.ycombinator.com/companies/paasa) |
| Bolna AI | Bengaluru | Prateek Sachan, Maitreya Wagh | [Source](https://www.ycombinator.com/companies/bolna-ai) |
| Frekil | Bengaluru | Shivesh Gupta, Nikhil Tiwari | [Source](https://www.ycombinator.com/companies/frekil) |
| Redapto | Bengaluru | Anirudh Pupneja | [Source](https://www.ycombinator.com/companies/redapto) |
| Cardboard | Bengaluru | Ishan Sharma, Saksham Aggarwal | [Source](https://www.ycombinator.com/companies/cardboard) |
| Lab0 | Bengaluru | Lakshya Gupta, Onkar Borade, Sujay Srivastava | [Source](https://www.ycombinator.com/companies/lab0) |
| Waybill | Bengaluru | Tushar Goyal, Rishi Laddha | [Source](https://www.ycombinator.com/companies/waybill) |
| Kailash Labs | Bengaluru | Shubham Sharma | [Source](https://www.ycombinator.com/companies/kailash-labs) |
| Ressl AI | Bengaluru | Abhishek E, Arushi Gandhi | [Source](https://www.ycombinator.com/companies/ressl-ai) |
| Solari AI | Mumbai | Sahil Sinha | [Source](https://www.ycombinator.com/companies/solari-ai) |
| Frappe | Mumbai | Rushabh Mehta | [Source](https://frappe.io/about) |
| Rocketlane | Chennai | Srikrishnan Ganesan | [Source](https://www.rocketlane.com/) |
| Keka | Hyderabad | Vijay Yalamanchili | [Source](https://www.keka.com/about-keka) |
| SurveySparrow | Kochi | Shihab Muhammed | [Source](https://surveysparrow.com/about-us/) |
| Facilio | Chennai | Prabhu Ramachandran | [Source](https://facilio.com/about/) |
| Kovai.co | Coimbatore | Saravana Kumar | [Source](https://www.kovai.co/our-story/) |

## Email evidence

Email research now has a separate evidence file and table. See [email-research.md](email-research.md) for the eight-contact sample, DNS-only checks, attribution limits and explicit cost assumptions. No real recipient has been emailed and no mailbox is verified.
