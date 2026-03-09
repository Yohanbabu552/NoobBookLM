/**
 * ChatPanel Component
 * Educational Note: Main orchestrator for the chat interface.
 * Composes smaller components (ChatHeader, ChatMessages, ChatInput, etc.)
 * and manages chat state and API interactions.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Sparkle, CircleNotch } from '@phosphor-icons/react';
import { chatsAPI } from '@/lib/api/chats';
import type { Chat, ChatMetadata, StudioSignal } from '@/lib/api/chats';
import { sourcesAPI, type Source } from '@/lib/api/sources';
import { useToast, ToastContainer } from '../ui/toast';
import { useVoiceRecording } from '../hooks/useVoiceRecording';
import { ChatHeader } from './ChatHeader';
import { ChatMessages } from './ChatMessages';
import { ChatInput } from './ChatInput';
import { ChatList } from './ChatList';
import { ChatEmptyState } from './ChatEmptyState';

interface ChatPanelProps {
  projectId: string;
  projectName: string;
  sourcesVersion?: number;
  onCostsChange?: () => void; // Called after message sent to trigger cost refresh
  onSignalsChange?: (signals: StudioSignal[]) => void; // Called when studio signals change
  onViewSource?: (sourceId: string, sourceName?: string) => void; // Called when citation/source is clicked
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ projectId, projectName, sourcesVersion, onCostsChange, onSignalsChange, onViewSource }) => {
  const { toasts, dismissToast, success, error } = useToast();

  // Chat state
  const [message, setMessage] = useState('');
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [showChatList, setShowChatList] = useState(false);
  const [allChats, setAllChats] = useState<ChatMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Sources state for header display
  const [sources, setSources] = useState<Source[]>([]);

  // Ref to track the latest activeChat for use inside async closures
  const activeChatRef = useRef<Chat | null>(null);
  activeChatRef.current = activeChat;

  // Voice recording hook
  const {
    isRecording,
    partialTranscript,
    transcriptionConfigured,
    startRecording,
    stopRecording,
  } = useVoiceRecording({
    onError: error,
    onTranscriptCommit: useCallback((text: string) => {
      // Append committed text to message
      setMessage((prev) => {
        if (prev && !prev.endsWith(' ')) {
          return prev + ' ' + text;
        }
        return prev + text;
      });
    }, []),
  });

  /**
   * Load all chats and sources when component mounts or projectId changes
   */
  useEffect(() => {
    loadChats();
    loadSources();
  }, [projectId]);

  /**
   * Refetch sources when sourcesVersion changes
   * Educational Note: This triggers when SourcesPanel notifies us that sources
   * have changed (toggle active, delete, processing complete, etc.)
   */
  useEffect(() => {
    if (sourcesVersion !== undefined && sourcesVersion > 0) {
      loadSources();
    }
  }, [sourcesVersion]);

  /**
   * Notify parent when studio signals change
   * Educational Note: Signals are stored in the chat and loaded/updated
   * when chat is loaded or after messages are sent.
   */
  useEffect(() => {
    if (activeChat) {
      onSignalsChange?.(activeChat.studio_signals || []);
    } else {
      onSignalsChange?.([]);
    }
  }, [activeChat, onSignalsChange]);

  /**
   * Load sources for the project (for header display)
   */
  const loadSources = async () => {
    try {
      const data = await sourcesAPI.listSources(projectId);
      setSources(data);
    } catch (err) {
      console.error('Error loading sources:', err);
    }
  };

  /**
   * Refresh the chat list metadata (no loading spinner)
   * Educational Note: Used after creating/deleting/sending to keep the
   * sidebar chat list up to date without showing a loading spinner.
   */
  const refreshChatList = async () => {
    try {
      const chats = await chatsAPI.listChats(projectId);
      setAllChats(chats);
    } catch (err) {
      console.error('Error refreshing chat list:', err);
    }
  };

  /**
   * Load all chats for the project (initial load only)
   * Educational Note: Only called on mount/projectId change. Shows loading spinner.
   */
  const loadChats = async () => {
    try {
      setLoading(true);
      const chats = await chatsAPI.listChats(projectId);
      setAllChats(chats);

      // If we have chats, load the first one
      if (chats.length > 0) {
        await loadFullChat(chats[0].id);
      }
    } catch (err) {
      console.error('Error loading chats:', err);
      error('Failed to load chats');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Load full chat data including all messages
   */
  const loadFullChat = async (chatId: string) => {
    try {
      const chat = await chatsAPI.getChat(projectId, chatId);
      setActiveChat(chat);
    } catch (err) {
      console.error('Error loading chat:', err);
      error('Failed to load chat');
    }
  };

  /**
   * Send a message in a specific chat and update UI
   * Educational Note: Centralized send logic used by handleSend, handleNewChat,
   * and suggestion card clicks. Accepts chatId explicitly to avoid stale closures.
   */
  const sendMessageInChat = async (chatId: string, text: string) => {
    setSending(true);
    setMessage('');

    // Optimistically add user message to UI immediately
    const tempUserMessage = {
      id: `temp-${Date.now()}`,
      role: 'user' as const,
      content: text,
      timestamp: new Date().toISOString(),
    };

    setActiveChat((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        messages: [...prev.messages, tempUserMessage],
      };
    });

    try {
      const result = await chatsAPI.sendMessage(projectId, chatId, text);

      // Replace temp message with real messages from API
      setActiveChat((prev) => {
        if (!prev) return null;
        const messagesWithoutTemp = prev.messages.filter((m) => m.id !== tempUserMessage.id);
        return {
          ...prev,
          messages: [...messagesWithoutTemp, result.user_message, result.assistant_message],
          updated_at: new Date().toISOString(),
        };
      });

      // Update the chat metadata in the list
      await refreshChatList();

      // Trigger cost refresh in header
      onCostsChange?.();

      // Quick fetch for signals (1 second delay)
      setTimeout(async () => {
        try {
          const updatedChat = await chatsAPI.getChat(projectId, chatId);
          setActiveChat(prev => prev && prev.id === chatId
            ? { ...prev, studio_signals: updatedChat.studio_signals || [] }
            : prev
          );
        } catch (_e) {
          // Silently ignore - signal update is non-critical
        }
      }, 1000);

      // Delayed fetch for title (4 second delay)
      setTimeout(async () => {
        try {
          const updatedChat = await chatsAPI.getChat(projectId, chatId);
          setActiveChat(prev => prev && prev.id === chatId
            ? { ...prev, title: updatedChat.title, studio_signals: updatedChat.studio_signals || [] }
            : prev
          );
          setAllChats(prev => prev.map(c =>
            c.id === chatId ? { ...c, title: updatedChat.title } : c
          ));
        } catch (_e) {
          // Silently ignore - title update is non-critical
        }
      }, 4000);
    } catch (err) {
      console.error('Error sending message:', err);
      error('Failed to send message');
      // Remove the optimistic message on error
      setActiveChat((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          messages: prev.messages.filter((m) => m.id !== tempUserMessage.id),
        };
      });
    } finally {
      setSending(false);
    }
  };

  /**
   * Send a message in the active chat (from ChatInput)
   */
  const handleSend = async () => {
    if (!message.trim() || !activeChat || sending) return;
    const userMessage = message.trim();
    await sendMessageInChat(activeChat.id, userMessage);
  };

  /**
   * Create a new chat, optionally with an initial prompt to auto-send.
   * Educational Note: When user clicks "+" we create a fresh empty chat.
   * When they click a suggestion card, we send in the current empty chat
   * if one exists, otherwise create a new one.
   */
  const handleNewChat = async (initialPrompt?: string) => {
    try {
      // If there's an initial prompt AND the current chat is empty, reuse it
      // instead of creating a duplicate chat
      const currentChat = activeChatRef.current;
      if (initialPrompt && currentChat && currentChat.messages.length === 0) {
        await sendMessageInChat(currentChat.id, initialPrompt);
        return;
      }

      // Create a new chat
      const newChat = await chatsAPI.createChat(projectId, 'New Chat');

      // Load the full chat data (this gives us messages: [])
      const fullChat = await chatsAPI.getChat(projectId, newChat.id);

      // Update state atomically — set the active chat directly
      setActiveChat(fullChat);
      setShowChatList(false);

      // Refresh the chat list in the background
      await refreshChatList();

      // If an initial prompt was provided, auto-send it
      if (initialPrompt) {
        await sendMessageInChat(newChat.id, initialPrompt);
      }
    } catch (err) {
      console.error('Error creating chat:', err);
      error('Failed to create chat');
    }
  };

  /**
   * Select a chat from the list
   */
  const handleSelectChat = async (chatId: string) => {
    await loadFullChat(chatId);
    setShowChatList(false);
  };

  /**
   * Delete a chat
   */
  const handleDeleteChat = async (chatId: string) => {
    try {
      await chatsAPI.deleteChat(projectId, chatId);

      // If the deleted chat was active, clear it
      if (activeChat?.id === chatId) {
        setActiveChat(null);
      }

      await refreshChatList();
      success('Chat deleted');
    } catch (err) {
      console.error('Error deleting chat:', err);
      error('Failed to delete chat');
    }
  };

  /**
   * Rename a chat
   */
  const handleRenameChat = async (chatId: string, newTitle: string) => {
    try {
      await chatsAPI.updateChat(projectId, chatId, newTitle);
      await refreshChatList();

      // Update active chat if it was renamed
      if (activeChat?.id === chatId) {
        setActiveChat(prev => prev ? { ...prev, title: newTitle } : null);
      }

      success('Chat renamed');
    } catch (err) {
      console.error('Error renaming chat:', err);
      error('Failed to rename chat');
    }
  };

  /**
   * Toggle recording on/off
   */
  const handleMicClick = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="border-b border-border/60 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Sparkle size={18} className="text-primary" />
            <h2 className="font-semibold text-sm">Chat</h2>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <CircleNotch size={24} className="mx-auto mb-3 text-muted-foreground animate-spin" />
            <p className="text-sm text-muted-foreground">Loading chats...</p>
          </div>
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  /**
   * Handle send from empty state — create a new chat first, then send the message.
   * Educational Note: In the empty state there is no activeChat, so handleSend
   * would bail out. This wrapper creates a chat and sends in one step.
   */
  const handleEmptyStateSend = async () => {
    if (!message.trim() || sending) return;
    await handleNewChat(message.trim());
  };

  /**
   * Handle send when there's an active chat with 0 messages.
   * Uses the current empty chat instead of creating a new one.
   */
  const handleEmptyChatSend = async () => {
    if (!message.trim() || !activeChat || sending) return;
    await sendMessageInChat(activeChat.id, message.trim());
  };

  // Determine if we're in the "no chats at all" empty state
  const isGlobalEmptyState = allChats.length === 0 && !activeChat;

  // Determine if we're in the "active chat but no messages" empty state
  const isEmptyActiveChat = activeChat !== null
    && Array.isArray(activeChat.messages)
    && activeChat.messages.length === 0
    && !sending;

  // No chats exist at all — show global empty state
  if (isGlobalEmptyState) {
    return (
      <div className="flex flex-col h-full min-h-0 min-w-0 w-full bg-background overflow-hidden">
        <ChatEmptyState
          projectName={projectName}
          sources={sources}
          onNewChat={handleNewChat}
        />
        <ChatInput
          message={message}
          partialTranscript={partialTranscript}
          isRecording={isRecording}
          sending={sending}
          transcriptionConfigured={transcriptionConfigured}
          onMessageChange={setMessage}
          onSend={handleEmptyStateSend}
          onMicClick={handleMicClick}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // Chat list view
  if (showChatList) {
    return (
      <>
        <ChatList
          chats={allChats}
          onSelectChat={handleSelectChat}
          onDeleteChat={handleDeleteChat}
          onRenameChat={handleRenameChat}
          onNewChat={handleNewChat}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Active chat view
  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 w-full bg-background overflow-hidden">
      <ChatHeader
        activeChat={activeChat}
        allChats={allChats}
        onSelectChat={handleSelectChat}
        onNewChat={() => handleNewChat()}
        onShowChatList={() => setShowChatList(true)}
      />

      {/* Show empty state for new chats with no messages, otherwise show messages */}
      {isEmptyActiveChat ? (
        <ChatEmptyState
          projectName={projectName}
          sources={sources}
          onNewChat={handleNewChat}
        />
      ) : (
        <ChatMessages
          messages={activeChat?.messages || []}
          sending={sending}
          projectId={projectId}
          onViewSource={onViewSource}
        />
      )}

      <ChatInput
        message={message}
        partialTranscript={partialTranscript}
        isRecording={isRecording}
        sending={sending}
        transcriptionConfigured={transcriptionConfigured}
        onMessageChange={setMessage}
        onSend={isEmptyActiveChat ? handleEmptyChatSend : handleSend}
        onMicClick={handleMicClick}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
