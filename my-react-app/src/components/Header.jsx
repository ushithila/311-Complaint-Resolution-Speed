import { useState } from "react";
import { ChevronDown } from "lucide-react";

const NAV = ["Prediction chat", "Model insights", "Data sources"];

function Header( { signedIn, onSignIn, onSignOut, name, activeTab = "Prediction chat", onTabChange, initials = "JD" } ) {
    const [menuOpen, setMenuOpen] = useState(false);
    return (
        <header className="flex items-center justify-between bg-navy px-6 py-3 text-white">
            <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-md bg-brand text-sm font-bold">NYC</div>
                <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-blue-200">Office of Civic Analytics</p>
                <h1 className="text-lg font-semibold leading-tight">311 Resolution Predictor</h1>
                </div>
            </div>

            <nav className="flex items-center gap-6 text-sm">
                {NAV.map((tab) => (
                <button
                    key={tab}
                    onClick={() => onTabChange?.(tab)}
                    aria-current={tab === activeTab ? "page" : undefined}
                    className={tab === activeTab ? "font-semibold text-white" : "text-blue-200 hover:text-white"}
                >
                    {tab}
                </button>
                ))}

                <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Model online
                </span>

                {signedIn ? (
                <div className="relative">
                    <button
                        aria-label="Account menu"
                        onClick={() => setMenuOpen((o) => !o)}
                        className="flex items-center gap-1"
                    >
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-cyan-500 text-xs font-semibold">{initials}</span>
                        <ChevronDown size={14} />
                    </button>
                    {menuOpen && (
                        <div className="absolute right-0 top-full z-10 mt-2 w-44 rounded-md border border-slate-200 bg-white py-2 text-sm text-slate-700 shadow-lg">
                            {name && <p className="truncate px-4 py-1 font-medium text-slate-800">{name}</p>}
                            <button
                                onClick={() => {
                                    setMenuOpen(false);
                                    onSignOut?.();
                                }}
                                className="w-full px-4 py-1.5 text-left hover:bg-slate-50"
                            >
                                Sign out
                            </button>
                        </div>
                    )}
                </div>
                ) : (
                <button onClick={onSignIn} className="rounded-md bg-brand px-4 py-1.5 font-medium text-white hover: cursor-pointer">
                    Sign in
                </button>
                )}
            </nav>
        </header>
    )
}

export default Header