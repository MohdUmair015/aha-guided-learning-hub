import { useState } from "react";
import {
  ArrowLeft,
  BookMarked,
  Check,
  History,
  MessageSquare,
  Pencil,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { JournalState, SavedConversation, SavedReport } from "./journal-storage";
import { SolutionTable } from "./understanding";

function formatTimestamp(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function LearningJournalDrawer({
  journal,
  storageError,
  onEnable,
  onDisableAndErase,
  onClearAll,
  onOpenConversation,
  onRenameConversation,
  onDeleteConversation,
  onDeleteReport,
}: {
  journal: JournalState;
  storageError: string | null;
  onEnable: () => void;
  onDisableAndErase: () => void;
  onClearAll: () => void;
  onOpenConversation: (conversation: SavedConversation) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onDeleteReport: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"conversations" | "reports">("conversations");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [selectedReport, setSelectedReport] = useState<SavedReport | null>(null);
  const [confirmAction, setConfirmAction] = useState<"clear" | "disable" | null>(null);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setSelectedReport(null);
          setEditingId(null);
          setConfirmAction(null);
        }
      }}
    >
      <SheetTrigger asChild>
        <Button variant="quiet" size="icon" type="button" aria-label="My Learning Journal">
          <History className="size-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full sm:max-w-lg h-full flex flex-col p-0 gap-0 bg-card text-foreground"
      >
        <SheetHeader className="px-5 py-4 border-b pr-12 shrink-0">
          <SheetTitle className="section-title text-lg leading-tight">
            My Learning Journal
          </SheetTitle>
          <SheetDescription className="text-xs mt-1">
            Saved conversations and completed reports are stored only on this device. Avoid entering
            personal information.
          </SheetDescription>
        </SheetHeader>

        <div className="px-5 py-3 border-b bg-background/60 shrink-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium">
              Local history: {journal.enabled ? "Enabled" : "Off (opt-in)"}
            </span>
            {journal.enabled ? (
              <div className="flex items-center gap-1.5">
                {(journal.conversations.length > 0 || journal.reports.length > 0) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="quiet"
                    onClick={() => setConfirmAction("clear")}
                  >
                    Clear All History
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmAction("disable")}
                >
                  Disable &amp; Erase
                </Button>
              </div>
            ) : (
              <Button type="button" size="sm" variant="tutor" onClick={onEnable}>
                Enable Local History
              </Button>
            )}
          </div>

          {confirmAction && (
            <div
              role="group"
              aria-label="Confirm history deletion"
              className="rounded-md border bg-warm p-2.5 text-xs space-y-2"
            >
              <p>
                {confirmAction === "disable"
                  ? "Disable local history and permanently erase all saved conversations and reports from this device?"
                  : "Permanently delete all saved conversations and learning reports from this device?"}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (confirmAction === "disable") onDisableAndErase();
                    else onClearAll();
                    setSelectedReport(null);
                    setConfirmAction(null);
                  }}
                >
                  Confirm
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="quiet"
                  onClick={() => setConfirmAction(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {storageError && (
            <p role="alert" className="text-xs text-warning flex items-center gap-1.5">
              <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
              {storageError}
            </p>
          )}
        </div>

        {!selectedReport && (
          <div className="px-5 pt-3 shrink-0">
            <div className="composer-modes" role="tablist" aria-label="Learning Journal sections">
              <Button
                type="button"
                role="tab"
                size="sm"
                variant="quiet"
                aria-selected={tab === "conversations"}
                aria-pressed={tab === "conversations"}
                onClick={() => setTab("conversations")}
              >
                <MessageSquare className="size-3.5" aria-hidden="true" />
                Conversations ({journal.conversations.length})
              </Button>
              <Button
                type="button"
                role="tab"
                size="sm"
                variant="quiet"
                aria-selected={tab === "reports"}
                aria-pressed={tab === "reports"}
                onClick={() => setTab("reports")}
              >
                <BookMarked className="size-3.5" aria-hidden="true" />
                Learning Reports ({journal.reports.length})
              </Button>
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
          {!journal.enabled ? (
            <div className="rounded-md border bg-background p-4 text-xs leading-6 space-y-2">
              <p className="font-semibold text-sm">Local history is turned off</p>
              <p className="text-muted-foreground">
                Enable local history to save your Ask Aha! conversations and completed Learning
                Reports in this browser. Nothing is sent to a database or linked to an account.
              </p>
            </div>
          ) : selectedReport ? (
            <div className="space-y-4 text-xs leading-6">
              <Button
                type="button"
                size="sm"
                variant="quiet"
                onClick={() => setSelectedReport(null)}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Back to Learning Reports
              </Button>
              <div className="rounded-md border bg-background p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow text-muted-foreground">Read-only saved report</span>
                  <span className="text-muted-foreground">
                    {formatTimestamp(selectedReport.completedAt)}
                  </span>
                </div>
                <h3 className="section-title text-xl">{selectedReport.label}</h3>
                <p className="text-muted-foreground">{selectedReport.explanation}</p>
                <dl className="grid grid-cols-3 gap-2 rounded-md border p-2.5 bg-card">
                  <div>
                    <dt className="text-muted-foreground">Attempts</dt>
                    <dd className="font-semibold">{selectedReport.turnsUsed} of 3</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Hints</dt>
                    <dd className="font-semibold">{selectedReport.hintsUsed}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Solution</dt>
                    <dd className="font-semibold">
                      {selectedReport.solutionAuthorized ? "Yes" : "No"}
                    </dd>
                  </div>
                </dl>
              </div>

              {selectedReport.submissions.length > 0 && (
                <section className="space-y-2" aria-label="Submissions and feedback">
                  <h4 className="font-semibold text-sm">Submissions &amp; feedback</h4>
                  {selectedReport.submissions.map((sub) => (
                    <div
                      key={sub.attemptNumber}
                      className="rounded-md border bg-background p-3 space-y-1.5"
                    >
                      <p className="font-semibold">Attempt {sub.attemptNumber}</p>
                      <p className="text-muted-foreground whitespace-pre-wrap">
                        <span className="font-medium text-foreground">You:</span>{" "}
                        {sub.learnerContent || "Empty attempt"}
                      </p>
                      {sub.tutorFeedback && (
                        <p className="text-muted-foreground whitespace-pre-wrap">
                          <span className="font-medium text-foreground">Tutor:</span>{" "}
                          {sub.tutorFeedback}
                        </p>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {selectedReport.analysis && (
                <section className="space-y-2" aria-label="Saved mistake analysis">
                  <h4 className="font-semibold text-sm">AI Mistake Analysis</h4>
                  {selectedReport.analysis.attempts.map((entry) => (
                    <div
                      key={entry.attemptNumber}
                      className="rounded-md border bg-background p-3 space-y-1"
                    >
                      <p className="font-semibold">Attempt {entry.attemptNumber}</p>
                      {entry.findings.length > 0 ? (
                        entry.findings.map((f, idx) => (
                          <div key={idx} className="space-y-0.5">
                            <p className="font-medium">{f.issue}</p>
                            <p className="text-muted-foreground">{f.whyIncorrect}</p>
                            {f.howToThink && <p className="text-primary">{f.howToThink}</p>}
                          </div>
                        ))
                      ) : (
                        <p className="text-primary">No mistakes or missing reasoning identified.</p>
                      )}
                    </div>
                  ))}
                  <p className="rounded-md bg-warm p-3 text-muted-foreground">
                    <span className="font-semibold text-foreground">Progression:</span>{" "}
                    {selectedReport.analysis.progression}
                  </p>
                </section>
              )}

              <div className="border-l-2 border-primary pl-3">
                <p className="font-semibold">One next step</p>
                <p className="mt-1">{selectedReport.nextStep}</p>
              </div>

              {selectedReport.solutionAuthorized && selectedReport.solution && (
                <SolutionTable solution={selectedReport.solution} />
              )}
            </div>
          ) : tab === "conversations" ? (
            journal.conversations.length === 0 ? (
              <div className="rounded-md border bg-background p-4 text-xs leading-6 text-muted-foreground">
                No saved Ask Aha! conversations yet. Open <strong>Ask Aha!</strong> to start a
                conceptual conversation.
              </div>
            ) : (
              journal.conversations.map((conv) => (
                <article
                  key={conv.id}
                  className="rounded-md border bg-background p-3.5 text-xs space-y-2"
                >
                  {editingId === conv.id ? (
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        onRenameConversation(conv.id, editTitle);
                        setEditingId(null);
                      }}
                    >
                      <Input
                        aria-label="Rename conversation"
                        value={editTitle}
                        maxLength={100}
                        className="h-8 text-xs bg-card"
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                      <Button type="submit" size="sm" variant="secondary" aria-label="Save title">
                        <Check className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="quiet"
                        aria-label="Cancel rename"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </form>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">{conv.title}</p>
                        <p className="text-muted-foreground mt-0.5">
                          {formatTimestamp(conv.updatedAt)} · {conv.messages.length} messages
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setOpen(false);
                            onOpenConversation(conv);
                          }}
                        >
                          Open
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="quiet"
                          aria-label={`Rename ${conv.title}`}
                          onClick={() => {
                            setEditingId(conv.id);
                            setEditTitle(conv.title);
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="quiet"
                          aria-label={`Delete ${conv.title}`}
                          onClick={() => onDeleteConversation(conv.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              ))
            )
          ) : journal.reports.length === 0 ? (
            <div className="rounded-md border bg-background p-4 text-xs leading-6 text-muted-foreground">
              No saved Learning Reports yet. Completed Binary Search runs will appear here.
            </div>
          ) : (
            journal.reports.map((report) => (
              <article
                key={report.id}
                className="rounded-md border bg-background p-3.5 text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{report.label}</p>
                    <p className="text-muted-foreground mt-0.5">
                      {formatTimestamp(report.completedAt)} · {report.turnsUsed} attempts ·{" "}
                      {report.hintsUsed} hints
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedReport(report)}
                    >
                      View Report
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="quiet"
                      aria-label={`Delete report ${report.label}`}
                      onClick={() => onDeleteReport(report.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
