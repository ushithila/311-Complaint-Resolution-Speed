const QUESTION_TYPES = [
  {
    type: "How long will my complaint take?",
    example: "“There's no heat in my apartment building.”",
    result: "A typical time and a likely range",
  },
  {
    type: "I've already been waiting",
    example: "“I reported a broken streetlight 5 days ago and it's still out.”",
    result: "How much longer it should take, or whether it's taking longer than the City's official target time",
  },
  {
    type: "Compare past complaints",
    example: "“Which borough is slowest for noise complaints?”",
    result: "The fastest and slowest groups, with the typical time for each",
  },
  {
    type: "Compare two specific places or agencies",
    example: "“Which is faster, Brooklyn or Queens?”",
    result: "A side-by-side of just those two",
  },
  {
    type: "Compare recent complaints",
    example: "“Which borough was slowest in the last 3 months?”",
    result: "The same comparison, using only recent data",
  },
  {
    type: "Today's date or time",
    example: "“What day is it?”",
    result: "The current date and time",
  },
]

const FLOW_STEPS = [
  "You describe the issue",
  "The chat confirms the issue and place",
  "It asks for anything missing",
  "You get a typical time and range",
]

const TIPS = [
  {
    lead: "Name the problem specifically.",
    body: "“Loud music from a party next door” works better than “noise”.",
  },
  {
    lead: "Say what kind of place it is.",
    body: "For example, an apartment building, a house, the street or sidewalk, a park, or a business. The address itself is not needed.",
  },
  {
    lead: "Say how you submitted it, or plan to.",
    body: "Phone, online, mobile app or other.",
  },
  {
    lead: "Say how long it has been going on.",
    body: "For example, “I reported it 3 days ago.” The chat then tells you how much longer to expect, or whether your complaint is taking longer than the City's target time.",
  },
  {
    lead: "Ask about one issue at a time.",
    body: "Start a new conversation for a second issue.",
  },
  {
    lead: "Check the confirmation.",
    body: "If the chat gets the issue or place wrong, choose No and tell it what to fix, for example “It's on the street, not in my building.”",
  },
  {
    lead: "For comparisons, ask everything in one question.",
    body: "For example, “Which borough was slowest for illegal parking in the last 3 months?” or “Which is faster, Brooklyn or Queens?”",
  },
]

function Section({ title, children }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-navy">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-slate-700">{children}</div>
    </section>
  )
}

function ModelInsights() {
  return (
    <div className="flex-1 overflow-y-auto bg-surface">
      <div className="space-y-10 px-12 py-10">
        <header className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold text-navy">Model insights</h1>
          <p className="text-sm text-slate-500">How the chat works, what it's based on, and how to get the best estimate</p>
        </header>

        <Section title="How the chat works">
          <p>
            Our chat helps you understand how long NYC 311 complaints take to be resolved. It can estimate how
            long your complaint will likely take, and it can compare past complaints — for example which borough
            or time of day is fastest.
          </p>
          <p>
            Answers are based on past complaints, not live information. The chat can't see how busy City agencies
            are right now, seasonal surges, or anything about your exact address or borough. Think of an estimate
            as <strong>what usually happens for complaints like yours</strong>, not a guarantee.
          </p>

          <div className="rounded-md border border-slate-200 bg-white p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">How a typical conversation flows</p>
            <ol className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              {FLOW_STEPS.map((step, i) => (
                <li key={step} className="flex items-center gap-2">
                  <span className="rounded-md border border-slate-200 bg-surface px-3 py-1.5">{step}</span>
                  {i < FLOW_STEPS.length - 1 && <span className="text-slate-400">→</span>}
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-slate-500">
              If the chat isn't sure what you mean, it asks you to rephrase (and offers quick-pick categories after a
              couple of tries). If your question is a comparison instead of a single complaint, it skips straight to
              a comparison answer.
            </p>
          </div>
        </Section>

        <Section title="Questions the chat can answer">
          <p>You can ask two kinds of questions: how long your complaint will likely take, and how past complaints compare. </p>
          <p>Here are some examples</p>
          <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-semibold">Question type</th>
                  <th className="px-4 py-2 font-semibold">Example</th>
                  <th className="px-4 py-2 font-semibold">What you get</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {QUESTION_TYPES.map((row) => (
                  <tr key={row.type}>
                    <td className="px-4 py-3 align-top font-medium text-slate-700">{row.type}</td>
                    <td className="px-4 py-3 align-top text-slate-600">{row.example}</td>
                    <td className="px-4 py-3 align-top text-slate-600">{row.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            For emergencies, call 911. The chat only covers non-emergency 311 issues.
          </p>
        </Section>

        <Section title="How the prediction model works">
          <p>
            The model learned from about 3.8 million past 311 complaints that the City closed. It looks at details
            such as the type of issue, the type of place, how the complaint was submitted, and the time of day.
          </p>
          <p>
            The data comes from the City's public 311 Service Requests dataset and covers complaints created from
            September 21, 2025 to September 20, 2026.
          </p>
          <p><strong>The model.</strong> The estimate comes from a machine learning model (LightGBM) that finds patterns in how long similar complaints took.</p>
          <p><strong>The range.</strong> Along with a typical time, you get a low and a high value. About 8 in 10 similar complaints were resolved within that range.</p>
        </Section>

        <Section title="How accurate the predictions are">
          <p>
            For half of complaints, our typical time is within about 3.5 hours of how long they actually took. We
            checked this on about 750,000 recent complaints (July 3 to September 20, 2026) that the model had
            never seen.
          </p>
          <p>
            That's less than half the error of just using the City's official target time instead, checked on
            that same set of complaints.
          </p>
        </Section>

        <Section title="How to ask for the most accurate estimate">
          <p>
            The more clearly you describe the issue and the place, the closer the estimate will be. The type of
            issue matters most: similar-sounding issues can resolve on very different timelines.
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            {TIPS.map((tip) => (
              <li key={tip.lead}>
                <strong className="text-slate-800">{tip.lead}</strong> {tip.body}
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </div>
  )
}

export default ModelInsights
