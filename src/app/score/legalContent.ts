// Content copied from existing CreditTrust policy pages for the score journey.
export type LegalSection = { title: string; body?: string; bullets?: string[] };
export type LegalDocument = {
  slug: string;
  eyebrow: string;
  title: string;
  intro: string;
  updatedAt: string;
  sections: LegalSection[];
};
export const legalDocuments: Record<'privacy' | 'refund' | 'terms', LegalDocument> = {
  privacy: {
    slug: 'privacy-policy',
    eyebrow: 'Privacy Policy',
    title: 'Privacy Policy',
    intro:
      'This Privacy Policy explains how CreditTrust collects, uses, protects, stores, and shares information when individuals, partners, admins, or website visitors use our financial health report and partner workflow platform.',
    updatedAt: '12 May 2026',
    sections: [
      {
        title: 'Legal Entity',
        body: 'CreditTrust is a brand/platform owned, operated, and managed by Fin Coopers Tech India Private Limited.',
      },
      {
        title: 'Information We Collect',
        body: 'We collect only the information required to provide financial health report services, partner services, payment processing, security controls, and customer support.',
        bullets: [
          'Identity and contact details such as name, mobile number, email address, date of birth, address, PIN code, PAN, gender, and consent confirmation.',
          'Transaction information such as order ID, payment ID, amount, payment status, invoice details, wallet ledger entries, refund status, and gateway response data.',
          'Report request information such as submitted form data, report status, generated report ID, normalized report insights, and raw provider response where required for audit and support.',
          'Technical information such as IP address, device/browser metadata, timestamps, session data, logs, fraud signals, and security events.',
        ],
      },
      {
        title: 'Why We Use Your Information',
        bullets: [
          'To verify the user, capture explicit consent, process payment, generate the requested financial health report, and show the result to the authorized user.',
          'To maintain legally and operationally required records for payment reconciliation, dispute handling, report audit, fraud prevention, and customer support.',
          'To operate partner accounts, wallet balances, invoices, agreements, notifications, and admin workflows.',
          'To detect unauthorized access, suspicious activity, misuse, duplicate attempts, chargeback risk, and policy violations.',
        ],
      },
      {
        title: 'Consent-Based Report Access',
        body: 'A financial health report must be requested only by the concerned individual or by an authorized partner with valid consent. When you submit details and provide consent, you authorize us to use and share the required information with authorized verification, payment, and report/data partners to process the requested report. We do not permit any user or partner to obtain, attempt to obtain, or store a report for another person without authorization.',
        bullets: [
          'Users must provide accurate personal details and consent before report processing.',
          'Partners must collect and retain valid customer authorization before initiating any report request.',
          'We may suspend, reject, or report accounts that attempt unauthorized report access.',
        ],
      },
      {
        title: 'Data Sharing',
        body: 'We do not sell personal data. Data may be shared only when required to deliver the service, comply with law, process payments, prevent fraud, or resolve support requests.',
        bullets: [
          'Payment gateway or banking partners receive payment-related information required to process and verify transactions.',
          'Report/data providers receive only the fields required to process an authorized report request.',
          'Technology vendors may process limited data under security and confidentiality obligations.',
          'Authorities, courts, regulators, or law enforcement may receive information when legally required.',
        ],
      },
      {
        title: 'Sensitive Data Protection',
        bullets: [
          'PAN, report request data, payment identifiers, and raw provider responses are treated as sensitive records.',
          'Admin access to sensitive records is restricted to operational need, audit, support, reconciliation, and compliance purposes.',
          'Public user interfaces should mask sensitive values wherever full display is not required.',
          'Production credentials, service keys, and payment secrets must never be exposed in frontend code.',
        ],
      },
      {
        title: 'Retention',
        body: 'We retain records for as long as needed for service delivery, payment reconciliation, legal compliance, audit, fraud prevention, dispute handling, and customer support. Retention periods may vary depending on the record type and legal requirements.',
      },
      {
        title: 'User Rights',
        bullets: [
          'You may request access, correction, support, or deletion review for your personal information subject to legal, contractual, payment, audit, and fraud-prevention retention requirements.',
          'You may withdraw future consent, but withdrawal may not affect reports already generated, payments already processed, or records required for compliance.',
          'We may verify identity before acting on any request involving sensitive financial or identity data.',
        ],
      },
      {
        title: 'Security',
        body: 'We use reasonable administrative, technical, and operational safeguards to protect customer data. No online system is risk-free, so users and partners must also protect their login credentials and avoid sharing OTPs, passwords, or report access with unauthorized persons.',
      },
      {
        title: 'Policy Updates',
        body: 'We may update this Privacy Policy from time to time. Continued use of the platform after an update means you accept the revised policy.',
      },
    ],
  },
  refund: {
    slug: 'refund-policy',
    eyebrow: 'Refund And Cancellation',
    title: 'Refund And Cancellation Policy',
    intro:
      'This policy explains when refunds, cancellations, duplicate payment reversals, partner wallet adjustments, and payment disputes may be accepted or rejected.',
    updatedAt: '12 May 2026',
    sections: [
      {
        title: 'Legal Entity',
        body: 'CreditTrust is a brand/platform owned, operated, and managed by Fin Coopers Tech India Private Limited.',
      },
      {
        title: 'Digital Service Nature',
        body: 'CreditTrust provides digital financial health report services and partner platform services. Once a report request is processed, data-provider costs, payment gateway charges, technical processing, and compliance logging may already be incurred.',
      },
      {
        title: 'B2C Financial Health Report Payments',
        bullets: [
          'A customer may request a refund if payment is deducted but the report request is not accepted by our system due to a technical failure.',
          'A refund may be considered if duplicate payment is made for the same mobile number, PAN, and report request within the same transaction window.',
          'No refund is normally available after the report has been generated, displayed, delivered, or made available for viewing, unless required by applicable law or a verified platform error.',
          'Incorrect details entered by the customer, unauthorized use by the customer, or refusal to complete required consent/verification after payment may not qualify for refund.',
        ],
      },
      {
        title: 'Partner Wallet, Invoice, And Credit Payments',
        bullets: [
          'Partner wallet recharge, invoice, or credit payments are business payments and are normally adjusted against wallet balance, invoices, or future usage.',
          'Refunds for partner payments are reviewed case by case based on unused balance, contractual terms, invoice status, reconciliation records, and any applicable taxes or gateway charges.',
          'If a partner account is suspended due to misuse, unauthorized report access, fraud, or policy violation, refund eligibility may be denied or adjusted against dues, losses, chargebacks, or investigation costs.',
        ],
      },
      {
        title: 'Refund Request Process',
        bullets: [
          'Raise a refund request at support@credittrust.in within 7 calendar days of payment.',
          'Include registered mobile number, email, payment/order ID, amount, date of payment, report request ID if available, and reason for refund.',
          'We may ask for additional verification before processing requests involving identity, PAN, payment, or report data.',
          'Approved refunds will be initiated to the original payment method wherever supported by the payment gateway.',
        ],
      },
      {
        title: 'Refund Timelines',
        body: 'Eligible refunds are normally reviewed within 3 to 5 business days. Once approved and initiated, the amount may take 5 to 10 business days to reflect in the original payment method depending on bank, card network, UPI provider, wallet, or payment gateway timelines.',
      },
      {
        title: 'Failed, Pending, Or Duplicate Transactions',
        bullets: [
          'If money is debited but payment status remains failed or pending, wait for bank/gateway reconciliation before raising a duplicate payment.',
          'If the gateway confirms failed status and no service was delivered, we will help initiate refund or closure based on the gateway record.',
          'Duplicate successful payments for the same service may be refunded or adjusted after verification.',
        ],
      },
      {
        title: 'Non-Refundable Cases',
        bullets: [
          'Report generated, delivered, displayed, or made available after successful payment.',
          'Customer entered wrong PAN, DOB, mobile number, address, or identity details.',
          'Customer or partner attempted unauthorized report access or violated consent requirements.',
          'Service could not be completed because the customer did not provide mandatory verification, consent, or required information.',
          'Payment disputes raised without providing requested verification documents or transaction details.',
        ],
      },
      {
        title: 'Chargebacks And Disputes',
        body: 'If a chargeback, bank dispute, or payment gateway dispute is raised, we may share transaction records, consent logs, access logs, report status, invoice data, and support communication with the payment gateway, bank, or relevant authority to resolve the matter.',
      },
      {
        title: 'Cancellation',
        body: 'Because the product is a digital report and workflow service, cancellation is possible only before payment or before processing starts. Once processing starts or the report is generated, cancellation may not be available.',
      },
    ],
  },
  terms: {
    slug: 'terms-and-conditions',
    eyebrow: 'Terms',
    title: 'Terms And Conditions',
    intro:
      'These Terms and Conditions govern access to the CreditTrust website, customer financial health report journey, partner portal, admin-supported workflows, payments, invoices, and related services.',
    updatedAt: '12 May 2026',
    sections: [
      {
        title: 'Legal Entity',
        body: 'CreditTrust is a brand/platform owned, operated, and managed by Fin Coopers Tech India Private Limited.',
      },
      {
        title: 'Acceptance Of Terms',
        body: 'By accessing the website, creating an account, submitting a report request, using the partner portal, making a payment, or using any platform service, you agree to these Terms and Conditions, Privacy Policy, Refund Policy, and Usage Policy.',
      },
      {
        title: 'Services',
        bullets: [
          'CreditTrust provides digital financial health report workflows for individuals.',
          'CreditTrust provides partner tools for approved partners, including wallet, invoices, report requests, report history, agreements, and customer master workflows.',
          'Services may depend on third-party payment gateways, data providers, banks, cloud infrastructure, communication providers, and verification systems.',
          'Availability of any service may depend on user eligibility, payment status, consent, provider response, account status, and compliance checks.',
        ],
      },
      {
        title: 'User Eligibility And Accuracy',
        bullets: [
          'You must provide true, accurate, current, and complete information.',
          'You must use your own mobile number, PAN, identity details, and payment method unless you are an authorized partner acting with valid customer consent.',
          'We may reject, hold, suspend, or review any request that appears incomplete, suspicious, unauthorized, or non-compliant.',
        ],
      },
      {
        title: 'Consent Requirement',
        body: 'Financial health report processing is consent-based. By submitting your details, verifying your mobile number, accepting consent, making payment, or asking an approved partner to process your request, you expressly authorize CreditTrust and its authorized service/data partners to use the submitted information to create, fetch, process, store, and display your financial health report for the requested purpose. A report request must not be initiated for any person without valid authorization. Unauthorized report access is strictly prohibited and may lead to account suspension, denial of refund, legal action, and reporting to relevant parties.',
      },
      {
        title: 'Credit Information And Consent Compliance',
        bullets: [
          'Where a financial health report uses credit information, the request must be made by the concerned individual or by an approved partner acting with clear authorization from that individual.',
          'You understand that your submitted identity, contact, PAN, address, payment, and consent details may be shared with authorized service providers, payment gateways, verification systems, and report/data providers only for processing the requested service, reconciliation, audit, dispute handling, fraud prevention, and compliance.',
          'You confirm that the information submitted by you is true and belongs to you, or that you are legally authorized to submit it on behalf of the concerned person.',
          'You agree that the report and related insights are generated based on data made available by third-party sources and providers, and errors or gaps in source data may need to be resolved with the relevant data source or institution.',
        ],
      },
      {
        title: 'Payments',
        bullets: [
          'Prices, taxes, gateway charges, wallet deductions, and invoice amounts may vary by service, partner plan, or commercial agreement.',
          'A transaction is treated as successful only after confirmation by our payment gateway, bank, or internal reconciliation process.',
          'We are not responsible for delays caused by banks, UPI providers, card networks, payment gateways, or incorrect payment details provided by the user.',
          'Refunds and cancellations are governed by our Refund and Cancellation Policy.',
        ],
      },
      {
        title: 'Partner Terms',
        bullets: [
          'Partners must complete onboarding, provide accurate business details, sign required agreements, and follow all platform policies.',
          'Partners are responsible for customer authorization, lawful use of reports, secure handling of data, staff access controls, and payment obligations.',
          'We may modify partner pricing, wallet rules, credit limits, report access, or account status based on commercial terms, risk, compliance, or misuse.',
        ],
      },
      {
        title: 'No Misuse Or Unauthorized Access',
        body: 'You must not misuse the platform, attempt unauthorized access, bypass security controls, abuse payments, scrape data, share credentials, submit false data, or use the service for unlawful, discriminatory, coercive, or fraudulent purposes.',
      },
      {
        title: 'Third-Party Services',
        body: 'Payment gateways, banks, report/data providers, hosting providers, communication providers, and analytics tools may have their own terms and privacy practices. We are not responsible for third-party failures, outages, declines, delays, or policy decisions outside our reasonable control.',
      },
      {
        title: 'Disclaimers',
        bullets: [
          'Reports and insights are informational and do not guarantee loan approval, credit approval, employment, financial benefit, or any specific decision by a bank, NBFC, lender, or institution.',
          'We do not provide legal, tax, investment, or regulated financial advice through the website unless explicitly stated in a separate written agreement.',
          'We do not guarantee that third-party data will always be complete, current, or error-free.',
        ],
      },
      {
        title: 'Limitation Of Liability',
        body: 'To the maximum extent permitted by law, our liability is limited to the amount paid for the specific disputed service giving rise to the claim. We are not liable for indirect, incidental, consequential, punitive, business, reputation, data, or opportunity losses.',
      },
      {
        title: 'Account Suspension Or Termination',
        body: 'We may suspend, restrict, or terminate access for policy violations, suspicious activity, non-payment, misuse, unauthorized report requests, legal risk, gateway risk, or security concerns.',
      },
      {
        title: 'Changes To Terms',
        body: 'We may update these Terms from time to time. Continued use of the platform after changes means you accept the revised Terms.',
      },
    ],
  },
};
