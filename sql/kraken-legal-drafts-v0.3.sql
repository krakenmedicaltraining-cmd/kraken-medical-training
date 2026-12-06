-- Review candidates only; do not publish.
insert into public.kraken_legal_policies(policy_key,version,body,created_by)
select v.policy_key,'draft-0.3',v.body,a.user_id from (values
('terms','Terms and conditions

Who we are

Connall Alexander Brown, trading as Kraken Medical Training, 8 Elms Drive, Maybole, KA19 8DT, United Kingdom. Contact: krakenmedicaltraining@gmail.com. Our services are intended for UK residents aged 18 or over.

Orders and access

Prices are in GBP; we are not currently VAT registered. The product description, total price, access requirements and applicable terms must be shown before purchase. Keep your account secure and do not share credentials. Individual course purchases provide ongoing access while the service and course remain available. We aim to give 30 days'' notice of planned withdrawal where reasonably possible, and will consider suitable alternatives or refunds where appropriate. Urgent safety or legal corrections may require earlier withdrawal. Your statutory rights remain unaffected.

Quality and liability

We will provide services with reasonable care and skill and digital content meeting applicable statutory standards. Nothing excludes liability for death or personal injury caused by negligence, fraud, or any liability or consumer right that cannot lawfully be excluded. You may bring proceedings in the courts available to you under applicable UK consumer law. Material changes will not retrospectively reduce agreed rights.'),
('privacy','Privacy notice

We process account identity and contact details, learning progress, assessments, certificates, bookings, purchases, subscription records, support messages and technical logs. The controller is Connall Alexander Brown, trading as Kraken Medical Training, 8 Elms Drive, Maybole, KA19 8DT, United Kingdom.

Purposes and lawful bases

Our proposed lawful bases are: contract for account and training delivery; legal obligation for required financial records; legitimate interests for proportionate security and support, subject to assessment; consent where required for optional tracking or marketing. Do not send identifiable patient information. Any accessibility or health information requires a separate lawful basis and appropriate special-category condition.

Recipients and retention

Our platform uses Supabase for accounts and learning records, Cloudflare for hosting and payment integration, Stripe for payments, Google for hosted resources and correspondence, itch.io for simulations, and Resend for transactional emails. Roles, actual disclosures, international transfer safeguards, retention periods and deletion procedures must be verified before this notice takes effect. Payment processing is handled by Stripe; confirm actual payment data flows before publication.

Marketing

We intend to send newsletters and training offers only to people who separately opt in. Marketing is optional and not a condition of purchase. You can unsubscribe using the link in each marketing email or by contacting us. Essential account and purchase messages are separate.

Proposed retention schedule (subject to operational approval)

Financial and order records: six years after the relevant accounting period, subject to statutory requirements. Account and learning records: while the account is active, with deletion or anonymisation within 90 days after closure unless retention is justified. Certificate verification records: six years after issue, subject to necessity review. Support correspondence: two years after closure. Security logs: 90 days unless needed for an investigation. Marketing records: until withdrawal or two years of inactivity; minimal suppression records retained as necessary to respect opt-outs. Backup deletion cycles and provider retention require verification. Legal holds and statutory obligations may override ordinary deletion periods.

Your rights

Depending on the circumstances, you may request access, correction, erasure, restriction, portability or object to processing, and withdraw consent. Contact krakenmedicaltraining@gmail.com. You may complain to the ICO (https://ico.org.uk/make-a-complaint/). Statutory response deadlines apply.'),
('refunds','Refunds and cancellation

For qualifying online consumer contracts, the usual cancellation period is 14 days from contract formation for services and intangible digital content. Digital content supplied early only loses that cancellation right when the legal conditions are met, including express consent and acknowledgement before supply. Services starting early follow separate rules: proportionate charges may apply only where legally permitted; full performance can end cancellation rights only when required conditions are met.

Faulty or misdescribed content and services remain subject to statutory remedies, including repair, replacement, repeat performance, price reduction or refund as applicable. We may also offer goodwill refunds. Eligible statutory refunds are processed within applicable legal deadlines, normally using the original payment method without a refund fee.

Cancellation request

Email krakenmedicaltraining@gmail.com with a clear cancellation statement. You may use this optional form: I give notice that I cancel my contract for [product/service], ordered on [date]. Name: [name]. Address: [address]. Date: [date]. Signature only if submitted on paper. Postal cancellation notices may be sent to Connall Alexander Brown, trading as Kraken Medical Training, 8 Elms Drive, Maybole, KA19 8DT, United Kingdom.'),
('membership','Membership terms

Membership is a rolling monthly subscription at the price displayed before checkout. It renews until cancelled. The included catalogue and any exclusions must be shown before purchase. Cancel through the learner dashboard or contact support if that fails. Ordinary cancellation stops the next renewal; access continues until the paid period ends. Statutory cooling-off, refund and cancellation rights take priority. Individually purchased products are separate from membership access.

We will communicate material changes and price changes in advance, with an opportunity to cancel before the change takes effect. We will comply with applicable subscription reminder, cooling-off and cancellation requirements. The current legal requirements and checkout implementation must be verified before launch.'),
('cookies','Cookies and browser storage

The platform uses browser storage for account sessions and may store preferences. Embedded simulations, payment pages and other third-party services may use additional technologies. The exact inventory, purposes, durations and providers are pending audit.

Strictly necessary storage may be used where legally exempt from consent. Optional technologies requiring consent must remain disabled until valid consent is obtained, with an equally accessible way to refuse or withdraw. Privacy preferences allow users to refuse optional analytics and embedded simulations and change their choices. The presence and configuration of analytics, third-party storage and the coverage of these controls must be verified before publication.'),
('medical','Medical education disclaimer

Training is educational, not individual diagnosis, treatment advice or a substitute for clinical supervision. In an emergency call 999. Follow current clinical guidance, local protocols, professional scope and appropriate supervision. Simulations are simplified representations and do not establish clinical competence alone.

Our initial catalogue issues Kraken Medical Training certificates of completion. These are not externally accredited qualifications or professional licences. Completion does not independently establish clinical competence. Report suspected clinical errors to support. Nothing in this disclaimer limits non-excludable legal liability.'),
('classroom','Classroom training terms

Booking details must specify date, venue, prerequisites, assessment requirements and price. Learners should follow safety instructions and request reasonable adjustments in advance where possible. Certification depends on the stated assessment and attendance requirements.

Subject to statutory rights, cancellations received at least seven days before training receive a full refund. Later cancellations and non-attendance are assessed individually against reasonable unavoidable losses, accounting for savings and replacement bookings. If Kraken cancels, offer a full refund or an alternative date by agreement. Statutory remedies remain available.'),
('copyright','Copyright and permitted use

Materials belong to their respective rights holders. Unless a product expressly grants wider rights, access is for personal education. Do not redistribute, resell or publicly reproduce protected materials without permission, except as permitted by law. Instructor licences must specify their permitted uses. Third-party and military materials require verified permission or another valid legal basis before commercial publication. Report rights concerns to support.'),
('complaints','Complaints procedure

Email krakenmedicaltraining@gmail.com with the issue, relevant order reference and desired resolution. We aim to respond within two working days and explain next steps. Clinical safety concerns should be identified clearly; do not include patient-identifiable information. If unresolved, request a further review. We will provide applicable dispute resolution information where required. Your statutory rights and access to courts remain unaffected.'),
('accessibility','Accessibility statement

We aim to make training accessible across devices and to provide reasonable adjustments where required. Contact support about barriers, alternative formats or classroom adjustments. We have not yet completed an accessibility audit and do not claim conformance with a specific WCAG level. Known barriers and remediation plans will be documented following testing.')
) v(policy_key,body) cross join (select user_id from public.admin_users order by user_id limit 1) a on conflict(policy_key,version) do nothing;
select policy_key,version,review_state from public.kraken_legal_policies where version='draft-0.3' order by policy_key;