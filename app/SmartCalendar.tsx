"use client";

import { useMemo, useState } from "react";

type Project = {
  id: string;
  name: string;
  status: string;
  start_date?: string | null;
  end_date?: string | null;
};

type Task = {
  project_id: string;
  status: string;
  title?: string;
  name?: string;
  due_date?: string | null;
};

type Props = {
  projects: Project[];
  tasks: Task[];
  onOpenProject?: (id: string) => void;
};

type View = "month" | "week" | "list";

type EventType =
  | "task"
  | "inspection"
  | "overdue"
  | "deadline"
  | "start";

type CalendarEvent = {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  date: string;
  type: EventType;
};

const colors: Record<EventType, string> = {
  task: "#2563eb",
  inspection: "#16a34a",
  overdue: "#dc2626",
  deadline: "#9333ea",
  start: "#0891b2"
};

const labels: Record<EventType, string> = {
  task: "Tasks",
  inspection: "Inspections",
  overdue: "Overdue",
  deadline: "Deadlines",
  start: "Project Starts"
};

const weekdays = [
  "Sun", "Mon", "Tue", "Wed",
  "Thu", "Fri", "Sat"
];

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function parseDate(s: string) {
  return new Date(s.slice(0, 10) + "T12:00:00");
}

function addDays(d: Date, n: number) {
  const next = new Date(d);
  next.setDate(next.getDate() + n);
  return next;
}

function weekStart(d: Date) {
  return addDays(d, -d.getDay());
}

function formatDate(s: string) {
  return parseDate(s).toLocaleDateString(
    "en-US",
    {
      weekday: "short",
      month: "short",
      day: "numeric"
    }
  );
}

export default function SmartCalendar({
  projects,
  tasks,
  onOpenProject
}: Props) {

  const [view, setView] =
    useState<View>("month");

  const [cursor, setCursor] =
    useState(() => new Date());

  const [selectedDay, setSelectedDay] =
    useState(() => dateKey(new Date()));

  const [projectFilter, setProjectFilter] =
    useState("all");

  const [typeFilter, setTypeFilter] =
    useState("all");

  const [selectedEvent, setSelectedEvent] =
    useState<CalendarEvent | null>(null);

  const today = dateKey(new Date());

  const live = useMemo(
    () => projects.filter(
      p => p.status !== "archived"
    ),
    [projects]
  );

  const events = useMemo(() => {

    const result: CalendarEvent[] = [];

    const projectMap = new Map(
      live.map(p => [p.id, p])
    );

    tasks.forEach((task, index) => {

      const project = projectMap.get(
        task.project_id
      );

      if (
        !project ||
        !task.due_date ||
        task.status === "done"
      ) return;

      const name =
        task.title || task.name || "Task";

      const due = task.due_date.slice(0, 10);

      const type: EventType =
        due < today
          ? "overdue"
          : /inspection/i.test(name)
          ? "inspection"
          : "task";

      result.push({
        id: `task-${index}`,
        projectId: project.id,
        projectName: project.name,
        title: name,
        date: due,
        type
      });

    });

    live.forEach(project => {

      if (project.start_date) {

        result.push({
          id: `${project.id}-start`,
          projectId: project.id,
          projectName: project.name,
          title: "Project Start",
          date: project.start_date.slice(0, 10),
          type: "start"
        });

      }

      if (project.end_date) {

        result.push({
          id: `${project.id}-deadline`,
          projectId: project.id,
          projectName: project.name,
          title: "Project Deadline",
          date: project.end_date.slice(0, 10),
          type: "deadline"
        });

      }

    });

    return result.sort(
      (a, b) => a.date.localeCompare(b.date)
    );

  }, [live, tasks, today]);

  const filtered = events.filter(event =>

    (
      projectFilter === "all" ||
      event.projectId === projectFilter
    ) && (
      typeFilter === "all" ||
      event.type === typeFilter
    )

  );

  const eventMap = new Map<
    string,
    CalendarEvent[]
  >();

  filtered.forEach(event => {

    const rows = eventMap.get(event.date) || [];

    rows.push(event);

    eventMap.set(event.date, rows);

  });

  const firstOfMonth = new Date(
    cursor.getFullYear(),
    cursor.getMonth(),
    1
  );

  const firstCell = weekStart(firstOfMonth);

  const monthDays = Array.from(
    { length: 42 },
    (_, i) => addDays(firstCell, i)
  );

  const weekDays = Array.from(
    { length: 7 },
    (_, i) => addDays(weekStart(cursor), i)
  );

  const monthPrefix = dateKey(cursor).slice(0, 7);

  const monthEvents = filtered.filter(
    e => e.date.startsWith(monthPrefix)
  );

  const selectedEvents =
    eventMap.get(selectedDay) || [];

  const upcoming = filtered.filter(
    e => e.date >= today
  );

  const overdue = filtered.filter(
    e => e.type === "overdue"
  );

  const inspections = upcoming.filter(
    e => e.type === "inspection"
  );

  const deadlines = upcoming.filter(
    e => e.type === "deadline"
  );

  const heading = view === "week"
    ? `${formatDate(dateKey(weekDays[0]))} – ${formatDate(dateKey(weekDays[6]))}`
    : cursor.toLocaleDateString(
        "en-US",
        {
          month: "long",
          year: "numeric"
        }
      );

  function move(direction: number) {

    let next: Date;

    if (view === "week") {

      next = addDays(cursor, direction * 7);

    } else {

      next = new Date(
        cursor.getFullYear(),
        cursor.getMonth() + direction,
        1
      );

    }

    setCursor(next);
    setSelectedDay(dateKey(next));

  }

  function goToday() {

    const now = new Date();

    setCursor(now);
    setSelectedDay(dateKey(now));

  }

  function selectDay(d: Date) {

    setSelectedDay(dateKey(d));
    setCursor(d);

  }

  function eventRow(event: CalendarEvent) {

    return (

      <button
        type="button"
        key={event.id}
        className="sc-event-row"
        onClick={() => setSelectedEvent(event)}
      >

        <span
          className="sc-event-line"
          style={{
            background: colors[event.type]
          }}
        />

        <span className="sc-event-content">

          <strong>{event.title}</strong>

          <small>{event.projectName}</small>

          <small>{formatDate(event.date)}</small>

        </span>

        <span
          className="sc-event-tag"
          style={{
            color: colors[event.type]
          }}
        >
          {labels[event.type]}
        </span>

      </button>

    );

  }

  return (

    <section className="sc-calendar">

      <style>{`

        .sc-calendar {
          color:#142744;
          font-family:-apple-system,
          BlinkMacSystemFont,
          'Segoe UI',sans-serif;
          min-width:0;
        }

        .sc-calendar * {
          box-sizing:border-box;
        }

        .sc-header {
          margin-bottom:20px;
        }

        .sc-header h2 {
          font-size:26px;
          letter-spacing:-.8px;
          margin:0 0 6px;
        }

        .sc-muted {
          color:#64748b;
          font-size:13px;
        }

        .sc-stats {
          display:grid;
          grid-template-columns:
          repeat(4,minmax(0,1fr));
          gap:10px;
          margin-bottom:16px;
        }

        .sc-stat {
          background:#fff;
          border:1px solid #e0e7f2;
          border-radius:16px;
          padding:14px;
          min-width:0;
        }

        .sc-stat span {
          color:#64748b;
          font-size:12px;
        }

        .sc-stat strong {
          display:block;
          font-size:28px;
          margin-top:7px;
        }

        .sc-panel {
          background:white;
          border:1px solid #e0e7f2;
          border-radius:18px;
          padding:16px;
          margin-bottom:16px;
          box-shadow:0 3px 12px #173b6507;
          min-width:0;
        }

        .sc-toolbar {
          display:flex;
          justify-content:space-between;
          align-items:center;
          flex-wrap:wrap;
          gap:12px;
          margin-bottom:16px;
        }

        .sc-toolbar h3 {
          margin:0;
          font-size:19px;
          color:#142744;
        }

        .sc-controls {
          display:flex;
          align-items:center;
          gap:6px;
          flex-wrap:wrap;
        }

        .sc-calendar button {
          cursor:pointer;
        }

        .sc-controls button,
        .sc-view button {
          background:#edf3fc!important;
          color:#24476e!important;
          border:0!important;
          border-radius:10px!important;
          padding:10px 13px!important;
          margin:0!important;
          font-size:13px!important;
          font-weight:650!important;
          box-shadow:none!important;
        }

        .sc-controls button {
          min-height:40px;
        }

        .sc-view {
          display:flex;
          gap:4px;
          padding:4px;
          background:#f0f4fa;
          border-radius:13px;
        }

        .sc-view button.sc-active {
          background:#0866ef!important;
          color:white!important;
        }

        .sc-filters {
          display:flex;
          gap:10px;
          flex-wrap:wrap;
          margin-bottom:16px;
        }

        .sc-filters select {
          flex:1 1 160px;
          width:100%;
          min-width:0;
          padding:11px;
          border:1px solid #dce5f2;
          border-radius:11px;
          background:#f8faff;
          color:#142744;
          font-size:16px;
        }

        .sc-grid {
          display:grid;
          grid-template-columns:
          repeat(7,minmax(0,1fr));
          border:1px solid #e1e8f2;
          border-radius:12px;
          overflow:hidden;
        }

        .sc-weekday {
          padding:10px 2px;
          text-align:center;
          font-size:12px;
          font-weight:700;
          color:#64748b;
          background:#f5f8fd;
        }

        .sc-calendar .sc-day {
          position:relative;
          display:flex;
          flex-direction:column;
          align-items:stretch;
          justify-content:flex-start;
          gap:4px;
          min-width:0;
          min-height:110px;
          padding:7px!important;
          margin:0!important;
          background:#fff!important;
          color:#142744!important;
          border:0!important;
          border-top:1px solid #e1e8f2!important;
          border-right:1px solid #e1e8f2!important;
          border-radius:0!important;
          text-align:left;
          overflow:hidden;
          box-shadow:none!important;
        }

        .sc-calendar .sc-day.sc-outside {
          background:#f7f9fc!important;
          color:#a4afbd!important;
        }

        .sc-calendar .sc-day.sc-selected {
          background:#edf4ff!important;
          box-shadow:inset 0 0 0 2px #0866ef!important;
        }

        .sc-number {
          display:grid;
          place-items:center;
          width:27px;
          height:27px;
          font-size:13px;
          font-weight:700;
          border-radius:50%;
        }

        .sc-today .sc-number {
          background:#0866ef;
          color:white;
        }

        .sc-chip {
          display:block;
          font-size:10px;
          line-height:1.3;
          padding:4px 5px;
          border-left:3px solid;
          border-radius:4px;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap;
          background:#f1f5fb;
        }

        .sc-dots {
          display:none;
          flex-wrap:wrap;
          justify-content:center;
          gap:4px;
        }

        .sc-dot {
          width:7px;
          height:7px;
          border-radius:50%;
        }

        .sc-more {
          color:#64748b;
          font-size:10px;
        }

        .sc-legend {
          display:flex;
          flex-wrap:wrap;
          gap:12px;
          margin-top:15px;
        }

        .sc-legend-item {
          display:flex;
          align-items:center;
          gap:5px;
          font-size:11px;
          color:#64748b;
        }

        .sc-event-row {
          display:flex!important;
          align-items:center;
          width:100%;
          min-width:0;
          gap:12px;
          text-align:left;
          padding:12px!important;
          margin:8px 0!important;
          border:1px solid #e3eaf3!important;
          border-radius:12px!important;
          background:#f8faff!important;
          color:#142744!important;
          box-shadow:none!important;
        }

        .sc-event-line {
          width:4px;
          height:46px;
          border-radius:4px;
          flex-shrink:0;
        }

        .sc-event-content {
          flex:1;
          min-width:0;
          overflow-wrap:anywhere;
        }

        .sc-event-content strong {
          display:block;
          font-size:14px;
          margin-bottom:4px;
        }

        .sc-event-content small {
          display:block;
          color:#64748b;
          font-size:12px;
          margin-top:3px;
        }

        .sc-event-tag {
          font-size:11px;
          font-weight:700;
          text-align:right;
        }

        .sc-agenda-title {
          font-size:17px;
          margin:0 0 12px;
        }

        .sc-modal {
          position:fixed;
          inset:0;
          z-index:10000;
          background:#10244988;
          display:grid;
          place-items:center;
          padding:20px;
        }

        .sc-dialog {
          background:white;
          width:100%;
          max-width:440px;
          border-radius:20px;
          padding:22px;
          box-shadow:0 20px 60px #0002;
        }

        .sc-dialog h3 {
          margin:12px 0;
          font-size:21px;
        }

        .sc-dialog p {
          color:#64748b;
        }

        .sc-dialog-actions {
          display:flex;
          gap:10px;
          margin-top:20px;
        }

        .sc-dialog-actions button {
          flex:1;
          min-height:44px;
          border:0!important;
          border-radius:11px!important;
        }

        .sc-primary {
          background:#0866ef!important;
          color:white!important;
        }

        .sc-secondary {
          background:#edf3fc!important;
          color:#24476e!important;
        }

        @media(max-width:700px) {

          .sc-header h2 {
            font-size:23px;
          }

          .sc-stats {
            grid-template-columns:
            repeat(2,minmax(0,1fr));
          }

          .sc-stat {
            padding:12px;
          }

          .sc-stat strong {
            font-size:25px;
          }

          .sc-panel {
            padding:10px;
            border-radius:15px;
          }

          .sc-toolbar {
            gap:10px;
          }

          .sc-toolbar h3 {
            font-size:17px;
          }

          .sc-view {
            width:100%;
          }

          .sc-view button {
            flex:1;
            min-height:40px;
          }

          .sc-calendar .sc-day {
            min-height:58px;
            align-items:center;
            padding:5px 2px!important;
          }

          .sc-weekday {
            font-size:10px;
          }

          .sc-number {
            width:25px;
            height:25px;
            font-size:12px;
          }

          .sc-chip {
            display:none;
          }

          .sc-dots {
            display:flex;
          }

          .sc-more {
            font-size:9px;
          }

          .sc-event-row {
            gap:8px;
            padding:10px!important;
          }

          .sc-event-tag {
            font-size:10px;
          }

        }

      `}</style>

      <header className="sc-header">

        <h2>Calendar & Schedule</h2>

        <span className="sc-muted">
          Your construction schedule at a glance.
        </span>

      </header>

      <div className="sc-stats">

        <div className="sc-stat">

          <span>Upcoming Tasks</span>

          <strong style={{ color: "#2563eb" }}>
            {upcoming.filter(
              e => e.type === "task"
            ).length}
          </strong>

        </div>

        <div className="sc-stat">

          <span>Inspections</span>

          <strong style={{ color: "#16a34a" }}>
            {inspections.length}
          </strong>

        </div>

        <div className="sc-stat">

          <span>Overdue</span>

          <strong style={{ color: "#dc2626" }}>
            {overdue.length}
          </strong>

        </div>

        <div className="sc-stat">

          <span>Deadlines</span>

          <strong style={{ color: "#9333ea" }}>
            {deadlines.length}
          </strong>

        </div>

      </div>

      <div className="sc-panel">

        <div className="sc-toolbar">

          <h3>{heading}</h3>

          <div className="sc-controls">

            <button
              type="button"
              aria-label="Previous period"
              onClick={() => move(-1)}
            >
              ‹
            </button>

            <button
              type="button"
              onClick={goToday}
            >
              Today
            </button>

            <button
              type="button"
              aria-label="Next period"
              onClick={() => move(1)}
            >
              ›
            </button>

          </div>

          <div className="sc-view">

            {([
              ["month", "Month"],
              ["week", "Week"],
              ["list", "List"]
            ] as const).map(([value, label]) => (

              <button
                key={value}
                type="button"
                className={
                  view === value ? "sc-active" : ""
                }
                onClick={() => setView(value)}
              >
                {label}
              </button>

            ))}

          </div>

        </div>

        <div className="sc-filters">

          <select
            aria-label="Filter projects"
            value={projectFilter}
            onChange={e =>
              setProjectFilter(e.target.value)
            }
          >

            <option value="all">
              All Projects
            </option>

            {live.map(project => (

              <option
                key={project.id}
                value={project.id}
              >
                {project.name}
              </option>

            ))}

          </select>

          <select
            aria-label="Filter event types"
            value={typeFilter}
            onChange={e =>
              setTypeFilter(e.target.value)
            }
          >

            <option value="all">
              All Event Types
            </option>

            {Object.entries(labels).map(
              ([key, label]) => (

                <option key={key} value={key}>
                  {label}
                </option>

              )
            )}

          </select>

        </div>

        {view !== "list" ? (

          <div className="sc-grid">

            {weekdays.map(name => (

              <div
                key={name}
                className="sc-weekday"
              >
                {name}
              </div>

            ))}

            {(view === "month"
              ? monthDays
              : weekDays
            ).map(d => {

              const key = dateKey(d);

              const rows = eventMap.get(key) || [];

              const outside =
                view === "month" &&
                d.getMonth() !== cursor.getMonth();

              const classes = [
                "sc-day",
                outside ? "sc-outside" : "",
                key === today ? "sc-today" : "",
                key === selectedDay
                  ? "sc-selected"
                  : ""
              ].join(" ");

              return (

                <button
                  type="button"
                  key={key}
                  className={classes}
                  aria-label={`${formatDate(key)}, ${rows.length} events`}
                  onClick={() => selectDay(d)}
                >

                  <span className="sc-number">
                    {d.getDate()}
                  </span>

                  {rows.slice(0, 3).map(event => (

                    <span
                      key={event.id}
                      className="sc-chip"
                      style={{
                        borderColor:
                          colors[event.type],
                        color:
                          colors[event.type]
                      }}
                    >
                      {event.title}
                    </span>

                  ))}

                  <span className="sc-dots">

                    {rows.slice(0, 4).map(event => (

                      <span
                        key={event.id}
                        className="sc-dot"
                        style={{
                          background:
                            colors[event.type]
                        }}
                      />

                    ))}

                  </span>

                  {rows.length > 3 && (

                    <span className="sc-more">
                      +{rows.length - 3}
                    </span>

                  )}

                </button>

              );

            })}

          </div>

        ) : (

          <div>

            <h3 className="sc-agenda-title">
              Monthly Agenda
            </h3>

            {monthEvents.map(eventRow)}

            {!monthEvents.length && (

              <p className="sc-muted">
                No scheduled events this month.
              </p>

            )}

          </div>

        )}

        <div className="sc-legend">

          {Object.entries(labels).map(
            ([key, label]) => (

              <span
                key={key}
                className="sc-legend-item"
              >

                <i
                  className="sc-dot"
                  style={{
                    background:
                      colors[key as EventType]
                  }}
                />

                {label}

              </span>

            )
          )}

        </div>

      </div>

      {view !== "list" && (

        <div className="sc-panel">

          <h3 className="sc-agenda-title">

            {formatDate(selectedDay)}

            {" · "}

            {selectedEvents.length} events

          </h3>

          {selectedEvents.map(eventRow)}

          {!selectedEvents.length && (

            <p className="sc-muted">
              No scheduled events for this day.
            </p>

          )}

        </div>

      )}

      <div className="sc-panel">

        <h3 className="sc-agenda-title">
          Coming Up Next
        </h3>

        {upcoming.slice(0, 8).map(eventRow)}

        {!upcoming.length && (

          <p className="sc-muted">
            No upcoming events.
          </p>

        )}

      </div>

      {selectedEvent && (

        <div
          className="sc-modal"
          onClick={() => setSelectedEvent(null)}
        >

          <div
            className="sc-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Event details"
            onClick={e => e.stopPropagation()}
          >

            <span
              style={{
                color: colors[selectedEvent.type],
                fontWeight: 700,
                fontSize: 13
              }}
            >
              {labels[selectedEvent.type]}
            </span>

            <h3>{selectedEvent.title}</h3>

            <p>{selectedEvent.projectName}</p>

            <p>{formatDate(selectedEvent.date)}</p>

            <div className="sc-dialog-actions">

              <button
                type="button"
                className="sc-secondary"
                onClick={() =>
                  setSelectedEvent(null)
                }
              >
                Close
              </button>

              {onOpenProject && (

                <button
                  type="button"
                  className="sc-primary"
                  onClick={() => {

                    onOpenProject(
                      selectedEvent.projectId
                    );

                    setSelectedEvent(null);

                  }}
                >
                  Open Project
                </button>

              )}

            </div>

          </div>

        </div>

      )}

    </section>

  );

}
