"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { BACKEND_URL } from "@/utils/api";
import { crmRealtimeClient } from "@/services/crmRealtimeClient";
import { usePreferences } from "@/context/PreferencesContext";
import {
  getHandoffMutedVersion,
  getHandoffMutedVersionServer,
  isHandoffSoundMuted,
  muteHandoffSound,
  setHandoffPlaySoundPref,
  subscribeHandoffSoundMuted,
  syncHandoffPendingForSound,
} from "@/lib/handoffNotificationSound";
import { VolumeX } from "lucide-react";

interface PendingHandoff {
  session_id: string;
  status?: string;
  user_name?: string;
  user_email?: string;
  handoff_reason?: string;
  preview_message?: string;
  created_at?: string;
  queue_position?: number;
}

const POLL_MS = 4000;

/** Shared poller so mobile + desktop header mounts do not double-fetch. */
const EMPTY_PENDING: PendingHandoff[] = [];
let sharedPending: PendingHandoff[] = EMPTY_PENDING;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let subscriberCount = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

let handoffEndpointMissing = false;

async function fetchPendingOnce() {
  if (handoffEndpointMissing) return;
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/handoff/pending`, {
      headers: { accept: "application/json" },
    });
    if (res.status === 404) {
      handoffEndpointMissing = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    const items: PendingHandoff[] = Array.isArray(data.pending) ? data.pending : [];
    const ids = items.map((item) => item.session_id).filter(Boolean);

    // Loop aurora until accept / end / user close, or per-thread mute
    syncHandoffPendingForSound(ids);

    sharedPending = items.length === 0 ? EMPTY_PENDING : items;
    emit();
  } catch (err) {
    console.error("Handoff notification poll failed:", err);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  subscriberCount += 1;
  if (subscriberCount === 1) {
    void fetchPendingOnce();
    pollTimer = setInterval(() => {
      void fetchPendingOnce();
    }, POLL_MS);
  }
  const unsubRealtime = crmRealtimeClient.subscribe(
    ["crm.reminder.sent", "crm.inbox.activity_created", "crm.followup.scheduled", "crm.task.created"],
    () => {
      void fetchPendingOnce();
    }
  );
  return () => {
    unsubRealtime();
    listeners.delete(listener);
    subscriberCount = Math.max(0, subscriberCount - 1);
    if (subscriberCount === 0 && pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };
}

function getSnapshot() {
  return sharedPending;
}

function getServerSnapshot(): PendingHandoff[] {
  return EMPTY_PENDING;
}

function formatWait(createdAt?: string): string {
  if (!createdAt) return "";
  const ms = Date.now() - new Date(createdAt).getTime();
  if (Number.isNaN(ms) || ms < 0) return "";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m waiting`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m waiting`;
}

export default function NotificationDropdown() {
  const router = useRouter();
  const { prefs } = usePreferences();
  const [isOpen, setIsOpen] = useState(false);
  const pending = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useSyncExternalStore(
    subscribeHandoffSoundMuted,
    getHandoffMutedVersion,
    getHandoffMutedVersionServer
  );

  useEffect(() => {
    setHandoffPlaySoundPref(prefs.inbox.playSound);
  }, [prefs.inbox.playSound]);

  function toggleDropdown() {
    setIsOpen((open) => !open);
  }

  function closeDropdown() {
    setIsOpen(false);
  }

  const goToLiveAgent = () => {
    closeDropdown();
    router.push("/live-agent");
  };

  const count = pending.length;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={
          count > 0
            ? `Notifications, ${count} pending handoff${count === 1 ? "" : "s"}`
            : "Notifications"
        }
        className="dropdown-toggle relative flex items-center justify-center w-10 h-10 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-xl transition-all duration-200 hover:scale-105 shadow-sm hover:shadow-md"
        onClick={toggleDropdown}
      >
        <span
          className={`absolute right-0 top-0.5 z-10 h-2 w-2 rounded-full bg-orange-400 ${
            count === 0 ? "hidden" : "flex"
          }`}
        >
          <span className="absolute inline-flex w-full h-full bg-orange-400 rounded-full opacity-75 animate-ping" />
        </span>
        <svg
          className="fill-current"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M10.75 2.29248C10.75 1.87827 10.4143 1.54248 10 1.54248C9.58583 1.54248 9.25004 1.87827 9.25004 2.29248V2.83613C6.08266 3.20733 3.62504 5.9004 3.62504 9.16748V14.4591H3.33337C2.91916 14.4591 2.58337 14.7949 2.58337 15.2091C2.58337 15.6234 2.91916 15.9591 3.33337 15.9591H4.37504H15.625H16.6667C17.0809 15.9591 17.4167 15.6234 17.4167 15.2091C17.4167 14.7949 17.0809 14.4591 16.6667 14.4591H16.375V9.16748C16.375 5.9004 13.9174 3.20733 10.75 2.83613V2.29248ZM14.875 14.4591V9.16748C14.875 6.47509 12.6924 4.29248 10 4.29248C7.30765 4.29248 5.12504 6.47509 5.12504 9.16748V14.4591H14.875ZM8.00004 17.7085C8.00004 18.1228 8.33583 18.4585 8.75004 18.4585H11.25C11.6643 18.4585 12 18.1228 12 17.7085C12 17.2943 11.6643 16.9585 11.25 16.9585H8.75004C8.33583 16.9585 8.00004 17.2943 8.00004 17.7085Z"
            fill="currentColor"
          />
        </svg>
      </button>
      <Dropdown
        isOpen={isOpen}
        onClose={closeDropdown}
        className="absolute -right-[240px] mt-[17px] flex max-h-[480px] w-[350px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark sm:w-[361px] lg:right-0"
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-700">
          <h5 className="text-lg font-semibold text-gray-800 dark:text-gray-200">
            Notifications
            {count > 0 ? (
              <span className="ml-2 text-sm font-medium text-orange-500">
                ({count})
              </span>
            ) : null}
          </h5>
          <button
            type="button"
            onClick={toggleDropdown}
            className="text-gray-500 transition dropdown-toggle dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            aria-label="Close notifications"
          >
            <svg
              className="fill-current"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M6.21967 7.28131C5.92678 6.98841 5.92678 6.51354 6.21967 6.22065C6.51256 5.92775 6.98744 5.92775 7.28033 6.22065L11.999 10.9393L16.7176 6.22078C17.0105 5.92789 17.4854 5.92788 17.7782 6.22078C18.0711 6.51367 18.0711 6.98855 17.7782 7.28144L13.0597 12L17.7782 16.7186C18.0711 17.0115 18.0711 17.4863 17.7782 17.7792C17.4854 18.0721 17.0105 18.0721 16.7176 17.7792L11.999 13.0607L7.28033 17.7794C6.98744 18.0722 6.51256 18.0722 6.21967 17.7794C5.92678 17.4865 5.92678 17.0116 6.21967 16.7187L10.9384 12L6.21967 7.28131Z"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>

        <ul className="flex flex-col flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          {pending.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
              No pending handoffs
            </li>
          ) : (
            pending.map((item) => {
              const title =
                item.user_name?.trim() ||
                item.user_email?.trim() ||
                "Chat visitor";
              const detail =
                item.handoff_reason?.trim() ||
                item.preview_message?.trim() ||
                "Wants to connect with an agent";
              const wait = formatWait(item.created_at);
              const muted = isHandoffSoundMuted(item.session_id);
              return (
                <li key={item.session_id}>
                  <div className="flex items-start gap-1 rounded-lg px-2 py-2 hover:bg-gray-50 dark:hover:bg-white/5">
                    <button
                      type="button"
                      onClick={goToLiveAgent}
                      className="min-w-0 flex-1 flex flex-col gap-0.5 px-1 py-1 text-left"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-gray-800 dark:text-white/90 truncate">
                          {title}
                        </span>
                        {wait ? (
                          <span className="shrink-0 text-xs text-orange-500">
                            {wait}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                        {detail}
                      </span>
                    </button>
                    <button
                      type="button"
                      title={muted ? "Sound stopped for this request" : "Stop notification sound"}
                      aria-label={
                        muted
                          ? "Sound already stopped for this request"
                          : "Stop notification sound for this request"
                      }
                      disabled={muted}
                      onClick={(e) => {
                        e.stopPropagation();
                        muteHandoffSound(item.session_id);
                      }}
                      className="dropdown-toggle shrink-0 mt-0.5 rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 disabled:opacity-40 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <VolumeX className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>

        <Link
          href="/live-agent"
          onClick={closeDropdown}
          className="block px-4 py-2 mt-3 text-sm font-medium text-center text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"
        >
          Open Live Chat Handoff
        </Link>
      </Dropdown>
    </div>
  );
}
