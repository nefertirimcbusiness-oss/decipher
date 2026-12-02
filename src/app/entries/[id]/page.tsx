"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button, Textarea, Modal, SavidBubble, UserMessageBubble, SavidArt } from "@/components";
import { entries, savid, auth, Entry } from "@/lib/api";

// Owner decision (2026-11-14): a reason for editing must be at least 250
// characters. The API enforces it — this copy exists so the rule is visible in
// the form before submitting, and must stay in step with api/lib/edit-reason.js.
const MIN_EDIT_REASON_LENGTH = 250;

export default function EntryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(true);
  const [editReason, setEditReason] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [showEditHistory, setShowEditHistory] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chat, setChat] = useState<{ role: string; message: string }[]>([]);
  const [sendingChat, setSendingChat] = useState(false);
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [editError, setEditError] = useState("");

  useEffect(() => {
    if (!auth.isAuthenticated() || !params.id) return;
    entries.get(params.id as string).then((data) => {
      setEntry(data);
      setEditContent(data.content);
      setChat(data.savidConversation || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [params.id]);

  const handleEditSubmit = async () => {
    if (!entry || editReason.trim().length < MIN_EDIT_REASON_LENGTH) return;
    setEditError("");
    try {
      const updated = await entries.update(entry.id, { content: editContent, reason: editReason });
      setEntry(updated);
      setShowEditModal(false);
      setEditReason("");
    } catch (err) {
      // The API decides whether a reason is good enough; its message says what
      // to do about it, so show it rather than swallowing it into the console.
      setEditError(err instanceof Error ? err.message : "That reason could not be saved.");
    }
  };

  const handleChatSend = async () => {
    if (!chatInput.trim() || !entry || sendingChat) return;
    const msg = chatInput;
    setChatInput("");
    setChat((prev) => [...prev, { role: "user", message: msg }]);
    setSendingChat(true);
    try {
      const res = await savid.chat(entry.id, msg);
      setChat((prev) => {
        const next = [...prev];
        // The crisis message comes from the API's own check of the user's words,
        // so it arrives even when the model failed or was rate-limited. It is
        // always shown first, as Savid's bubble; the model's reply may follow it.
        if (res.crisis && res.crisis_message) {
          next.push({ role: "savid", message: res.crisis_message });
        }
        if (res.reply && res.reply.trim()) {
          next.push({ role: "savid", message: res.reply });
        }
        return next;
      });
    } catch { /* ignore */ }
    setSendingChat(false);
  };

  // "Remove this page" — the page and its evidence are gone for good, so the
  // confirmation is a question in the app's own voice, not a browser dialog.
  const handleRemoveEntry = async () => {
    if (!entry || removing) return;
    setRemoving(true);
    setRemoveError("");
    try {
      await entries.remove(entry.id);
      router.push("/dashboard");
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : "Could not remove this page. Please try again.");
      setRemoving(false);
    }
  };

  if (loading) return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center">
      <div className="savid-thinking"><span className="dot" /><span className="dot" /><span className="dot" /></div>
    </div>
  );

  if (!entry) return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center">
      <p className="text-body text-graphite">Entry not found</p>
      <Link href="/dashboard" className="btn btn-ghost mt-4">← Back</Link>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-10">
      <Link href="/dashboard" className="text-body-small text-stone hover:text-lilac-deep no-underline hover:underline inline-flex items-center gap-1 mb-6">
        ← Back to memories <span className="text-caption text-stone ml-2">{entry.date?.slice(0, 10)}</span>
      </Link>

      <div className="scrapbook-page">
        <h1 className="scrapbook-heading">✨ {entry.title} ✨</h1>
        <div className="h-3 w-3/5 bg-lilac/30 rounded-sm mx-auto -mt-1 mb-4 rotate-[-1deg]" />

        {entry.content?.split("\n\n").map((paragraph, i) => (
          <p key={i} className="text-body text-charcoal leading-loose mb-4 last:mb-0">{paragraph}</p>
        ))}

        {entry.evidence && entry.evidence.length > 0 && (
          <div className="scrapbook-evidence">
            {entry.evidence.map((file, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <span className="text-xl">{file.type === "image" ? "📷" : "🎵"}</span>
                <div className="flex-1">
                  <p className="text-body-small font-medium text-charcoal">{file.name}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <span className="scrapbook-decoration">🌸</span>

        <div className="flex items-center gap-3 mt-6 pt-4 border-t border-mist/50">
          <Button variant="secondary" size="sm" onClick={() => setShowEditModal(true)}>✏️ Edit</Button>
          <Button variant="ghost" size="sm" onClick={() => setShowRemoveModal(true)}>Remove this page</Button>
          {entry.editHistory && entry.editHistory.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={() => setShowEditHistory(!showEditHistory)}>
              🕐 Edited {entry.editHistory.length} times
            </button>
          )}
        </div>

        {showEditHistory && entry.editHistory && (
          <div className="mt-4">
            <div className="history-timeline">
              {entry.editHistory.map((edit, i) => (
                <div key={i} className={`history-item ${edit.isOriginal ? "original" : ""}`}>
                  <p className="history-timestamp">{edit.date}</p>
                  <div className="history-reason">&ldquo;{edit.reason}&rdquo;</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Savid chat */}
      <div className="mt-8">
        <h3 className="font-body text-h4 font-semibold text-charcoal mb-4 flex items-center gap-2"><SavidArt variant="inline" className="h-6 w-6" /> Conversation with Savid</h3>
        <div className="card">
          <div className="max-h-[400px] overflow-y-auto space-y-4 mb-4">
            {chat.map((msg, i) =>
              msg.role === "savid" ? <SavidBubble key={i} message={msg.message} /> : <UserMessageBubble key={i} message={msg.message} />
            )}
          </div>
          <div className="flex items-center gap-2 pt-3 border-t border-mist/50">
            <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)}
              placeholder="Reply to Savid..." className="input-field flex-1"
              onKeyDown={(e) => { if (e.key === "Enter") handleChatSend(); }}
            />
            <button className="btn btn-primary btn-icon" onClick={handleChatSend} disabled={sendingChat}>💬</button>
          </div>
        </div>
      </div>

      <Modal isOpen={showRemoveModal} onClose={() => { setShowRemoveModal(false); setRemoveError(""); }} title="Remove this page">
        <div className="flex flex-col gap-4">
          <p className="text-body text-graphite">Take this page out? It will be gone from your scrapbook.</p>
          {removeError && <p className="error-message">{removeError}</p>}
          <div className="flex gap-3 mt-2">
            <Button variant="ghost" onClick={() => { setShowRemoveModal(false); setRemoveError(""); }}>Keep it</Button>
            <Button variant="danger" onClick={handleRemoveEntry} isLoading={removing}>Remove this page</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={showEditModal} onClose={() => { setShowEditModal(false); setEditError(""); }} title="✏️ Edit Memory">
        <div className="flex flex-col gap-4">
          <Textarea label="Edit your entry" rows={6} value={editContent} onChange={(e) => setEditContent(e.target.value)} />
          {/* The API is the source of truth for this rule: at least 250 characters,
              written as real sentences. The form shows the same requirement so it
              is visible before the user submits, and repeats the API's message if
              it still refuses. */}
          <Textarea
            label="Reason for edit"
            rows={4}
            placeholder="Why are you making this change? Write it in a sentence or two."
            value={editReason}
            onChange={(e) => { setEditReason(e.target.value); setEditError(""); }}
            error={editError || undefined}
            helperText={
              editReason.trim().length < MIN_EDIT_REASON_LENGTH
                ? `${editReason.trim().length} of ${MIN_EDIT_REASON_LENGTH} characters — explain the change in at least a sentence or two.`
                : "This will be saved with the page as the record of why it changed."
            }
          />
          <div className="flex gap-3 mt-2">
            <Button variant="secondary" onClick={() => { setShowEditModal(false); setEditError(""); }}>Cancel</Button>
            <Button onClick={handleEditSubmit} disabled={editReason.trim().length < MIN_EDIT_REASON_LENGTH}>Save Edit</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}