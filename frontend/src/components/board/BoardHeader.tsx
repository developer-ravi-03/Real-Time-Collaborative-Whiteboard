"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Loader2,
  MoreHorizontal,
  WifiOff,
} from "lucide-react";

import type { Board } from "@/types/board";
import type { RoomUser } from "@/hooks/useBoardRealtime";

type BoardRealtimeStatus =
  | "connecting"
  | "connected"
  | "joined"
  | "error"
  | "disconnected";

type BoardHeaderProps = {
  board: Board;
  realtimeStatus?: BoardRealtimeStatus;
  roomUsers: RoomUser[];
  currentUserId: string | null;
  presenterOnline: boolean;
  presenterName: string | null;
  isPresenter: boolean;
  canTakePresenterControl: boolean;
  onTakePresenterControl: () => void;
};

export function BoardHeader({
  board,
  realtimeStatus = "disconnected",
  roomUsers,
  currentUserId,
  presenterOnline,
  presenterName,
  isPresenter,
  canTakePresenterControl,
  onTakePresenterControl,
}: BoardHeaderProps) {
  const realtime = getRealtimeStatus(realtimeStatus);

  return (
    <header
      className="
        flex
        h-16
        shrink-0
        items-center
        justify-between
        border-b
        border-border
        bg-background
        px-4
        sm:px-6
      "
    >
      {/* Left */}
      <div className="flex min-w-0 items-center gap-3">
        {/* Back to Room */}
        <Link
          href={`/room/${board.roomId}`}
          aria-label="Back to room"
          className="
            flex
            h-9
            w-9
            shrink-0
            cursor-pointer
            items-center
            justify-center
            rounded-lg
            text-muted-foreground
            transition
            hover:bg-muted
            hover:text-foreground
          "
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        {/* Divider */}
        <div className="hidden h-6 w-px bg-border sm:block" />

        {/* Board Info */}
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-sm font-semibold">{board.name}</h1>

            <span
              className="
                hidden
                rounded-full
                bg-muted
                px-2
                py-0.5
                text-[10px]
                font-medium
                uppercase
                tracking-wide
                text-muted-foreground
                sm:inline-flex
              "
            >
              {board.type}
            </span>
          </div>

          <p className="truncate text-xs text-muted-foreground">
            {board.type === "INFINITE" ? "Infinite Whiteboard" : "Slides Board"}
          </p>
        </div>
      </div>

      {/* Right */}
      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden items-center gap-2 rounded-full border border-border bg-muted/30 px-2.5 py-1.5 sm:flex">
          <div className="flex -space-x-2">
            {roomUsers.slice(0, 4).map((user) => (
              <div key={user.userId} title={`${user.displayName || "Member"}${user.userId === currentUserId ? " (You)" : ""} · ${user.role}`} className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border-2 border-background bg-muted text-[10px] font-semibold text-foreground">
                {user.imageUrl ? <img src={user.imageUrl} alt="" className="h-full w-full object-cover" /> : (user.displayName || "M").trim().charAt(0).toUpperCase()}
              </div>
            ))}
          </div>
          <span className="text-xs text-muted-foreground">{roomUsers.length} online</span>
        </div>
        {presenterOnline && (
          <span
            title={isPresenter ? "You are the active presenter" : `Following ${presenterName || "the active presenter"}`}
            className="inline-flex max-w-[230px] items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-600"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
            <span className="truncate">{isPresenter ? "You are presenting" : `Following: ${presenterName || "Presenter"}`}</span>
          </span>
        )}
        {canTakePresenterControl && !isPresenter && (
          <button
            type="button"
            onClick={onTakePresenterControl}
            className="rounded-lg border border-border px-3 py-2 text-xs font-medium transition hover:bg-muted"
            title={presenterOnline ? `Request to take control from ${presenterName || "the current presenter"}` : "Become the presenter"}
          >
            Take control
          </button>
        )}
        {/* Realtime Status */}
        <div
          title={realtime.description}
          className="
            hidden
            items-center
            gap-1.5
            rounded-full
            border
            border-border
            bg-muted/40
            px-2.5
            py-1.5
            text-xs
            font-medium
            sm:flex
          "
        >
          {realtime.icon}

          <span className="text-muted-foreground">{realtime.label}</span>
        </div>

        {/* More Actions */}
        <button
          type="button"
          aria-label="Board actions"
          className="
            flex
            h-9
            w-9
            cursor-pointer
            items-center
            justify-center
            rounded-lg
            text-muted-foreground
            transition
            hover:bg-muted
            hover:text-foreground
          "
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}

function getRealtimeStatus(status: BoardRealtimeStatus) {
  switch (status) {
    case "joined":
      return {
        label: "Live",
        description: "Connected to the collaboration room.",
        icon: (
          <CheckCircle2
            className="h-3.5 w-3.5 text-emerald-500"
            aria-hidden="true"
          />
        ),
      };

    case "connected":
      return {
        label: "Connecting",
        description: "Connected to server. Joining room...",
        icon: (
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ),
      };

    case "connecting":
      return {
        label: "Connecting",
        description: "Connecting to collaboration server...",
        icon: (
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ),
      };

    case "error":
      return {
        label: "Offline",
        description: "Realtime collaboration is currently unavailable.",
        icon: (
          <CircleAlert
            className="h-3.5 w-3.5 text-destructive"
            aria-hidden="true"
          />
        ),
      };

    case "disconnected":
    default:
      return {
        label: "Offline",
        description: "Not connected to realtime collaboration.",
        icon: (
          <WifiOff
            className="h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
        ),
      };
  }
}
