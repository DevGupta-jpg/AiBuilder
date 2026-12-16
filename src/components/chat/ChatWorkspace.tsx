"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  PanelLeftOpen,
  Sun,
  Moon,
  Settings as SettingsIcon,
  Send,
  Paperclip,
  Sparkles,
  X,
  Film,
  Bot,
} from "lucide-react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  ChatAttachment,
  ChatMessage,
  Conversation,
  DEFAULT_USER_PREFERENCES,
  ScriptPreview,
  UserPreferences,
} from "@/types/chat";
import { DEFAULT_VIDEO_SETTINGS, VideoProject, VideoSettings } from "@/types/video";
import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebaseClient";
import {
  deleteRemoteConversation,
  getActiveConversationId,
  loadLocalConversations,
  loadPreferences,
  loadRemoteConversations,
  saveLocalConversations,
  savePreferences,
  setActiveConversationId,
  syncConversationToServerAndFirebase,
} from "@/lib/chatStore";
import { getLanguageLabel } from "@/lib/languageDetect";
import { ChatSidebar } from "./ChatSidebar";
import { VideoResultCard } from "./VideoResultCard";
import { SettingsModal } from "./SettingsModal";
import { ProfileModal } from "./ProfileModal";

const STARTER_CHIPS = [
  {
    label: "Hindi Motivational Reel",
    text: "Create a motivational video about hard work and discipline in Hindi.",
  },
  {
    label: "Hinglish Explainer",
    text: "Mujhe ek business website ke fayde par short explainer video banana hai.",
  },
  {
    label: "English Productivity Short",
    text: "Create a short video about 3 daily habits that double focus.",
  },
  {
    label: "Use My Own Script",
    text: "Stop waiting for perfect timing. Start with whatever you have today. Consistency turns small daily effort into unstoppable momentum.",
  },
];

async function safeReadJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { error: `Server returned an unexpected response (${res.status}).` };
  }
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function createEmptyConversation(userId: string): Conversation {
  const now = new Date().toISOString();
  return {
    id: `chat_${crypto.randomUUID().slice(0, 12)}`,
    userId,
    title: "New Video Chat",
    messages: [],
    detectedLanguage: "en",
    createdAt: now,
    updatedAt: now,
  };
}

export function ChatWorkspace() {
  const [hydrated, setHydrated] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [preferences, setPreferences] = useState<UserPreferences>(
    DEFAULT_USER_PREFERENCES
  );
  const [user, setUser] = useState<FirebaseUser | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [sending, setSending] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Hydrate theme, local conversations, and Firebase auth safely on mount
  useEffect(() => {
    const prefs = loadPreferences();
    setPreferences(prefs);
    document.documentElement.setAttribute("data-theme", prefs.theme);

    // Responsive default: collapse sidebar automatically on narrow screens
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }

    const localConvs = loadLocalConversations();
    setConversations(localConvs);
    const savedActive = getActiveConversationId();
    if (savedActive && localConvs.some((c) => c.id === savedActive)) {
      setActiveConvId(savedActive);
    } else if (localConvs.length > 0) {
      setActiveConvId(localConvs[0].id);
    }

    setHydrated(true);

    if (isFirebaseClientConfigured()) {
      const auth = getFirebaseAuth();
      if (auth) {
        return onAuthStateChanged(auth, async (fbUser) => {
          setUser(fbUser);
          const uid = fbUser?.uid || "local-user";
          const remote = await loadRemoteConversations(uid, Boolean(fbUser));
          if (remote.length > 0) {
            setConversations((prev) => {
              const mergedMap = new Map<string, Conversation>();
              for (const c of prev) mergedMap.set(c.id, c);
              for (const c of remote) {
                const existing = mergedMap.get(c.id);
                if (!existing || c.updatedAt > existing.updatedAt) {
                  mergedMap.set(c.id, c);
                }
              }
              const merged = Array.from(mergedMap.values()).sort((a, b) =>
                b.updatedAt.localeCompare(a.updatedAt)
              );
              saveLocalConversations(merged);
              return merged;
            });
          }
        });
      }
    } else {
      loadRemoteConversations("local-user", false).then((remote) => {
        if (remote.length > 0) {
          setConversations((prev) => {
            const mergedMap = new Map<string, Conversation>();
            for (const c of prev) mergedMap.set(c.id, c);
            for (const c of remote) {
              const existing = mergedMap.get(c.id);
              if (!existing || c.updatedAt > existing.updatedAt) {
                mergedMap.set(c.id, c);
              }
            }
            const merged = Array.from(mergedMap.values()).sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt)
            );
            saveLocalConversations(merged);
            return merged;
          });
        }
      });
    }
  }, []);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages.length, sending]);

  // Apply theme changes immediately
  const updatePreferences = useCallback((next: UserPreferences) => {
    setPreferences(next);
    savePreferences(next);
    document.documentElement.setAttribute("data-theme", next.theme);
  }, []);

  const persistConversations = useCallback(
    (updater: (prev: Conversation[]) => Conversation[], updatedConv?: Conversation) => {
      setConversations((prev) => {
        const next = updater(prev).sort((a, b) =>
          b.updatedAt.localeCompare(a.updatedAt)
        );
        saveLocalConversations(next);
        return next;
      });
      if (updatedConv) {
        void syncConversationToServerAndFirebase(updatedConv, user?.uid);
      }
    },
    [user?.uid]
  );

  // Resume polling for ANY video in the active conversation that is still rendering
  useEffect(() => {
    if (!activeConv) return;
    const pendingMsgs = activeConv.messages.filter(
      (m) =>
        m.videoSnapshot &&
        m.videoSnapshot.status !== "completed" &&
        m.videoSnapshot.status !== "failed" &&
        m.videoSnapshot.status !== "cancelled"
    );

    if (pendingMsgs.length === 0) return;

    const timer = setInterval(async () => {
      for (const msg of pendingMsgs) {
        const vid = msg.videoSnapshot?.id;
        if (!vid) continue;
        try {
          const res = await fetch(`/api/videos/${vid}`);
          if (!res.ok) continue;
          const data = await safeReadJson(res);
          const fresh = data.project as VideoProject | undefined;
          if (!fresh) continue;

          setConversations((prev) => {
            let changedConv: Conversation | undefined;
            const next = prev.map((c) => {
              if (c.id !== activeConv.id) return c;
              const updatedConv: Conversation = {
                ...c,
                activeVideoId: fresh.id,
                updatedAt: new Date().toISOString(),
                messages: c.messages.map((m) =>
                  m.id === msg.id ? { ...m, videoSnapshot: fresh } : m
                ),
              };
              changedConv = updatedConv;
              return updatedConv;
            });
            saveLocalConversations(next);
            if (changedConv && (fresh.status === "completed" || fresh.status === "failed")) {
              void syncConversationToServerAndFirebase(changedConv, user?.uid);
            }
            return next;
          });
        } catch {
          // Ignore transient polling error
        }
      }
    }, 1200);

    return () => clearInterval(timer);
  }, [activeConv, user?.uid]);

  const handleNewChat = () => {
    setActiveConvId(null);
    setActiveConversationId(null);
    setInput("");
    setAttachment(null);
  };

  const handleSelectConversation = (id: string) => {
    setActiveConvId(id);
    setActiveConversationId(id);
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveLocalConversations(next);
      return next;
    });
    if (activeConvId === id) {
      setActiveConvId(null);
      setActiveConversationId(null);
    }
    void deleteRemoteConversation(id, Boolean(user));
  };

  const triggerVideoGeneration = async (
    targetConv: Conversation,
    params: {
      prompt: string;
      providedScript?: string;
      settings: VideoSettings;
      assistantMessageId: string;
    }
  ) => {
    const res = await fetch("/api/videos/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: params.prompt,
        providedScript: params.providedScript,
        settings: params.settings,
        userId: user?.uid || "local-user",
        conversationId: targetConv.id,
      }),
    });

    const data = await safeReadJson(res);
    if (!res.ok) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Could not start video generation."
      );
    }

    const project = data.project as VideoProject;
    const updatedConv: Conversation = {
      ...targetConv,
      activeVideoId: project.id,
      updatedAt: new Date().toISOString(),
      messages: targetConv.messages.map((m) =>
        m.id === params.assistantMessageId
          ? { ...m, videoId: project.id, videoSnapshot: project }
          : m
      ),
    };

    persistConversations(
      (prev) =>
        prev.some((c) => c.id === updatedConv.id)
          ? prev.map((c) => (c.id === updatedConv.id ? updatedConv : c))
          : [updatedConv, ...prev],
      updatedConv
    );
  };

  const sendMessage = async (
    rawText: string,
    options?: { forceGenerateVideo?: boolean }
  ) => {
    const combinedInput = attachment
      ? `${rawText.trim()}\n\n${attachment.textPreview}`.trim()
      : rawText.trim();

    if (!combinedInput || sending) return;

    setSending(true);
    const uid = user?.uid || "local-user";
    const baseConv = activeConv ?? createEmptyConversation(uid);
    const isFirstMessage = baseConv.messages.length === 0;

    const userMsg: ChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 10)}`,
      role: "user",
      content: rawText.trim() || `Attached script: ${attachment?.name}`,
      createdAt: new Date().toISOString(),
      ...(attachment ? { attachments: [attachment] } : {}),
    };

    const convWithUser: Conversation = {
      ...baseConv,
      title: isFirstMessage
        ? userMsg.content
            .replace(/\*\*|__/g, "")
            .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
            .trim()
            .slice(0, 48) || "New Video Chat"
        : baseConv.title,
      messages: [...baseConv.messages, userMsg],
      updatedAt: new Date().toISOString(),
    };

    setActiveConvId(convWithUser.id);
    setActiveConversationId(convWithUser.id);
    setInput("");
    setAttachment(null);
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    persistConversations(
      (prev) =>
        prev.some((c) => c.id === convWithUser.id)
          ? prev.map((c) => (c.id === convWithUser.id ? convWithUser : c))
          : [convWithUser, ...prev],
      convWithUser
    );

    try {
      const activeVideoMsg = [...convWithUser.messages]
        .reverse()
        .find((m) => m.videoSnapshot);

      const chatRes = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: combinedInput,
          history: convWithUser.messages.slice(-12),
          activeScript: convWithUser.activeScript,
          activeVideo: activeVideoMsg?.videoSnapshot ?? null,
          preferences,
          forceGenerateVideo: options?.forceGenerateVideo,
        }),
      });

      const data = await safeReadJson(chatRes);
      if (!chatRes.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Failed to get response."
        );
      }

      const assistantMsgId = `msg_${crypto.randomUUID().slice(0, 10)}`;
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: String(data.reply || ""),
        createdAt: new Date().toISOString(),
        detectedLanguage: data.detectedLanguage as ChatMessage["detectedLanguage"],
        scriptPreview: data.scriptPreview as ScriptPreview | undefined,
      };

      const convWithAssistant: Conversation = {
        ...convWithUser,
        detectedLanguage:
          (data.detectedLanguage as Conversation["detectedLanguage"]) ||
          convWithUser.detectedLanguage,
        activeScript:
          (data.scriptPreview as ScriptPreview | undefined) ||
          convWithUser.activeScript,
        messages: [...convWithUser.messages, assistantMsg],
        updatedAt: new Date().toISOString(),
      };

      persistConversations(
        (prev) => prev.map((c) => (c.id === convWithAssistant.id ? convWithAssistant : c)),
        convWithAssistant
      );

      if (data.action === "generate_video" && data.videoRequest) {
        const vr = data.videoRequest as {
          prompt: string;
          providedScript?: string;
          settings: VideoSettings;
        };
        await triggerVideoGeneration(convWithAssistant, {
          prompt: vr.prompt,
          providedScript: vr.providedScript,
          settings: vr.settings,
          assistantMessageId: assistantMsgId,
        });
      }
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID().slice(0, 10)}`,
        role: "assistant",
        content:
          err instanceof Error
            ? `Sorry, something went wrong: ${err.message}`
            : "Sorry, I ran into an error. Please try again.",
        createdAt: new Date().toISOString(),
      };
      const convWithErr: Conversation = {
        ...convWithUser,
        messages: [...convWithUser.messages, errMsg],
        updatedAt: new Date().toISOString(),
      };
      persistConversations(
        (prev) => prev.map((c) => (c.id === convWithErr.id ? convWithErr : c)),
        convWithErr
      );
    } finally {
      setSending(false);
    }
  };

  const handleGenerateFromScriptPreview = async (
    msg: ChatMessage,
    script: ScriptPreview
  ) => {
    if (!activeConv || sending) return;
    setSending(true);
    try {
      const settings: VideoSettings = {
        ...DEFAULT_VIDEO_SETTINGS,
        format: preferences.defaultFormat,
        voiceGender: preferences.defaultVoiceGender,
        style: preferences.defaultStyle,
        language: script.language === "en" ? "en" : "hi",
        durationSec: Math.min(60, Math.max(1, script.estimatedDurationSec)),
        autoDuration: true,
      };

      await triggerVideoGeneration(activeConv, {
        prompt: script.title,
        providedScript: script.fullScript,
        settings,
        assistantMessageId: msg.id,
      });
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID().slice(0, 10)}`,
        role: "assistant",
        content:
          err instanceof Error
            ? err.message
            : "Failed to start generation. Please try again.",
        createdAt: new Date().toISOString(),
      };
      const updatedConv: Conversation = {
        ...activeConv,
        messages: [...activeConv.messages, errMsg],
        updatedAt: new Date().toISOString(),
      };
      persistConversations(
        (prev) => prev.map((c) => (c.id === updatedConv.id ? updatedConv : c)),
        updatedConv
      );
    } finally {
      setSending(false);
    }
  };

  const handleCancelVideo = async (videoId: string) => {
    try {
      const res = await fetch(`/api/videos/${videoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const data = await safeReadJson(res);
      if (data.project && activeConv) {
        const proj = data.project as VideoProject;
        const updatedConv: Conversation = {
          ...activeConv,
          updatedAt: new Date().toISOString(),
          messages: activeConv.messages.map((m) =>
            m.videoSnapshot?.id === videoId
              ? { ...m, videoSnapshot: proj }
              : m
          ),
        };
        persistConversations(
          (prev) => prev.map((c) => (c.id === updatedConv.id ? updatedConv : c)),
          updatedConv
        );
      }
    } catch {
      // Ignore
    }
  };

  const handleRetryOrRegenerate = async (video: VideoProject) => {
    if (!activeConv) return;
    const targetMsg = activeConv.messages.find(
      (m) => m.videoSnapshot?.id === video.id
    );
    if (!targetMsg) return;

    try {
      await triggerVideoGeneration(activeConv, {
        prompt: video.prompt,
        providedScript: video.fullScript || undefined,
        settings: video.settings,
        assistantMessageId: targetMsg.id,
      });
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID().slice(0, 10)}`,
        role: "assistant",
        content:
          err instanceof Error
            ? err.message
            : "Could not regenerate video. Please try again.",
        createdAt: new Date().toISOString(),
      };
      const updatedConv: Conversation = {
        ...activeConv,
        messages: [...activeConv.messages, errMsg],
        updatedAt: new Date().toISOString(),
      };
      persistConversations(
        (prev) => prev.map((c) => (c.id === updatedConv.id ? updatedConv : c)),
        updatedConv
      );
    }
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      alert("Please attach a text or script file under 200 KB.");
      return;
    }
    const text = await file.text();
    setAttachment({
      name: file.name,
      size: file.size,
      textPreview: text.slice(0, 3000),
    });
    e.target.value = "";
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  if (!hydrated) {
    return (
      <div className="h-[100dvh] w-full bg-[var(--bg-main)] text-[var(--text-main)] flex items-center justify-center">
        <div className="w-7 h-7 rounded-lg bg-[#F97316] text-white flex items-center justify-center font-semibold text-xs">
          AI
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex bg-[var(--bg-main)] text-[var(--text-main)]">
      {/* Desktop Sidebar */}
      <ChatSidebar
        open={sidebarOpen}
        variant="desktop"
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleCollapse={() => setSidebarOpen(false)}
        conversations={conversations}
        activeId={activeConvId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        userLabel={user ? user.displayName || user.email || "Account" : "Sign In / Account"}
      />

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <ChatSidebar
          open={true}
          variant="mobile"
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onToggleCollapse={() => setMobileSidebarOpen(false)}
          conversations={conversations}
          activeId={activeConvId}
          onSelectConversation={handleSelectConversation}
          onNewChat={handleNewChat}
          onDeleteConversation={handleDeleteConversation}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          userLabel={user ? user.displayName || user.email || "Account" : "Sign In / Account"}
        />
      )}

      {/* Main Chat Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Minimal Top Header */}
        <header className="h-14 px-3 sm:px-5 border-b border-[var(--border-color)] flex items-center justify-between gap-2 shrink-0 bg-[var(--bg-main)]">
          <div className="flex items-center gap-2 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden md:inline-flex p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] cursor-pointer"
                aria-label="Open sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <PanelLeftOpen className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-6 h-6 rounded-md bg-[var(--accent)] text-white flex items-center justify-center font-semibold text-[11px] shrink-0 ${
                  sidebarOpen ? "md:hidden" : ""
                }`}
              >
                AI
              </div>
              <span className="text-sm font-medium truncate">
                {activeConv ? activeConv.title : "AI Video Studio"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  ...preferences,
                  theme: preferences.theme === "light" ? "dark" : "light",
                })
              }
              className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] cursor-pointer"
              title={`Switch to ${preferences.theme === "light" ? "dark" : "light"} theme`}
              aria-label="Toggle black and white theme"
            >
              {preferences.theme === "light" ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] cursor-pointer"
              title="Settings"
              aria-label="Open settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Chat Thread */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 sm:px-6 py-4 sm:py-6">
          <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6">
            {!activeConv || activeConv.messages.length === 0 ? (
              /* Welcome Screen */
              <div className="pt-3 sm:pt-14 pb-4 sm:pb-8 text-center space-y-4 sm:space-y-6">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[var(--accent)] text-white flex items-center justify-center mx-auto">
                  <Film className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="space-y-1.5 sm:space-y-2 px-1">
                  <h1 className="text-xl sm:text-3xl font-semibold tracking-tight">
                    What video shall we create?
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-lg mx-auto">
                    Chat naturally in Hindi, Hinglish, or English—or paste your own script.
                    Videos automatically match your script&apos;s language and duration (up to 60s).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 max-w-2xl mx-auto text-left">
                  {STARTER_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setInput(chip.text)}
                      className="p-3 sm:p-3.5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[var(--accent)]">
                        {chip.label}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                        {chip.text}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Conversation Messages */
              activeConv.messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="w-7 h-7 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[88%] sm:max-w-[82%] space-y-2 ${
                        isUser
                          ? "rounded-2xl px-4 py-2.5 bg-[var(--bg-user-bubble)] text-[var(--text-main)]"
                          : "flex-1 min-w-0 text-[var(--text-main)]"
                      }`}
                    >
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="text-[11px] px-2.5 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] inline-flex items-center gap-1.5 mb-1">
                          <Paperclip className="w-3 h-3 text-[var(--accent)]" />
                          <span>{msg.attachments[0].name}</span>
                        </div>
                      )}

                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {renderFormattedText(msg.content)}
                      </p>

                      {/* Script Preview Card (when drafted and no video started yet) */}
                      {msg.scriptPreview && !msg.videoSnapshot && (
                        <div className="mt-2 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold">
                                {msg.scriptPreview.title}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {getLanguageLabel(msg.scriptPreview.language)} •{" "}
                                ~{msg.scriptPreview.estimatedDurationSec}s •{" "}
                                {msg.scriptPreview.scenes.length} scenes
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                void handleGenerateFromScriptPreview(msg, msg.scriptPreview!)
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              Generate Video
                            </button>
                          </div>

                          <div className="space-y-1.5 pt-2 border-t border-[var(--border-color)]">
                            {msg.scriptPreview.scenes.map((sc) => (
                              <div
                                key={sc.index}
                                className="text-xs flex gap-2 text-[var(--text-main)]"
                              >
                                <span className="font-mono text-[11px] text-[var(--accent)] shrink-0">
                                  [{sc.durationSec}s]
                                </span>
                                <span>{sc.narration}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Embedded Video Player & Progress directly inside the chat */}
                      {msg.videoSnapshot && (
                        <VideoResultCard
                          video={msg.videoSnapshot}
                          onCancel={handleCancelVideo}
                          onRetry={handleRetryOrRegenerate}
                          onRegenerate={handleRetryOrRegenerate}
                        />
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex gap-3 items-center text-xs text-[var(--text-muted)]">
                <div className="w-7 h-7 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <span>Thinking...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Fixed Bottom ChatGPT-Style Composer */}
        <div className="px-3 sm:px-6 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[var(--bg-main)] shrink-0 border-t border-[var(--border-color)] sm:border-t-0">
          <div className="max-w-3xl mx-auto">
            {attachment && (
              <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] text-xs">
                <Paperclip className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="truncate max-w-[200px]">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-2 sm:p-2.5 focus-within:border-[var(--accent)] transition-colors">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(160, e.target.scrollHeight)}px`;
                }}
                onKeyDown={handleKeyDown}
                placeholder="Describe your video or paste your script..."
                className="w-full resize-none bg-transparent px-2 py-1.5 text-base sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-[160px]"
              />

              <div className="flex items-center justify-between gap-2 pt-1 px-0.5">
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.srt"
                    onChange={handleFileAttach}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                    title="Attach script (.txt, .md, .srt)"
                    aria-label="Attach script file"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sending || (!input.trim() && !attachment)}
                    onClick={() => void sendMessage(input, { forceGenerateVideo: true })}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 text-xs font-medium text-[var(--text-main)] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span className="sm:hidden">Video</span>
                    <span className="hidden sm:inline">Generate Video</span>
                  </button>

                  <button
                    type="button"
                    disabled={sending || (!input.trim() && !attachment)}
                    onClick={() => void sendMessage(input)}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-white transition-colors cursor-pointer"
                    aria-label="Send message"
                    title="Send"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        preferences={preferences}
        onUpdatePreferences={updatePreferences}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={user}
      />
    </div>
  );
}
