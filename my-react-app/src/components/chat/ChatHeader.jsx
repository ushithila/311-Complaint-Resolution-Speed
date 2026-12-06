function ChatHeader({ title = "New prediction", subtitle = "Describe a 311 complaint" }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

export default ChatHeader
