import { useState } from 'react'
import { Send } from 'lucide-react'

export default function ChatInput({ onSubmit, disabled = false, sourceCount = 0 }) {
  const [input, setInput] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (input.trim() && !disabled) {
      onSubmit?.(input.trim())
      setInput('')
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-3 rounded-2xl pl-5 pr-1.5 py-1.5"
      style={{
        background: 'rgba(255,255,255,.04)',
        border: '1px solid rgba(167,139,250,.35)',
        boxShadow: '0 0 30px -10px rgba(167,139,250,.5)',
      }}
    >
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={`Ask anything about your ${sourceCount} sources...`}
        disabled={disabled}
        className="flex-1 bg-transparent border-none py-2.5 text-white placeholder-text-secondary focus:outline-none disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={!input.trim() || disabled}
        className="flex-none flex items-center justify-center w-10 h-10 rounded-xl text-white transition-all hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
          boxShadow: '0 0 18px rgba(167,139,250,.5)',
        }}
      >
        <Send size={18} />
      </button>
    </form>
  )
}
