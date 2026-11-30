
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Props = {
  projectId: string;
  userId: string;
  unit: number;
};

export default function ProjectNotes(props: Props) {
  return (
    <NotesEditor
      key={`${props.userId}:${props.projectId}:${props.unit}`}
      {...props}
    />
  );
}

function NotesEditor({
  projectId,
  userId,
  unit
}: Props) {
  const [note, setNote] = useState("");
  const [original, setOriginal] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const localKey = "buildpilot-notes-" + userId;
  const noteKey = projectId + ":" + unit;
  const draftKey = "buildpilot-draft-" + userId + ":" + noteKey;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setFailed(false);
      setError("");
      setMessage("");

      try {
        const { data, error } = await supabase
          .from("project_notes")
          .select("content")
          .eq("project_id", projectId)
          .eq("user_id", userId)
          .eq("unit_number", unit)
          .maybeSingle();

        if (error) throw error;
        if (cancelled) return;

        const saved = data?.content ?? "";
        let content = saved;

        try {
          const draft = localStorage.getItem(draftKey);

          if (draft !== null) {
            content = draft;
            setMessage("Unsaved draft recovered.");
          } else if (!data) {
            const local = JSON.parse(
              localStorage.getItem(localKey) || "{}"
            );

            content = local[noteKey] || "";

            if (content) {
              setMessage(
                "Local notes recovered. Tap Save Notes to sync."
              );
            }
          }
        } catch {
          content = saved;
        }

        setOriginal(saved);
        setNote(content);
      } catch (e) {
        if (!cancelled) {
          setFailed(true);
          setError(
            (e as { message?: string }).message ||
            "Could not load notes."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [projectId, userId, unit, retry, draftKey, localKey, noteKey]);

  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (note !== original) {
        e.preventDefault();
        e.returnValue = "";
      }
    }

    window.addEventListener("beforeunload", warn);

    return () =>
      window.removeEventListener("beforeunload", warn);
  }, [note, original]);

  function changeNote(value: string) {
    setNote(value);
    setMessage("");

    try {
      localStorage.setItem(draftKey, value);
    } catch {
      setError(
        "Local draft unavailable. Save before leaving."
      );
    }
  }

  async function saveNotes() {
    if (loading || saving || failed) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("project_notes")
        .upsert(
          {
            project_id: projectId,
            user_id: userId,
            unit_number: unit,
            content: note,
            updated_at: new Date().toISOString()
          },
          {
            onConflict:
              "project_id,user_id,unit_number"
          }
        )
        .select("content")
        .single();

      if (error) throw error;

      setOriginal(data.content);

      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Cloud save has already succeeded.
      }

      setMessage("Notes saved successfully.");
    } catch (e) {
      setError(
        (e as { message?: string }).message ||
        "Could not save notes."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="v4-panel">
      <h2>Project Notes</h2>

      <p className="v4-muted">
        {unit > 0
          ? `Unit ${unit} · Private notes`
          : "Private project notes"}
      </p>

      {loading && <p>Loading notes...</p>}

      {error && (
        <p className="v4-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="v4-message" role="status">
          {message}
        </p>
      )}

      {failed && (
        <button
          type="button"
          className="secondary"
          onClick={() => setRetry(x => x + 1)}
        >
          Retry
        </button>
      )}

      <textarea
        rows={8}
        value={note}
        disabled={loading || saving || failed}
        placeholder="Write your project notes here..."
        onChange={e => changeNote(e.target.value)}
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: 14,
          border: "1px solid #dce5f2",
          borderRadius: 12,
          background: "#f8faff",
          color: "#142744",
          fontSize: 16,
          lineHeight: 1.6,
          resize: "vertical",
          marginBottom: 12
        }}
      />

      <button
        type="button"
        className="v4-primary"
        disabled={loading || saving || failed}
        onClick={saveNotes}
        style={{
          minHeight: 44,
          width: "100%",
          background: "#0866ef",
          color: "#ffffff",
          border: 0,
          borderRadius: 11,
          fontWeight: 650
        }}
      >
        {saving ? "Saving..." : "Save Notes"}
      </button>

      <p className="v4-muted">
        {loading
          ? "Connecting to cloud..."
          : failed
          ? "Cloud connection unavailable"
          : note !== original
          ? "Unsaved changes"
          : "Cloud storage"}
      </p>
    </section>
  );
}
