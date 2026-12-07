import { useState, useRef, useEffect } from 'react'
import ChatPanel from './components/chat/ChatPanel'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import SignIn from './components/SignIn'
import ModelInsights from './components/ModelInsights'
import DataSources from './components/DataSources'
import CreateAccount from './components/CreateAccount'
import { sendMessage, getPrediction } from './api'
import { conversationsApi } from './conversationsApi'

function App() {
  const [activeTab, setActiveTab] = useState('Prediction chat')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [query, setQuery] = useState(null)
  const [pendingField, setPendingField] = useState(null)
  const [confirmed, setConfirmed] = useState(false)
  const [failedAttempts, setFailedAttempts] = useState(0)
  const [authView, setAuthView] = useState("signin")   // "signin" | "create"
  const [user, setUser] = useState(null)   // null = not chosen yet, { guest: true } or { id, username, email }

  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const activeIdRef = useRef(null)   // ref copy so persist() never sees a stale id
  const dirty = useRef(false)        // true only after the user sends something
  const chatVersion = useRef(0)      // bumped whenever the chat is reset/switched so late replies are ignored

  function setActive(id) {
    activeIdRef.current = id
    setActiveId(id)
  }

  function handleNew() {
    chatVersion.current += 1
    dirty.current = false
    setActive(null)
    setMessages([])
    setLoading(false)
    setError("")
    setQuery(null)
    setPendingField(null)
    setConfirmed(false)
    setFailedAttempts(0)
  }

  // Load the sidebar list when a user signs in (clear it on sign-out / guest)
  useEffect(() => {
    if (!user?.id) {
      setConversations([])
      return
    }
    conversationsApi.list(user.id).then(setConversations).catch(() => {})
  }, [user])

  // Save the current conversation (best-effort)
  async function persist() {
    const version = chatVersion.current
    const title = (messages.find((m) => m.role === "user")?.text ?? "New prediction").slice(0, 40)
    const body = {
      title,
      messages,
      state: { query, pending_field: pendingField, confirmed, failed_attempts: failedAttempts },
    }
    try {
      if (activeIdRef.current) {
        await conversationsApi.save(user.id, activeIdRef.current, body)
      } else {
        const { id } = await conversationsApi.create(user.id, body)
        if (version === chatVersion.current) setActive(id) // skip if the user already moved on
      }
      setConversations(await conversationsApi.list(user.id))
    } catch {
      // saving is best-effort; don't interrupt the chat
    }
  }

  // Runs when an exchange finishes (loading flips back to false)
  useEffect(() => {
    if (loading || !dirty.current || !user?.id || messages.length === 0) return
    dirty.current = false
    persist()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading])

  // Open a saved conversation
  async function handleSelect(id) {
    if (id === activeIdRef.current || !user?.id) return
    const version = ++chatVersion.current   // also cancels any in-flight request
    dirty.current = false
    setLoading(false)
    setError("")
    try {
      const convo = await conversationsApi.get(user.id, id)
      if (version !== chatVersion.current) return
      const s = convo.state ?? {}
      setActive(id)
      setMessages(convo.messages)
      setQuery(s.query ?? null)
      setPendingField(s.pending_field ?? null)
      setConfirmed(s.confirmed ?? false)
      setFailedAttempts(s.failed_attempts ?? 0)
    } catch {
      setError("Could not open that conversation.")
    }
  }

  // text = what the backend receives, display = what the user sees in chat
  async function handleSend(text, display = text) {
    const version = chatVersion.current
    dirty.current = true
    setMessages((m) => [
      ...m.map((x) => (x.type === "form" ? { ...x, answered: true } : x)),
      { role: "user", text: display },
    ])
    setLoading(true)
    setError("")

    try {
      const result = await sendMessage(text, query, pendingField, confirmed, failedAttempts)
      if (version !== chatVersion.current) return
      setFailedAttempts(0)

      if (result.status === "needs_clarification") {
        setQuery(result.query)
        setPendingField(result.pending_field)
        setConfirmed(result.confirmed)

        const options = (result.options ?? []).map((o) =>
          typeof o === "string" ? { value: o, label: o } : o
        )

        setMessages((m) => [
          ...m,
          options.length > 0
            ? {
                role: "assistant",
                type: "form",
                question: result.message,
                helper:
                  result.pending_field === "confirmation"
                    ? "Choose Yes, or type what needs to change below."
                    : "Select one option, then submit to continue.",
                options,
              }
            : { role: "assistant", text: result.message },
        ])
        return
      }

      if (result.status === "comparison") {
        setMessages((m) => [...m, { role: "assistant", text: result.message }])
        return
      }

      if (result.status === "ready") {
        const prediction = await getPrediction(result.query)
        if (version !== chatVersion.current) return
        setMessages((m) => [
          ...m,
          { role: "assistant", type: "prediction", text: `Estimated resolution time: ${prediction.estimate}` },
        ])
        setQuery(null)
        setPendingField(null)
        setConfirmed(false)
      }
    } catch (err) {
      if (version !== chatVersion.current) return
      const detail = err.detail
      if (err.status === 422 && detail?.failed_attempts != null) {
        setFailedAttempts(detail.failed_attempts)
        setMessages((m) => [
          ...m,
          detail.options?.length
            ? {
                role: "assistant",
                type: "form",
                question: detail.message,
                helper: "Select one option, or describe the issue in your own words.",
                options: detail.options,
              }
            : { role: "assistant", text: detail.message },
        ])
      } else {
        setError(err.message)
      }
    } finally {
      if (version === chatVersion.current) setLoading(false)
    }
  }

  return (
    <div className="flex h-screen flex-col">
      <Header
        signedIn={user && !user.guest}
        onSignIn={() => setUser(null)}
        onSignOut={() => setUser(null)}
        name={user?.username}
        initials={
          user?.username
            ? user.username.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
            : undefined
        }
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />
      {user === null ? (
        authView === "signin" ? (
          <SignIn
            onSignIn={setUser}
            onGuest={() => setUser({ guest: true })}
            onCreateAccount={() => setAuthView("create")}
          />
        ) : (
          <CreateAccount
            onCreate={setUser}
            onSignIn={() => setAuthView("signin")}
          />
        )
      ) : activeTab === 'Model insights' ? (
        <ModelInsights />
      ) : activeTab === 'Data sources' ? (
        <DataSources />
      ) : (
        <main className="flex min-h-0 flex-1">
          <Sidebar
            conversations={conversations}
            activeId={activeId}
            onSelect={handleSelect}
            onNew={handleNew}
          />
          <ChatPanel
            messages={messages}
            loading={loading}
            error={error}
            onSend={handleSend}
            onFormSubmit={(option) => {
              const lastMsg = messages[messages.length - 1]
              if (lastMsg?.type !== "form" || lastMsg.answered) return
              handleSend(option.value, option.label)
            }}
          />
        </main>
      )}
    </div>
  )
}

export default App