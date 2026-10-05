import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline text-secondary"
    >
      {children}
    </a>
  );
}

export function PrivacyEnglish() {
  const sections: { id: string; title: string; content: ReactNode }[] = [
    {
      id: "ueberblick",
      title: "1. Overview",
      content: (
        <p>
          This notice explains, under Articles 13 and 14 of the General Data
          Protection Regulation (GDPR) and Germany’s Telecommunications Digital
          Services Data Protection Act (TDDDG), which personal data is processed
          when you visit <strong>ravesafe.app</strong>, for what purposes, on
          which legal bases and for how long.
        </p>
      ),
    },
    {
      id: "verantwortlicher",
      title: "2. Controller",
      content: (
        <>
          <p>The controller under the GDPR is:</p>
          <address className="not-italic border-l-2 border-secondary/60 bg-muted/20 p-3 text-foreground">
            <strong>RaveSafe</strong>
            <br />
            Justin Spoden
            <br />
            Ruiferstraße 5
            <br />
            52145 Herzogenrath
            <br />
            Deutschland
            <br />
            Email:{" "}
            <a
              href="mailto:Ravesafe.live@gmail.com"
              className="underline text-secondary"
            >
              Ravesafe.live@gmail.com
            </a>
          </address>
          <p>
            No data protection officer has been appointed because the statutory
            requirements do not apply. Contact the address above with privacy
            questions or to exercise your rights.
          </p>
        </>
      ),
    },
    {
      id: "hosting",
      title: "3. Hosting and server logs (Vercel)",
      content: (
        <>
          <p>
            The website and server functions are hosted by{" "}
            <strong>Vercel Inc.</strong> (USA). Server functions run in
            Frankfurt (EU); the website is delivered through Vercel’s worldwide
            network. For every page request, Vercel processes technically
            necessary connection data: IP address, date and time, requested
            address, referrer, browser and device type (user agent) and status
            codes. This data is needed to deliver the website, analyze errors
            and defend against attacks. Vercel retains these logs only briefly.
          </p>
          <p>
            <strong>Abuse prevention:</strong> Paid AI and voice endpoints and
            the statistics endpoint limit requests per visitor. A checksum
            derived from the IP address with a new daily salt is stored in our
            database with a daily counter. The IP address itself is not stored
            there. Counters are deleted after no more than two days.
          </p>
          <p>
            The legal basis is our legitimate interest in secure, stable
            operation (Article 6(1)(f) GDPR). Vercel acts as a processor
            (Article 28 GDPR) under its Data Processing Addendum. More:{" "}
            <Ext href="https://vercel.com/legal/privacy-policy">
              Vercel privacy policy
            </Ext>
            .
          </p>
        </>
      ),
    },
    {
      id: "statistik",
      title: "4. Audience statistics without cookies",
      content: (
        <>
          <p>
            We use our own visitor statistics to understand which content is
            used.
          </p>
          <ul>
            <li>
              <strong>Our own statistics:</strong> Each page view records the
              path without query parameters, the country derived from the IP
              address (country code only), the referring domain without its full
              address, a broad device class (phone, tablet or desktop; the user
              agent itself is not stored) and the time. Automated access such as
              bots and tests and our own visits are marked and excluded. We also
              count a few events without their content, such as using the
              immediate-help coach, sending a message to Marleen, checking a
              combination (risk level only, no substances), starting voice mode
              or installing the app. Message contents are not stored for
              statistics. To group visits within a day, our server derives an
              anonymous identifier from the IP address, user agent and a secret{" "}
              <strong>daily rotating</strong> key. This identifier cannot be
              traced back to you or linked across multiple days. Nothing is
              stored in or read from your browser for this purpose.
            </li>
          </ul>
          <p>
            The legal basis is our legitimate interest in data-minimizing
            analysis and improving the service (Article 6(1)(f) GDPR). As no
            information is stored on or read from your device, consent under
            Section 25 TDDDG is not required. Statistics are automatically
            deleted after 14 months. You may object at any time (Section 15).
          </p>
        </>
      ),
    },
    {
      id: "datenbank",
      title: "5. Database and content (Supabase)",
      content: (
        <>
          <p>
            Content such as texts, settings, substance updates and blog posts is
            stored in a database provided by <strong>Supabase Inc.</strong>,
            hosted in Frankfurt (EU). Your browser retrieves some public content
            directly from Supabase, transmitting your IP address to Supabase.
            The same database stores visitor statistics (Section 4),
            abuse-prevention counters (Section 3) and submitted experience
            reports (Section 10).
          </p>
          <p>
            The legal basis is Article 6(1)(f) GDPR (providing content).
            Supabase acts as a processor under Article 28 GDPR. More:{" "}
            <Ext href="https://supabase.com/privacy">
              Supabase privacy policy
            </Ext>
            .
          </p>
        </>
      ),
    },
    {
      id: "lokal",
      title: "6. Data stored only in your browser",
      content: (
        <>
          <p>
            Many features store data exclusively in your browser’s local storage
            (localStorage/sessionStorage). This data is <strong>not</strong>{" "}
            sent to us unless you choose to share it in an AI request (Section
            7):
          </p>
          <ul>
            <li>Substance-use log, statistics and tolerance reminders</li>
            <li>
              Your onboarding profile, safety plan, checklist and emergency card
            </li>
            <li>Marleen chat histories, only when you enable saving history</li>
            <li>
              Settings such as language, detail level, voice and seen notices,
              plus cached public content for offline use
            </li>
          </ul>
          <p>
            We use <strong>no cookies</strong> for advertising or analytics.
            Only the admin login stores technically necessary session data
            (Section 11). Local storage is necessary for the features you
            request (Section 25(2)(2) TDDDG). You can export or delete your data
            in{" "}
            <Link to="/settings" className="underline text-secondary">
              Settings
            </Link>
            , or remove the website’s data in your browser.
          </p>
        </>
      ),
    },
    {
      id: "ki",
      title: "7. Marleen AI chat and immediate-help coach",
      content: (
        <>
          <p>
            When you ask Marleen a question or use the immediate-help coach,
            your input, the current conversation history, chosen language and
            detail level, and the page context (for example the substances
            selected in the mix check) are sent to our server and then to an AI
            provider that generates the reply. Profile, log and safety-plan data
            is included only when you explicitly enable this in chat.
          </p>
          <ul>
            <li>
              <strong>Groq, Inc.</strong> (USA) processes requests using
              language models hosted there. More:{" "}
              <Ext href="https://groq.com/privacy-policy/">
                Groq privacy policy
              </Ext>
              .
            </li>
            <li>
              Only if Groq is unavailable and a fallback provider is configured
              may a request be forwarded to <strong>OpenAI</strong> (OpenAI
              Ireland Ltd. or OpenAI, L.L.C., USA) or a configured AI gateway
              provider. Currently only Groq is active.
            </li>
          </ul>
          <p>
            We do <strong>not</strong> store conversation contents on our
            servers. We log only which model replied and how many tokens were
            used. The AI provider’s privacy notice governs its storage. Please
            avoid entering names, addresses or other identifying details.
          </p>
          <p>
            Replies are <strong>AI-generated</strong>, may contain errors and do
            not replace medical advice. In an emergency: 112.
          </p>
          <p>
            The legal basis is providing the function you request (Article
            6(1)(b) GDPR) and, where your inputs contain health data, your
            explicit consent (Article 9(2)(a) GDPR; see Section 9).
          </p>
        </>
      ),
    },
    {
      id: "sprache",
      title: "8. Voice features",
      content: (
        <>
          <ul>
            <li>
              <strong>Voice input (dictation):</strong> Uses your browser’s
              speech recognition. Depending on the browser, recordings may be
              processed by the browser provider (for example Google for Google
              Chrome). We have no control over this; the browser provider’s
              terms apply. The microphone is used only with your permission.
            </li>
            <li>
              <strong>Read aloud:</strong> By default, your browser’s free voice
              runs locally on your device. If you choose a server voice or live
              voice mode, the text to be spoken is sent through our server to a
              configured voice provider, <strong>ElevenLabs</strong> (Eleven
              Labs Inc., USA), or <strong>OpenAI</strong> as a fallback. If none
              is configured, the app falls back to the browser voice.
            </li>
            <li>
              <strong>
                Voice conversation with Marleen (ElevenLabs voice agent):
              </strong>{" "}
              When you start this mode and it is configured, your voice is
              transmitted to ElevenLabs in real time, transcribed, answered and
              returned as speech. More:{" "}
              <Ext href="https://elevenlabs.io/privacy-policy">
                ElevenLabs privacy policy
              </Ext>
              .
            </li>
          </ul>
          <p>
            The legal basis is Article 6(1)(b) GDPR (the requested function)
            and, for health data, your explicit consent (Article 9(2)(a) GDPR).
          </p>
        </>
      ),
    },
    {
      id: "gesundheit",
      title: "9. Health data (Article 9 GDPR)",
      content: (
        <p>
          Information about substance use, medication, pre-existing conditions
          or how you feel is health data and receives special protection.
          RaveSafe is designed so that this data normally stays{" "}
          <strong>only in your browser</strong>. It leaves your device only when
          you actively use AI or voice features and provide such information or
          enable sharing your profile. Submitting it gives your explicit consent
          (Article 9(2)(a) GDPR). You may withdraw consent for future processing
          by disabling profile sharing or stopping use of AI features. This does
          not affect the lawfulness of processing before withdrawal.
        </p>
      ),
    },
    {
      id: "einsendungen",
      title: "10. Submitting experience reports",
      content: (
        <p>
          The experience submission form lets you send a report. We store its
          title, text, optional category, optional pseudonym and contact details
          only if you provide them for follow-up questions. Reports are reviewed
          before publication. At most the title, text, category and pseudonym
          are published; contact details are never published. The legal basis is
          your consent (Article 6(1)(a) GDPR and, if the report contains health
          data, Article 9(2)(a) GDPR), which you may withdraw at any time.
          Submissions and contact details are deleted when no longer needed for
          review and publication or when you withdraw consent.
        </p>
      ),
    },
    {
      id: "admin",
      title: "11. Admin access",
      content: (
        <p>
          A protected admin area is available for editors. Only signed-in
          editors have their email address, login data (through Supabase Auth or
          passkeys), session cookies and change logs processed. Visitors to
          public pages are not affected. Legal bases: Article 6(1)(b) and (f)
          GDPR.
        </p>
      ),
    },
    {
      id: "schriften",
      title: "12. Fonts, links and embedded content",
      content: (
        <p>
          Archivo and Manrope fonts are loaded{" "}
          <strong>from our own server</strong>; no connection to Google Fonts is
          made. No videos, maps or social-media plugins are embedded. Sources
          link to external websites such as PsychonautWiki, TripSit and EUDA.
          Data is sent to the relevant provider only when you click an external
          link.
        </p>
      ),
    },
    {
      id: "drittland",
      title: "13. Transfers outside the EU",
      content: (
        <p>
          Vercel, Supabase, Groq, ElevenLabs and OpenAI are also based in the
          USA. Where personal data is transferred outside the EU, this takes
          place under the European Commission’s adequacy decision for the
          EU–U.S. Data Privacy Framework when the provider is certified, and
          otherwise under EU Standard Contractual Clauses (Article 46(2)(c)
          GDPR).
        </p>
      ),
    },
    {
      id: "speicherdauer",
      title: "14. Retention periods",
      content: (
        <ul>
          <li>Vercel server logs: briefly, under Vercel’s retention rules</li>
          <li>Abuse-prevention counters: no more than two days</li>
          <li>
            Our visitor statistics: 14 months, followed by automatic deletion
          </li>
          <li>AI conversation contents: not stored by us</li>
          <li>
            Experience reports: until no longer needed or until you withdraw
            consent (Section 10)
          </li>
          <li>
            Data in your browser: until you delete it in Settings or clear
            website data
          </li>
        </ul>
      ),
    },
    {
      id: "rechte",
      title: "15. Your rights",
      content: (
        <>
          <p>You have the following rights against the controller:</p>
          <ul>
            <li>Access to stored personal data (Article 15 GDPR)</li>
            <li>Correction of inaccurate data (Article 16 GDPR)</li>
            <li>
              Erasure (Article 17 GDPR) and restriction of processing (Article
              18 GDPR)
            </li>
            <li>Data portability (Article 20 GDPR)</li>
            <li>
              <strong>Objection</strong> to processing based on legitimate
              interests (Article 21 GDPR)
            </li>
            <li>
              Withdrawal of consent for future processing (Article 7(3) GDPR)
            </li>
          </ul>
          <p>
            Because we do not maintain accounts and statistics contain no
            permanent identifiers, we generally cannot associate stored
            statistics with you. You can inspect, export and delete data in your
            browser at any time.
          </p>
        </>
      ),
    },
    {
      id: "beschwerde",
      title: "16. Complaints to a supervisory authority",
      content: (
        <>
          <p>
            You may complain to a data protection supervisory authority (Article
            77 GDPR), particularly in the member state where you live or work or
            where the alleged infringement occurred.
          </p>
          <p>
            A list of supervisory authorities in Germany is available from the{" "}
            <Ext href="https://www.bfdi.bund.de/DE/Service/Anschriften/Laender/Laender-node.html">
              Federal Commissioner for Data Protection and Freedom of
              Information
            </Ext>
            .
          </p>
        </>
      ),
    },
    {
      id: "sicherheit",
      title: "17. Data security",
      content: (
        <p>
          All connections are encrypted using HTTPS (TLS). The website enforces
          encrypted connections (HSTS) and uses a restrictive Content Security
          Policy. Database access is restricted by Row Level Security so
          visitors can read only public content and only admins can change
          content.
        </p>
      ),
    },
    {
      id: "aenderungen",
      title: "18. Changes",
      content: (
        <p>
          We update this notice when the website or applicable law changes. The
          version published here applies.
        </p>
      ),
    },
  ];
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 text-sm leading-relaxed text-muted-foreground space-y-10 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5">
      <header className="space-y-3">
        <span className="tag-label">Legal</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          Privacy notice
        </h1>
        <p>Updated: 30 September 2026</p>
        <p>
          RaveSafe works <strong>without an account</strong> and{" "}
          <strong>without tracking cookies</strong>. Your substance-use log,
          profile, safety plan, emergency card and chat histories are stored{" "}
          <strong>only in your browser</strong>. Data is sent to servers when
          you visit the site (hosting), for data-minimizing visitor statistics
          and when you use AI (Marleen and the immediate-help coach) or voice
          features. The sections below explain what goes where and when.
        </p>
      </header>
      <nav aria-label="Table of contents" className="border border-border p-4">
        <p className="section-label mb-2 text-foreground/70">Contents</p>
        <ol className="grid gap-1 sm:grid-cols-2">
          {sections.map(({ id, title }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="hover:text-foreground link-underline"
              >
                {title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map(({ id, title, content }) => (
        <section key={id} id={id} className="scroll-mt-24 space-y-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
          {content}
        </section>
      ))}
    </article>
  );
}
