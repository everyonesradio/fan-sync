// ** React/Next.js Imports
import React, { useState } from "react";

// ** Third-Party Imports
import { Flag } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { REPORT_REASONS, type ReportReason } from "@/lib/license-schema";
import { api } from "@/utils/trpc";

export const ReportButton = ({ id }: { id: string }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const report = api.licenses.report.useMutation();

  return (
    <>
      <button
        type='button'
        onClick={() => setOpen(true)}
        className='type-label inline-flex items-center gap-1.5 text-ash hover:text-signal'
      >
        <Flag className='h-3 w-3' /> Report
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className='fixed inset-0 z-50 grid place-items-end bg-void/70 p-4 backdrop-blur-sm sm:place-items-center'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role='dialog'
              aria-modal='true'
              aria-labelledby='report-title'
              className='panel w-full max-w-md p-6'
              initial={{ y: 24 }}
              animate={{ y: 0 }}
              exit={{ y: 24 }}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            >
              {report.isSuccess ? (
                <div className='space-y-4'>
                  <p id='report-title' className='type-display text-3xl'>
                    Thanks. We&apos;ll look.
                  </p>
                  <p className='text-ash'>
                    Licenses with several reports are hidden until we review
                    them.
                  </p>
                  <button
                    type='button'
                    className='btn-ghost'
                    onClick={() => setOpen(false)}
                  >
                    Close
                  </button>
                </div>
              ) : (
                <form
                  className='space-y-4'
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (reason)
                      report.mutate({ id, reason, note: note || undefined });
                  }}
                >
                  <p id='report-title' className='type-display text-3xl'>
                    Report this license
                  </p>
                  <div className='space-y-2'>
                    {REPORT_REASONS.map((r) => (
                      <label
                        key={r.value}
                        className='flex cursor-pointer items-center gap-3 rounded-xl border border-graphite px-4 py-3 has-[:checked]:border-volt'
                      >
                        <input
                          type='radio'
                          name='reason'
                          value={r.value}
                          className='accent-[var(--fs-volt)]'
                          onChange={() => setReason(r.value)}
                        />
                        {r.label}
                      </label>
                    ))}
                  </div>
                  <textarea
                    className='field h-24 py-3'
                    maxLength={500}
                    placeholder='Anything we should know? (optional)'
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  {report.error && (
                    <p className='text-sm text-signal'>
                      {report.error.message}
                    </p>
                  )}
                  <div className='flex justify-end gap-2'>
                    <button
                      type='button'
                      className='btn-ghost'
                      onClick={() => setOpen(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type='submit'
                      className='btn-primary'
                      disabled={!reason || report.isPending}
                    >
                      Send report
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
