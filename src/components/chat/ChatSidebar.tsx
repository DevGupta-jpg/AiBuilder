"use client";

import React, { useState } from "react";
import {
  Plus,
  Search,
  MessageSquare,
  Trash2,
  Settings,
  User,
  PanelLeftClose,
} from "lucide-react";
import { Conversation } from "@/types/chat";

interface ChatSidebarProps {
  open: boolean;
  variant?: "desktop" | "mobile";
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  userLabel: string;
}

export function ChatSidebar({
  open,
  variant = "desktop",
  onCloseMobile,
  onToggleCollapse,
  conversations,
  activeId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onOpenSettings,
  onOpenProfile,
  userLabel,
}: ChatSidebarProps) {
  const [search, setSearch] = useState("");

  const filtered = conversations.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  });

  if (!open) return null;

  const sidebarContent = (
    <div className="flex flex-col h-full w-64 bg-[var(--bg-sidebar)] border-r border-[var(--border-color)] text-[var(--text-main)] select-none">
      {/* Top Brand + Collapse */}
      <div className="h-14 px-3 flex items-center justify-between border-b border-[var(--border-color)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-semibold text-xs shrink-0">
            AI
          </div>
          <span className="font-semibold text-sm truncate">AI Video Studio</span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] transition-colors"
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* New Chat Button */}
      <div className="p-3 space-y-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-sm font-medium transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[var(--accent)]" />
          <span>New Chat</span>
        </button>

        {/* Search Conversations */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
        {filtered.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] px-3 py-4 text-center">
            {conversations.length === 0 ? "No conversations yet" : "No matching chats"}
          </p>
        ) : (
          filtered.map((conv) => {
            const active = conv.id === activeId;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                  active
                    ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-main)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                }`}
                onClick={() => {
                  onSelectConversation(conv.id);
                  onCloseMobile();
                }}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="flex-1 truncate">{conv.title || "New Video Chat"}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(conv.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-red-500 transition-opacity"
                  aria-label="Delete conversation"
                  title="Delete chat"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Minimal Settings & Profile */}
      <div className="p-2 border-t border-[var(--border-color)] space-y-1">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenProfile();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
        >
          <div className="w-6 h-6 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
            <User className="w-3.5 h-3.5" />
          </div>
          <span className="truncate flex-1 text-left">{userLabel}</span>
        </button>
      </div>
    </div>
  );

  if (variant === "mobile") {
    return (
      <div
        className="md:hidden fixed inset-0 z-50 bg-black/40 flex"
        onClick={onCloseMobile}
      >
        <div className="h-[100dvh]" onClick={(e) => e.stopPropagation()}>
          {sidebarContent}
        </div>
      </div>
    );
  }

  return <aside className="hidden md:block shrink-0 h-full">{sidebarContent}</aside>;
}
