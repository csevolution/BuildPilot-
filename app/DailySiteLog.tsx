
"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, CSSProperties } from "react";
import { supabase } from "../lib/supabase";

type Photo = {
  path: string;
  name: string;
};

type PendingPhoto = {
  id: string;
  file: File;
  preview: string;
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

const MAX_SIZE = 10 * 1024 * 1024;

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

function readPreview(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(String(reader.result));
    };

    reader.onerror = () => {
      reject(new Error("Unable to read photo."));
    };

    reader.readAsDataURL(file);
  });
}

async function preparePhoto(
  file: File
): Promise<PendingPhoto> {
  const isImage =
    file.type.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|heic|heif|gif|avif)$/i.test(
      file.name
    );

  if (!isImage) {
    throw new Error("Please select an image file.");
  }

  const source = URL.createObjectURL(file);

  try {
    const image = new Image();

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();

      image.onerror = () =>
        reject(
          new Error(
            "This photo format could not be opened. Please try a JPEG photo or a screenshot."
          )
        );

      image.src = source;
    });

    const maxDimension = 1920;

    const scale = Math.min(
      1,
      maxDimension /
        Math.max(
          image.naturalWidth,
          image.naturalHeight
        )
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.max(
      1,
      Math.round(image.naturalWidth * scale)
    );

    canvas.height = Math.max(
      1,
      Math.round(image.naturalHeight * scale)
    );

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to process photo.");
    }

    context.fillStyle = "#ffffff";

    context.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const blob = await new Promise<Blob>(
      (resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(
                new Error("Photo compression failed.")
              );
            }
          },
          "image/jpeg",
          0.82
        );
      }
    );

    if (blob.size > MAX_SIZE) {
      throw new Error(
        "Photo exceeds the 10 MB limit."
      );
    }

    const name =
      (file.name || "site-photo").replace(
        /\.[^.]+$/,
        ""
      ) + ".jpg";

    const compressed = new File([blob], name, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    return {
      id: crypto.randomUUID(),
      file: compressed,
      preview: await readPreview(compressed),
    };
  } finally {
    URL.revokeObjectURL(source);
  }
}

export default function DailySiteLog({
  projectId,
  projectName = "Project",
}: {
  projectId: string;
  projectName?: string;
}) {
  const [logs, setLogs] = useState<Log[]>([]);
  const [form, setForm] = useState<Log>(emptyLog);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] =
    useState<Log | null>(null);

  const [urls, setUrls] = useState<
    Record<string, string>
  >({});

  const [pending, setPending] = useState<
    PendingPhoto[]
  >([]);

  async function loadLogs() {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("daily_site_logs")
        .select("*")
        .eq("project_id", projectId)
        .order("log_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;

      const records = (data || []) as Log[];

      setLogs(records);

      const signed: Record<string, string> = {};

      await Promise.all(
        records.flatMap((record) =>
          (record.photos || []).map(
            async (photo) => {
              const { data } = await supabase.storage
                .from("project-files")
                .createSignedUrl(photo.path, 3600);

              if (data?.signedUrl) {
                signed[photo.path] = data.signedUrl;
              }
            }
          )
        )
      );

      setUrls(signed);
    } catch (e: any) {
      setError(
        e.message || "Unable to load reports."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSelected(null);
    setEditing(false);
    setPending([]);
    setForm(emptyLog());
    setError("");
    setMessage("");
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
    setMessage("");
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
    setMessage("");
    setEditing(true);
  }

  async function handlePhotos(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(
      event.currentTarget.files || []
    );

    event.currentTarget.value = "";

    if (!files.length) return;

    setProcessing(true);
    setError("");
    setMessage("");

    const accepted: PendingPhoto[] = [];
    const failed: string[] = [];

    try {
      for (const file of files) {
        try {
          const photo = await preparePhoto(file);
          accepted.push(photo);
        } catch (e: any) {
          failed.push(
            `${file.name}: ${
              e.message || "Unable to open photo."
            }`
          );
        }
      }

      if (accepted.length) {
        setPending((previous) => [
          ...previous,
          ...accepted,
        ]);

        setMessage(
          `${accepted.length} photo${
            accepted.length === 1 ? "" : "s"
          } added successfully.`
        );
      }

      if (failed.length) {
        setError(failed.join(" | "));
      }
    } finally {
      setProcessing(false);
    }
  }

  async function saveReport() {
    if (saving || uploading || processing) return;

    if (!form.log_date) {
      setError("Please select a report date.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    setProgress(0);

    const uploaded: Photo[] = [];
    let reportSaved = false;

    try {
      const { data: auth } =
        await supabase.auth.getUser();

      if (!auth.user) {
        throw new Error("Please sign in again.");
      }

      if (pending.length) {
        setUploading(true);
      }

      for (let i = 0; i < pending.length; i++) {
        const file = pending[i].file;

        if (file.size > MAX_SIZE) {
          throw new Error(
            "Maximum photo size is 10 MB."
          );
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
          .upload(path, file, {
            contentType: "image/jpeg",
            cacheControl: "3600",
            upsert: false,
          });

        if (error) {
          throw new Error(
            `Photo upload failed: ${error.message}`
          );
        }

        uploaded.push({
          path,
          name: file.name,
        });

        setProgress(
          Math.round(
            ((i + 1) / pending.length) * 100
          )
        );
      }

      setUploading(false);

      const id = form.id;

      const payload = {
        project_id: projectId,
        user_id: auth.user.id,
        log_date: form.log_date,
        unit: form.unit,
        weather: form.weather,
        temperature: form.temperature,
        workers_count: form.workers_count,
        subcontractors: form.subcontractors,
        work_performed: form.work_performed,
        completed_activities:
          form.completed_activities,
        material_deliveries:
          form.material_deliveries,
        issues_delays: form.issues_delays,
        safety_notes: form.safety_notes,
        tomorrow_plan: form.tomorrow_plan,
        general_notes: form.general_notes,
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
            .select("id")
            .single()
        : await supabase
            .from("daily_site_logs")
            .insert(payload)
            .select("id")
            .single();

      if (result.error) throw result.error;

      reportSaved = true;

      const previous = logs.find(
        (log) => log.id === id
      );

      const removed = (previous?.photos || [])
        .filter(
          (photo) =>
            !payload.photos.some(
              (item) => item.path === photo.path
            )
        )
        .map((photo) => photo.path);

      if (removed.length) {
        const cleanup = await supabase.storage
          .from("project-files")
          .remove(removed);

        if (cleanup.error) {
          setError(
            "Report saved, but some old photo files could not be removed."
          );
        }
      }

      setEditing(false);
      setPending([]);
      setForm(emptyLog());

      setMessage(
        "Daily report saved successfully."
      );

      await loadLogs();
    } catch (e: any) {
      if (!reportSaved && uploaded.length) {
        await supabase.storage
          .from("project-files")
          .remove(
            uploaded.map((photo) => photo.path)
          );
      }

      setError(
        e.message || "Unable to save report."
      );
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
    ) {
      return;
    }

    setError("");
    setMessage("");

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
      const result = await supabase.storage
        .from("project-files")
        .remove(paths);

      if (result.error) {
        setError(
          "Report deleted, but some photo files could not be removed."
        );
      }
    }

    setSelected(null);
    setMessage("Daily report deleted.");

    await loadLogs();
  }

  function printReport(log: Log) {
    const win = window.open("", "_blank");

    if (!win) {
      setError(
        "Please allow pop-ups to export reports."
      );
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
        ([key, title]) => `
          <section>
            <h3>${escape(title)}</h3>
            <p>${escape(
              log[key] || "Not recorded"
            )}</p>
          </section>
        `
      )
      .join("");

    const photos = (log.photos || [])
      .filter((photo) => urls[photo.path])
      .map(
        (photo) => `
          <img
            src="${escape(urls[photo.path])}"
            style="width:46%;margin:1%;border-radius:8px;"
          />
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
        ${photos || "<p>No photos recorded.</p>"}

        <footer>
          Generated by BuildPilot |
          Construction Management
        </footer>
      </body>
      </html>
    `);

    win.document.close();

    const images = Array.from(
      win.document.images
    );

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

  const panel: CSSProperties = {
    background: "#ffffff",
    border: "1px solid #e5eaf0",
    borderRadius: 20,
    padding: 20,
    boxShadow:
      "0 4px 18px rgba(9,39,68,0.04)",
  };

  const input: CSSProperties = {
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

  const primary: CSSProperties = {
    background: "#092744",
    color: "#ffffff",
    border: 0,
    borderRadius: 12,
    padding: "12px 18px",
    fontWeight: 600,
    cursor: "pointer",
  };

  const secondary: CSSProperties = {
    ...primary,
    background: "#eef3f8",
    color: "#092744",
  };

  const danger: CSSProperties = {
    ...secondary,
    background: "#fff1f2",
    color: "#be123c",
  };

  const label: CSSProperties = {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    color: "#526579",
    marginBottom: 7,
  };

  const grid: CSSProperties = {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(135px, 1fr))",
    gap: 12,
  };

  const photoGrid: CSSProperties = {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fill, minmax(120px, 1fr))",
    gap: 12,
    marginTop: 15,
  };

  const photoStyle: CSSProperties = {
    width: "100%",
    height: 145,
    objectFit: "cover",
    borderRadius: 12,
    display: "block",
    background: "#eef3f8",
  };

  const picker: CSSProperties = {
    ...secondary,
    position: "relative",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    minHeight: 48,
    boxSizing: "border-box",
    overflow: "hidden",
    textAlign: "center",
    opacity: processing || saving ? 0.5 : 1,
  };

  const nativePicker: CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    opacity: 0,
    cursor: "pointer",
    fontSize: 16,
    zIndex: 2,
    margin: 0,
    padding: 0,
  };

  const latest = logs[0];
  const busy = saving || uploading || processing;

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

          <p
            style={{
              color: "#64748b",
              margin: "6px 0",
            }}
          >
            {projectName} · Construction Reports
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            style={primary}
            onClick={newReport}
          >
            + New Daily Report
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            ...panel,
            color: "#be123c",
            background: "#fff1f2",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            ...panel,
            color: "#047857",
            background: "#ecfdf5",
            padding: 14,
          }}
        >
          ✓ {message}
        </div>
      )}

      <div style={grid}>
        {[
          [
            "Total Reports",
            logs.length,
            "#2563eb",
          ],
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
        <div
          style={{
            ...panel,
            display: "grid",
            gap: 18,
          }}
        >
          <h3 style={{ margin: 0 }}>
            {form.id
              ? "Edit Report"
              : "New Daily Report"}
          </h3>

          <div style={grid}>
            <div>
              <label style={label}>
                Report Date
              </label>

              <input
                style={input}
                type="date"
                value={form.log_date}
                onChange={(e) =>
                  update(
                    "log_date",
                    e.target.value
                  )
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
                  update(
                    "weather",
                    e.target.value
                  )
                }
              >
                <option value="">
                  Select weather
                </option>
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
              <label style={label}>
                Temperature (°F)
              </label>

              <input
                style={input}
                placeholder="45°F"
                value={form.temperature || ""}
                onChange={(e) =>
                  update(
                    "temperature",
                    e.target.value
                  )
                }
              />
            </div>

            <div>
              <label style={label}>
                Workers on Site
              </label>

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
                      Math.floor(
                        Number(e.target.value) || 0
                      )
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

          <div
            style={{
              border: "1px solid #dce3eb",
              borderRadius: 18,
              padding: 15,
              background: "#f8fafc",
            }}
          >
            <h3
              style={{
                margin: "0 0 5px",
                fontSize: 17,
              }}
            >
              Progress Photos
            </h3>

            <p
              style={{
                color: "#64748b",
                fontSize: 13,
                margin: "0 0 15px",
              }}
            >
              Document construction progress with
              photos from your device.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              <label style={picker}>
                <span>🖼️ Photo Library</span>

                <input
                  aria-label="Select photos from library"
                  type="file"
                  accept="image/*,.heic,.heif"
                  multiple
                  disabled={busy}
                  style={nativePicker}
                  onChange={handlePhotos}
                />
              </label>

              <label style={picker}>
                <span>📷 Take Photo</span>

                <input
                  aria-label="Take a progress photo"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={busy}
                  style={nativePicker}
                  onChange={handlePhotos}
                />
              </label>
            </div>

            {processing && (
              <div
                role="status"
                style={{
                  color: "#2563eb",
                  padding: "14px 0",
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                Preparing photos...
              </div>
            )}

            <div
              style={{
                marginTop: 12,
                fontSize: 13,
                color: "#526579",
              }}
            >
              {(form.photos || []).length +
                pending.length}{" "}
              photo(s) attached
            </div>

            {pending.length === 0 &&
              !form.photos?.length &&
              !processing && (
                <div
                  style={{
                    textAlign: "center",
                    padding: 24,
                    marginTop: 12,
                    border:
                      "1px dashed #cbd5e1",
                    borderRadius: 14,
                    color: "#64748b",
                  }}
                >
                  <div style={{ fontSize: 30 }}>
                    📷
                  </div>

                  <p style={{ fontSize: 13 }}>
                    No photos selected yet.
                  </p>
                </div>
              )}

            <div style={photoGrid}>
              {(form.photos || []).map((photo) => (
                <div
                  key={photo.path}
                  style={{
                    background: "#ffffff",
                    padding: 7,
                    borderRadius: 14,
                    border: "1px solid #e2e8f0",
                    minWidth: 0,
                  }}
                >
                  {urls[photo.path] ? (
                    <img
                      src={urls[photo.path]}
                      alt={photo.name}
                      style={photoStyle}
                    />
                  ) : (
                    <div
                      style={{
                        padding: 12,
                        fontSize: 12,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {photo.name}
                    </div>
                  )}

                  <div
                    style={{
                      color: "#059669",
                      fontSize: 11,
                      padding: "7px 2px",
                    }}
                  >
                    ✓ Saved
                  </div>

                  <button
                    type="button"
                    style={{
                      ...danger,
                      width: "100%",
                      padding: 8,
                      fontSize: 12,
                    }}
                    disabled={busy}
                    onClick={() =>
                      update(
                        "photos",
                        form.photos.filter(
                          (item) =>
                            item.path !== photo.path
                        )
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}

              {pending.map((photo) => (
                <div
                  key={photo.id}
                  style={{
                    background: "#ffffff",
                    padding: 7,
                    borderRadius: 14,
                    border: "1px solid #e2e8f0",
                    minWidth: 0,
                  }}
                >
                  <img
                    src={photo.preview}
                    alt={photo.file.name}
                    style={photoStyle}
                  />

                  <div
                    style={{
                      fontSize: 11,
                      color: "#64748b",
                      padding: "8px 2px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {photo.file.name}
                  </div>

                  <div
                    style={{
                      fontSize: 11,
                      color: "#2563eb",
                      marginBottom: 8,
                    }}
                  >
                    Ready to upload ·{" "}
                    {Math.max(
                      1,
                      Math.round(
                        photo.file.size / 1024
                      )
                    )}{" "}
                    KB
                  </div>

                  <button
                    type="button"
                    style={{
                      ...danger,
                      width: "100%",
                      padding: 8,
                      fontSize: 12,
                    }}
                    disabled={busy}
                    onClick={() =>
                      setPending((previous) =>
                        previous.filter(
                          (item) =>
                            item.id !== photo.id
                        )
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {uploading && (
              <div style={{ marginTop: 15 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 13,
                    marginBottom: 7,
                  }}
                >
                  <span>Uploading photos...</span>
                  <strong>{progress}%</strong>
                </div>

                <div
                  style={{
                    height: 9,
                    background: "#e2e8f0",
                    borderRadius: 20,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${progress}%`,
                      background: "#2563eb",
                      borderRadius: 20,
                      transition: "width 0.3s",
                    }}
                  />
                </div>
              </div>
            )}

            {error && (
              <p
                style={{
                  fontSize: 13,
                  color: "#be123c",
                  overflowWrap: "anywhere",
                }}
              >
                {error}
              </p>
            )}
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              style={{
                ...primary,
                opacity: busy ? 0.6 : 1,
              }}
              disabled={busy}
              onClick={saveReport}
            >
              {processing
                ? "Preparing Photos..."
                : uploading
                ? `Uploading ${progress}%`
                : saving
                ? "Saving..."
                : "Save Daily Report"}
            </button>

            <button
              type="button"
              style={secondary}
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setPending([]);
                setError("");
                setMessage("");
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {selected && !editing && (
        <div
          style={{
            ...panel,
            display: "grid",
            gap: 16,
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>
              Daily Report
            </h3>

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
              <span style={label}>
                Temperature
              </span>
              {selected.temperature || "—"}
            </div>

            <div>
              <span style={label}>
                Workers on Site
              </span>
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

          <strong>
            Progress Photos (
            {selected.photos?.length || 0})
          </strong>

          {!selected.photos?.length && (
            <p
              style={{
                color: "#64748b",
                fontSize: 13,
              }}
            >
              No photos attached.
            </p>
          )}

          <div style={photoGrid}>
            {(selected.photos || []).map(
              (photo) => (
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
                        style={photoStyle}
                      />
                    </a>
                  ) : (
                    <span
                      style={{
                        fontSize: 12,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {photo.name} · Preview
                      unavailable
                    </span>
                  )}
                </div>
              )
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <button
              type="button"
              style={primary}
              onClick={() =>
                printReport(selected)
              }
            >
              Export PDF / Print
            </button>

            <button
              type="button"
              style={secondary}
              onClick={() =>
                editReport(selected)
              }
            >
              Edit
            </button>

            <button
              type="button"
              style={danger}
              onClick={() =>
                deleteReport(selected)
              }
            >
              Delete
            </button>

            <button
              type="button"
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
          <h3 style={{ marginTop: 0 }}>
            Report History
          </h3>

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
              <div style={{ fontSize: 38 }}>
                📋
              </div>

              <h3>No daily reports yet</h3>

              <p>
                Start documenting your
                construction progress.
              </p>

              <button
                type="button"
                style={primary}
                onClick={newReport}
              >
                Create First Report
              </button>
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                style={{
                  padding: "16px 0",
                  borderBottom:
                    "1px solid #edf0f4",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    flex: 1,
                    minWidth: 140,
                  }}
                >
                  <strong>
                    {new Date(
                      `${log.log_date}T12:00:00`
                    ).toLocaleDateString(
                      "en-US",
                      {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      }
                    )}
                  </strong>

                  <p
                    style={{
                      color: "#64748b",
                      fontSize: 13,
                      margin: "5px 0",
                    }}
                  >
                    {log.unit ||
                      "Entire Project"}{" "}
                    · {log.workers_count} workers
                    · {log.photos?.length || 0}{" "}
                    photos
                  </p>

                  <span
                    style={{
                      fontSize: 12,
                      color: "#059669",
                    }}
                  >
                    {log.weather ||
                      "Daily Report"}
                  </span>
                </div>

                <button
                  type="button"
                  style={secondary}
                  onClick={() => {
                    setSelected(log);
                    setError("");
                    setMessage("");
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
