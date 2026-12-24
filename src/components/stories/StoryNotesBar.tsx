"use client";

import { useState } from "react";
import { useCliq } from "@/components/CliqProvider";
import { StoryBar } from "@/components/stories/StoryBar";
import { StoryViewer } from "@/components/stories/StoryViewer";
import { CreateStoryModal } from "@/components/stories/CreateStoryModal";
import { CliqNotes } from "@/components/CliqNotes";
import type { StoryGroup } from "@/types/cliq";

/**
 * The combined "Cliq Stories & Notes" bar.
 *
 * Full mode stacks the tap-through Cliq Stories ring bar above the 24h Notes
 * row. `compact` merges both into a single ~96px horizontal carousel for the top
 * of the Chats inbox.
 */
export function StoryNotesBar({
  onOpenProfile,
  compact = false,
  bare = false,
  notes = true,
}: {
  onOpenProfile: (id: string) => void;
  compact?: boolean;
  /** Drop the card chrome — the host section already provides a hairline. */
  bare?: boolean;
  /** Set false for a stories-only strip (the home feed moved Notes to Chats). */
  notes?: boolean;
}) {
  const { user } = useCliq();
  const [viewer, setViewer] = useState<{ groups: StoryGroup[]; startIndex: number } | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [bump, setBump] = useState(0);

  if (!user) return null;

  const storyBar = (
    <StoryBar
      key={bump}
      inline={compact}
      onOpenViewer={(groups, startIndex) => setViewer({ groups, startIndex })}
      onCompose={() => setComposeOpen(true)}
    />
  );

  if (!notes) {
    return (
      <div>
        {storyBar}
        {composeOpen ? (
          <CreateStoryModal open onClose={() => setComposeOpen(false)} onCreated={() => setBump((b) => b + 1)} />
        ) : null}
        {viewer ? (
          <StoryViewer
            groups={viewer.groups}
            startIndex={viewer.startIndex}
            onClose={() => {
              setViewer(null);
              setBump((b) => b + 1);
            }}
            onOpenProfile={(id) => {
              setViewer(null);
              onOpenProfile(id);
            }}
            onReplied={() => setBump((b) => b + 1)}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className={compact || bare ? "" : "rounded-2xl border border-hairline bg-surface px-2 py-1"}>
      {compact ? (
        <div className="no-scrollbar flex h-[76px] items-center gap-3 overflow-x-auto md:h-24">
          {storyBar}
          <span className="h-10 w-px shrink-0 self-center bg-ink/10" />
          <CliqNotes inline onOpenProfile={onOpenProfile} />
        </div>
      ) : (
        <>
          {storyBar}
          <div className="mx-1 mt-1 border-t border-hairline" />
          <div className="pt-3">
            <CliqNotes bare={bare} onOpenProfile={onOpenProfile} />
          </div>
        </>
      )}

      {composeOpen ? (
        <CreateStoryModal open onClose={() => setComposeOpen(false)} onCreated={() => setBump((b) => b + 1)} />
      ) : null}

      {viewer ? (
        <StoryViewer
          groups={viewer.groups}
          startIndex={viewer.startIndex}
          onClose={() => {
            setViewer(null);
            setBump((b) => b + 1);
          }}
          onOpenProfile={(id) => {
            setViewer(null);
            onOpenProfile(id);
          }}
          onReplied={() => setBump((b) => b + 1)}
        />
      ) : null}
    </div>
  );
}
