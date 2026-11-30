
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Props = {
  projectId: string;
  userId: string;
  unit: number;
};

export default function ProjectNotes({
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

  useEffect(() => {
    let cancelled = false;

    async function loadNotes() {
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

        let content = data?.content ?? "";

        if (!data) {
          try {
            const local = JSON.parse(
              localStorage.getItem(
                "buildpilot-notes-" + userId
              ) || "{}"
            );

            content =
              local[projectId + ":" + unit] || "";

            if (content) {
              setMessage(
                "Local notes recovered. Tap Save Notes to sync."
              );
            }
          } catch {
            content = "";
          }
        }

        setNote(content);
        setOriginal(data?.content ?? "");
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

    void loadNotes();

    return () => {
      cancelled = true;
    };
  }, [projectId, userId, unit]);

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

      <textarea
        rows={8}
        value={note}
        disabled={loading || saving || failed}
        placeholder="Write your project notes here..."
        onChange={(e) => {
          setNote(e.target.value);
          setMessage("");
        }}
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
          width: "100%"
        }}
      >
        {saving ? "Saving..." : "Save Notes"}
      </button>

      <p className="v4-muted">
        {note !== original
          ? "Unsaved changes"
          : "Cloud storage · Synced when loaded"}
      </p>
    </section>
  );
}
