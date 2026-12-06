function Section({ title, children }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-navy">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-slate-700">{children}</div>
    </section>
  )
}

function DataSources() {
  return (
    <div className="flex-1 overflow-y-auto bg-surface">
      <div className="space-y-10 px-12 py-10">
        <header className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold text-navy">Data sources</h1>
          <p className="text-sm text-slate-500">Where the chat's data comes from, and how it's used</p>
        </header>

        <Section title="Overview">
          <p>
            Every estimate and comparison in the chat comes from public data published by the City of New York on{" "}
            <a
              href="https://opendata.cityofnewyork.us/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand underline hover:text-navy"
            >
              NYC Open Data
            </a>
            .
          </p>
          <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-semibold">Dataset</th>
                  <th className="px-4 py-2 font-semibold">What it contains</th>
                  <th className="px-4 py-2 font-semibold">How we use it</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 align-top font-medium text-slate-700">
                    <a
                      href="https://data.cityofnewyork.us/d/erm2-nwe9"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand underline hover:text-navy"
                    >
                      311 Service Requests from 2020 to Present
                    </a>
                  </td>
                  <td className="px-4 py-3 align-top text-slate-600">
                    Every 311 request: the type of issue, the agency, the type of place, how it was submitted, and when it was opened and closed
                  </td>
                  <td className="px-4 py-3 align-top text-slate-600">To train the model and to answer comparison questions</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 align-top font-medium text-slate-700">
                    <a
                      href="https://data.cityofnewyork.us/d/cs9t-e3x8"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand underline hover:text-navy"
                    >
                      311 Service Level Agreements
                    </a>
                  </td>
                  <td className="px-4 py-3 align-top text-slate-600">The City's official target time for each type of issue</td>
                  <td className="px-4 py-3 align-top text-slate-600">To tell you whether a complaint is taking longer than the City's target</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="What's included">
          <ul className="list-disc space-y-2 pl-5">
            <li>Complaints created from <strong>September 21, 2025</strong> to <strong>September 20, 2026</strong>, a full year, so every season is covered.</li>
            <li>Only complaints the City has closed.</li>
            <li>About <strong>3.8 million complaints</strong>, after removing records with no closed date or with a closed time earlier than the opened time.</li>
            <li>Similar categories were combined so the data is consistent. For example, noise from a home, a street or a business is counted as <em>“noise - general”</em>.</li>
          </ul>
          <p className="italic text-slate-500">The data is a one-time download, not a live feed. Complaints filed after September 20, 2026 are not included.</p>
        </Section>

        <Section title="How resolution time is measured">
          <p className="text-base"><strong className="text-navy">Resolution time</strong> is the time between when a complaint was opened and when the City closed it.</p>
          <p className="italic text-slate-500">A closed complaint does not always mean the problem was fixed: an agency may close a complaint after an inspection, or when it finds nothing it can act on.</p>
        </Section>

        <Section title="Your privacy">
          <ul className="list-disc space-y-2 pl-5">
            <li>The chat <strong>does not</strong> look up individual complaints, people or addresses. It only uses the public data above.</li>
            <li>Your messages are sent to <strong>Google Gemini</strong>, an AI model, so the chat can understand your question.</li>
            <li>If you sign in, your past conversations are saved to your account so you can come back to them.</li>
          </ul>
        </Section>

        <Section title="Terms of use">
          <p>
            The data is used under the{" "}
            <a
              href="https://opendata.cityofnewyork.us/overview/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand underline hover:text-navy"
            >
              NYC Open Data Terms of Use
            </a>
            .
          </p>
          <p className="text-center text-sm italic text-slate-400">This project is a student project at Hunter College and is not affiliated with NYC 311 or the City of New York.</p>
        </Section>
      </div>
    </div>
  )
}

export default DataSources
