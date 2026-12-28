import type { Metadata } from 'next'
import { Navbar } from '@/components/layout/navbar'
import { Footer } from '@/components/layout/footer'

/**
 * Public privacy policy. Must stay reachable without logging in: Meta's
 * business verification, parents reading before sign-up, and the DPDP notice
 * all rely on it. Text comes from the founders' policy document
 * ("One Roof Pediatrics - Privacy Policy.docx"). Update EFFECTIVE_DATE
 * whenever the text changes.
 */
export const metadata: Metadata = {
  title: 'Privacy Policy | One Roof Pediatrics',
  description:
    'How One Roof Pediatrics collects, uses, shares and protects the personal data of parents, guardians and children.',
}

const EFFECTIVE_DATE = '27 December 2026'

const REGISTERED_OFFICE =
  'H.No. 11-20-6/1, Plot No. 5, Huda Residential Complex, near Eton Temple School, Saroornagar, Rangareddy District, Telangana 500035'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        {children}
      </div>
    </section>
  )
}

function Bullets({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  )
}

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar showBack backHref="/" backLabel="Home" />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-foreground">One Roof Pediatrics – Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Effective {EFFECTIVE_DATE}</p>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground sm:text-base">
          This policy explains how One Roof Pediatrics collects, uses, shares and protects the
          personal data of parents, guardians and children who use our website and teleconsultation
          services.
        </p>

        <Section title="1. Who we are">
          <p>
            One Roof Pediatrics Private Limited (“One Roof”, “we”, “us”) runs this website and the
            One Roof teleconsultation platform. Our registered office is at {REGISTERED_OFFICE}. We
            also have a registered branch office at GK Tropical Springs, Bengaluru, Karnataka. For
            the purposes of the Digital Personal Data Protection Act, 2023, One Roof is the Data
            Fiduciary for the personal data described here.
          </p>
        </Section>

        <Section title="2. Data we collect">
          <Bullets
            items={[
              'Parent or guardian details: name, phone number, email address, address, relationship to the child and identity details where needed.',
              'Child’s details: name, date of birth or age, sex and weight.',
              'Health information: symptoms, medical history, allergies, current medicines, test reports, scans, photos, prescriptions, consultation notes and any documents you upload.',
              'Payment information: transaction ID, amount and payment status. Card, UPI and bank details are collected and processed by our payment partner, Razorpay. We do not store full card details.',
              'Technical information: device type, browser, IP address, log-in times and how you use the website, collected to keep the service secure and working.',
              'Communications: messages, chatbot conversations, emails and feedback you send us.',
            ]}
          />
        </Section>

        <Section title="3. Why we use it">
          <p>We use personal data only to:</p>
          <Bullets
            items={[
              'Register your account and book consultations.',
              'Let the consulting doctor assess and treat your child, and issue prescriptions.',
              'Process payments and refunds.',
              'Send login codes, appointment confirmations, reminders and follow-up messages, by WhatsApp, email or in the app.',
              'Respond to questions and complaints.',
              'Keep the platform secure and prevent fraud.',
              'Meet our legal and regulatory duties.',
            ]}
          />
          <p>
            We do not sell personal data. We do not use children’s data for advertising, tracking or
            behavioural monitoring.
          </p>
        </Section>

        <Section title="4. Consent">
          <Bullets
            items={[
              'We process personal data on the basis of your consent, given when you register and before booking, and where the law otherwise allows.',
              'For a child under 18, only a parent or legal guardian may give consent.',
              'You may withdraw consent at any time by writing to the Grievance Officer. Withdrawal stops future processing but does not affect processing already done, or records we must keep by law.',
            ]}
          />
        </Section>

        <Section title="5. Who we share it with">
          <Bullets
            items={[
              'Consulting doctors: the doctor you book, and other One Roof doctors only where they are involved in your child’s care.',
              'Service providers: companies that host our website and data, run video consultations, process payments or send messages for us. They may use the data only to provide their service to us and must keep it confidential.',
              'Messaging: if you give us your phone number, we send you login codes and appointment messages on WhatsApp, which is run by Meta Platforms. Meta handles these messages under its own terms and privacy policy.',
              'Authorities: government or legal bodies, where the law or a court order requires.',
            ]}
          />
        </Section>

        <Section title="6. How long we keep it">
          <p>
            We keep consultation records and prescriptions for 3 years after your last consultation,
            or longer if the law requires, and other personal data only as long as needed for the
            purposes above. We then delete or anonymise it.
          </p>
        </Section>

        <Section title="7. How we protect it">
          <p>
            We use reasonable security measures, including encrypted connections, access controls,
            restricted staff access and confidentiality obligations for doctors and staff. No online
            system is completely secure. If a personal data breach occurs, we will inform affected
            users and the Data Protection Board of India as the law requires.
          </p>
        </Section>

        <Section title="8. Where data is stored">
          <p>
            Our application and database run on servers in Bengaluru, India. Files you upload, such
            as reports and prescriptions, are stored on Amazon Web Services in Mumbai, India.
            WhatsApp messages are handled by Meta and may be processed outside India.
          </p>
        </Section>

        <Section title="9. Your rights">
          <p>You may:</p>
          <Bullets
            items={[
              'Ask what personal data we hold about you and your child, and how it is used.',
              'Ask us to correct, complete or update it.',
              'Ask us to erase it, unless we must keep it by law.',
              'Withdraw your consent.',
              'Nominate another person to exercise these rights if you die or become unable to.',
              'Complain to our Grievance Officer and, if not resolved, to the Data Protection Board of India.',
            ]}
          />
        </Section>

        <Section title="10. Cookies">
          <p>Our website uses essential cookies to keep you logged in and the site working.</p>
        </Section>

        <Section title="11. Changes to this policy">
          <p>
            We may update this policy. The latest version, with its effective date, will always be on
            this page. We will tell registered users of important changes by email or WhatsApp.
          </p>
        </Section>

        <Section title="12. Grievance Officer">
          <p>
            For questions, requests or complaints about your personal data, contact:
          </p>
          <Bullets
            items={[
              'Name: Dr. Sumithra Sunderraj',
              <>
                Email:{' '}
                <a
                  href="mailto:drsumithrasunderraj@gmail.com"
                  className="text-primary underline underline-offset-2"
                >
                  drsumithrasunderraj@gmail.com
                </a>
              </>,
              'Phone: +91 72592 84075',
              `Address: One Roof Pediatrics Private Limited, ${REGISTERED_OFFICE}`,
              'Branch address: GK Tropical Springs, Bengaluru, Karnataka',
            ]}
          />
          <p>We will acknowledge your request within 48 hours and aim to resolve it within 30 days.</p>
        </Section>
      </main>
      <Footer />
    </div>
  )
}
