"use client";

import { useEffect, useState, useRef } from "react";
import { supabase } from "../lib/supabase";

type Photo = {
  path: string;
  name: string;
};

type Log = {
  id?: string;
  log_date: string;
  unit: string;
  weather: string;
  temperature: string;
  workers_count: number;
  subcontractors: string;
  work_performed: string;
  completed_activities: string;
  material_deliveries: string;
  issues_delays: string;
  safety_notes: string;
  tomorrow_plan: string;
  general_notes: string;
  photos: Photo[];
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const emptyLog = (): Log => ({
  log_date: today(),
  unit: "",
  weather: "",
  temperature: "",
  workers_count: 0,
  subcontractors: "",
  work_performed: "",
  completed_activities: "",
  material_deliveries: "",
  issues_delays: "",
  safety_notes: "",
  tomorrow_plan: "",
  general_notes: "",
  photos: [],
});

const fields = [
  ["subcontractors", "Subcontractors on Site"],
  ["work_performed", "Work Performed"],
  ["completed_activities", "Completed Activities"],
  ["material_deliveries", "Material Deliveries"],
  ["issues_delays", "Issues & Delays"],
  ["safety_notes", "Safety Report"],
  ["tomorrow_plan", "Tomorrow's Plan"],
  ["general_notes", "Additional Notes"],
] as const;

export default function DailySiteLog({
  projectId,
  projectName = "Project",
}: {
  projectId: string;
  projectName?: string;
}) {
  const [logs, setLogs] = useState<Log[]>([]);
  const [form, setForm] = useState<Log>(emptyLog());
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Log | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  async function loadLogs() {
    setLoading(true);

    const { data, error } = await supabase
      .from("daily_site_logs")
      .select("*")
      .eq("project_id", projectId)
      .order("log_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      const records = (data || []) as Log[];
      setLogs(records);

      const signed: Record<string, string> = {};

      for (const record of records) {
        for (const photo of record.photos || []) {
          const { data } = await supabase.storage
            .from("project-files")
            .createSignedUrl(photo.path, 3600);

          if (data?.signedUrl) {
            signed[photo.path] = data.signedUrl;
          }
        }
      }

      setUrls(signed);
    }

    setLoading(false);
  }

  useEffect(() => {
    setSelected(null);
    setEditing(false);
    setPending([]);
    setForm(emptyLog());
    setError("");
    loadLogs();
  }, [projectId]);

  function update<K extends keyof Log>(
    key: K,
    value: Log[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function newReport() {
    setForm(emptyLog());
    setPending([]);
    setSelected(null);
    setError("");
    setEditing(true);
  }

  function editReport(log: Log) {
    setForm({
      ...emptyLog(),
      ...log,
      photos: log.photos || [],
    });

    setPending([]);
    setSelected(null);
    setError("");
    setEditing(true);
  }

  async function saveReport() {
    if (saving || uploading) return;

    setSaving(true);
    setError("");

    const uploaded: Photo[] = [];

    try {
      const { data: auth } = await supabase.auth.getUser();

      if (!auth.user) {
        throw new Error("Please sign in again.");
      }

      setUploading(true);

      for (const file of pending) {
        if (!file.type.startsWith("image/")) {
          throw new Error("Only image files are allowed.");
        }

        if (file.size > 10 * 1024 * 1024) {
          throw new Error("Maximum photo size is 10 MB.");
        }

        const name = file.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        );

        const path =
          `${auth.user.id}/${projectId}/daily-logs/` +
          `${crypto.randomUUID()}-${name}`;

        const { error } = await supabase.storage
          .from("project-files")
          .upload(path, file);

        if (error) throw error;

        uploaded.push({
          path,
          name: file.name,
        });
      }

      setUploading(false);

      const { id, ...values } = form;

      const payload = {
        ...values,
        project_id: projectId,
        user_id: auth.user.id,
        photos: [
          ...(form.photos || []),
          ...uploaded,
        ],
      };

      const result = id
        ? await supabase
            .from("daily_site_logs")
            .update(payload)
            .eq("id", id)
            .eq("project_id", projectId)
        : await supabase
            .from("daily_site_logs")
            .insert(payload);

      if (result.error) throw result.error;

      const previous = logs.find((log) => log.id === id);

      const removed = (previous?.photos || [])
        .filter(
          (photo) =>
            !payload.photos.some(
              (item) => item.path === photo.path
            )
        )
        .map((photo) => photo.path);

      if (removed.length) {
        await supabase.storage
          .from("project-files")
          .remove(removed);
      }

      setEditing(false);
      setPending([]);
      setForm(emptyLog());

      await loadLogs();
    } catch (e: any) {
      if (uploaded.length) {
        await supabase.storage
          .from("project-files")
          .remove(uploaded.map((photo) => photo.path));
      }

      setError(e.message || "Unable to save report.");
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  async function deleteReport(log: Log) {
    if (
      !window.confirm(
        "Delete this daily report permanently?"
      )
    ) return;

    setError("");

    const { error } = await supabase
      .from("daily_site_logs")
      .delete()
      .eq("id", log.id)
      .eq("project_id", projectId);

    if (error) {
      setError(error.message);
      return;
    }

    const paths = (log.photos || []).map(
      (photo) => photo.path
    );

    if (paths.length) {
      await supabase.storage
        .from("project-files")
        .remove(paths);
    }

    setSelected(null);
    await loadLogs();
  }

  function printReport(log: Log) {
    const win = window.open("", "_blank");

    if (!win) {
      setError("Please allow pop-ups to export reports.");
      return;
    }

    const escape = (value: unknown) =>
      String(value ?? "").replace(
        /[&<>"']/g,
        (char) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          }[char] || char)
      );

    const sections = fields
      .map(
        ([key, label]) => `
          <section>
            <h3>${escape(label)}</h3>
            <p>${escape(log[key] || "Not recorded")}</p>
          </section>
        `
      )
      .join("");

    const photos = (log.photos || [])
      .filter((photo) => urls[photo.path])
      .map(
        (photo) => `
          <img src="${escape(urls[photo.path])}"
          style="width:46%;margin:1%;border-radius:8px;" />
        `
      )
      .join("");

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>BuildPilot - Daily Site Log</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            color: #092744;
            padding: 32px;
            max-width: 850px;
            margin: auto;
          }
          h1 { font-size: 30px; }
          h2 { color: #526579; }
          h3 { margin-bottom: 6px; }
          p {
            color: #334155;
            white-space: pre-wrap;
            line-height: 1.6;
          }
          section {
            border-bottom: 1px solid #e2e8f0;
            padding: 8px 0;
            break-inside: avoid;
          }
          img { break-inside: avoid; }
          footer {
            margin-top: 30px;
            font-size: 12px;
            color: #64748b;
          }
        </style>
      </head>
      <body>
        <h1>BuildPilot</h1>
        <h2>Daily Site Log</h2>
        <p><strong>Project:</strong>
          ${escape(projectName)}</p>
        <p><strong>Date:</strong>
          ${escape(log.log_date)}</p>
        <p><strong>Unit:</strong>
          ${escape(log.unit || "Entire Project")}</p>
        <p><strong>Weather:</strong>
          ${escape(log.weather || "Not recorded")}
          ${escape(log.temperature)}</p>
        <p><strong>Workers on Site:</strong>
          ${escape(log.workers_count)}</p>
        ${sections}
        <h3>Progress Photos</h3>
        ${photos}
        <footer>
          Generated by BuildPilot |
          Construction Management
        </footer>
      </body>
      </html>
    `);

    win.document.close();

    const images = Array.from(win.document.images);

    Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            })
      )
    ).then(() => {
      win.focus();
      win.print();
    });
  }

  const panel: React.CSSProperties = {
    background: "#ffffff",
    border: "1px solid #e5eaf0",
    borderRadius: 20,
    padding: 20,
    boxShadow: "0 4px 18px rgba(9,39,68,0.04)",
  };

  const input: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dce3eb",
    borderRadius: 12,
    padding: "12px 14px",
    fontSize: 16,
    background: "#f8fafc",
    color: "#092744",
    fontFamily: "inherit",
  };

  const primary: React.CSSProperties = {
    background: "#092744",
    color: "#ffffff",
    border: 0,
    borderRadius: 12,
    padding: "12px 18px",
    fontWeight: 600,
    cursor: "pointer",
  };

  const secondary: React.CSSProperties = {
    ...primary,
    background: "#eef3f8",
    color: "#092744",
  };

  const danger: React.CSSProperties = {
    ...secondary,
    background: "#fff1f2",
    color: "#be123c",
  };

  const label: React.CSSProperties = {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    color: "#526579",
    marginBottom: 7,
  };

  const grid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(135px, 1fr))",
    gap: 12,
  };

  const latest = logs[0];

  return (
    <div
      style={{
        display: "grid",
        gap: 18,
        color: "#092744",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 27 }}>
            Daily Site Log
          </h2>
          <p style={{ color: "#64748b", margin: "6px 0" }}>
            {projectName} · Construction Reports
          </p>
        </div>

        {!editing && (
          <button style={primary} onClick={newReport}>
            + New Daily Report
          </button>
        )}
      </div>

      {error && (
        <div
          style={{
            ...panel,
            color: "#be123c",
            background: "#fff1f2",
          }}
        >
          {error}
        </div>
      )}

      <div style={grid}>
        {[
          ["Total Reports", logs.length, "#2563eb"],
          [
            "Latest Crew Size",
            latest?.workers_count || 0,
            "#059669",
          ],
          [
            "Progress Photos",
            logs.reduce(
              (sum, log) =>
                sum + (log.photos?.length || 0),
              0
            ),
            "#7c3aed",
          ],
        ].map(([title, value, color]) => (
          <div key={title} style={panel}>
            <div
              style={{
                fontSize: 29,
                fontWeight: 700,
                color: String(color),
              }}
            >
              {value}
            </div>
            <div
              style={{
                fontSize: 12,
                color: "#64748b",
                marginTop: 6,
              }}
            >
              {title}
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div style={{ ...panel, display: "grid", gap: 18 }}>
          <h3 style={{ margin: 0 }}>
            {form.id ? "Edit Report" : "New Daily Report"}
          </h3>

          <div style={grid}>
            <div>
              <label style={label}>Report Date</label>
              <input
                style={input}
                type="date"
                value={form.log_date}
                onChange={(e) =>
                  update("log_date", e.target.value)
                }
              />
            </div>

            <div>
              <label style={label}>Unit</label>
              <input
                style={input}
                placeholder="Entire Project"
                value={form.unit || ""}
                onChange={(e) =>
                  update("unit", e.target.value)
                }
              />
            </div>

            <div>
              <label style={label}>Weather</label>
              <select
                style={input}
                value={form.weather || ""}
                onChange={(e) =>
                  update("weather", e.target.value)
                }
              >
                <option value="">Select weather</option>
                <option>Sunny</option>
                <option>Partly Cloudy</option>
                <option>Cloudy</option>
                <option>Rain</option>
                <option>Snow</option>
                <option>Windy</option>
                <option>Storm</option>
              </select>
            </div>

            <div>
              <label style={label}>Temperature (°F)</label>
              <input
                style={input}
                placeholder="45°F"
                value={form.temperature || ""}
                onChange={(e) =>
                  update("temperature", e.target.value)
                }
              />
            </div>

            <div>
              <label style={label}>Workers on Site</label>
              <input
                style={input}
                type="number"
                min="0"
                step="1"
                value={form.workers_count}
                onChange={(e) =>
                  update(
                    "workers_count",
                    Math.max(
                      0,
                      Math.floor(Number(e.target.value) || 0)
                    )
                  )
                }
              />
            </div>
          </div>

          {fields.map(([key, title]) => (
            <div key={key}>
              <label style={label}>{title}</label>
              <textarea
                style={{
                  ...input,
                  minHeight: 90,
                  resize: "vertical",
                }}
                placeholder={`Enter ${title.toLowerCase()}...`}
                value={form[key] || ""}
                onChange={(e) =>
                  update(key, e.target.value)
                }
              />
            </div>
          ))}

          <div>
            <label style={label}>Progress Photos</label>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                setPending((previous) => [
                  ...previous,
                  ...Array.from(e.target.files || []),
                ]);
                e.target.value = "";
              }}
            />

            <button
              style={secondary}
              onClick={() => fileRef.current?.click()}
            >
              + Add Progress Photos
            </button>

            <div style={{ ...grid, marginTop: 12 }}>
              {(form.photos || []).map((photo) => (
                <div key={photo.path}>
                  {urls[photo.path] && (
                    <img
                      src={urls[photo.path]}
                      alt={photo.name}
                      style={{
                        width: "100%",
                        height: 130,
                        objectFit: "cover",
                        borderRadius: 12,
                      }}
                    />
                  )}

                  <button
                    style={danger}
                    onClick={() =>
                      update(
                        "photos",
                        form.photos.filter(
                          (item) => item.path !== photo.path
                        )
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {pending.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "10px 0",
                  fontSize: 13,
                }}
              >
                <span>{file.name}</span>
                <button
                  style={danger}
                  onClick={() =>
                    setPending((previous) =>
                      previous.filter((_, i) => i !== index)
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <button
              style={primary}
              disabled={saving}
              onClick={saveReport}
            >
              {uploading
                ? "Uploading Photos..."
                : saving
                ? "Saving..."
                : "Save Daily Report"}
            </button>

            <button
              style={secondary}
              disabled={saving}
              onClick={() => {
                setEditing(false);
                setPending([]);
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {selected && !editing && (
        <div style={{ ...panel, display: "grid", gap: 16 }}>
          <div>
            <h3 style={{ margin: 0 }}>Daily Report</h3>
            <p style={{ color: "#64748b" }}>
              {selected.log_date} ·{" "}
              {selected.unit || "Entire Project"}
            </p>
          </div>

          <div style={grid}>
            <div>
              <span style={label}>Weather</span>
              {selected.weather || "Not recorded"}
            </div>

            <div>
              <span style={label}>Temperature</span>
              {selected.temperature || "—"}
            </div>

            <div>
              <span style={label}>Workers on Site</span>
              {selected.workers_count}
            </div>
          </div>

          {fields.map(([key, title]) => (
            <div
              key={key}
              style={{
                borderTop: "1px solid #edf0f4",
                paddingTop: 12,
              }}
            >
              <strong>{title}</strong>
              <p
                style={{
                  color: "#526579",
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.6,
                  marginBottom: 0,
                }}
              >
                {selected[key] || "Not recorded"}
              </p>
            </div>
          ))}

          <strong>Progress Photos</strong>

          <div style={grid}>
            {(selected.photos || []).map((photo) => (
              <div key={photo.path}>
                {urls[photo.path] ? (
                  <a
                    href={urls[photo.path]}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      src={urls[photo.path]}
                      alt={photo.name}
                      style={{
                        width: "100%",
                        height: 150,
                        objectFit: "cover",
                        borderRadius: 12,
                      }}
                    />
                  </a>
                ) : (
                  <span>{photo.name}</span>
                )}
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <button
              style={primary}
              onClick={() => printReport(selected)}
            >
              Export PDF / Print
            </button>

            <button
              style={secondary}
              onClick={() => editReport(selected)}
            >
              Edit
            </button>

            <button
              style={danger}
              onClick={() => deleteReport(selected)}
            >
              Delete
            </button>

            <button
              style={secondary}
              onClick={() => setSelected(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {!editing && (
        <div style={panel}>
          <h3 style={{ marginTop: 0 }}>Report History</h3>

          {loading ? (
            <p>Loading reports...</p>
          ) : logs.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: 30,
                color: "#64748b",
              }}
            >
              <div style={{ fontSize: 38 }}>📋</div>
              <h3>No daily reports yet</h3>
              <p>Start documenting your construction progress.</p>
              <button style={primary} onClick={newReport}>
                Create First Report
              </button>
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                style={{
                  padding: "16px 0",
                  borderBottom: "1px solid #edf0f4",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div style={{ flex: 1, minWidth: 140 }}>
                  <strong>
                    {new Date(
                      `${log.log_date}T12:00:00`
                    ).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </strong>

                  <p
                    style={{
                      color: "#64748b",
                      fontSize: 13,
                      margin: "5px 0",
                    }}
                  >
                    {log.unit || "Entire Project"} ·{" "}
                    {log.workers_count} workers ·{" "}
                    {log.photos?.length || 0} photos
                  </p>

                  <span
                    style={{
                      fontSize: 12,
                      color: "#059669",
                    }}
                  >
                    {log.weather || "Daily Report"}
                  </span>
                </div>

                <button
                  style={secondary}
                  onClick={() => {
                    setSelected(log);
                    setError("");
                  }}
                >
                  View Report →
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
