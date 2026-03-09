/**
 * ChatHeader Component
 * Educational Note: Header with chat title dropdown and new chat button.
 * Allows quick switching between chats via dropdown menu.
 */

import React from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Sparkle, Plus, ChatCircle, CaretDown, Hash } from '@phosphor-icons/react';
import type { Chat, ChatMetadata } from '../../lib/api/chats';

interface ChatHeaderProps {
  activeChat: Chat | null;
  allChats: ChatMetadata[];
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  onShowChatList: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  activeChat,
  allChats,
  onSelectChat,
  onNewChat,
  onShowChatList,
}) => {
  return (
    <div className="border-b border-border/60 px-4 py-2.5">
      {/* Title row - compact, no description */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkle size={18} className="text-primary" />
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-1 hover:opacity-80 transition-opacity">
              <h2 className="font-semibold text-sm">{activeChat?.title || 'Chat'}</h2>
              <CaretDown size={12} className="text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuItem onClick={onShowChatList}>
                <ChatCircle size={16} className="mr-2" />
                View All Chats
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {allChats.slice(0, 5).map((chat) => (
                <DropdownMenuItem
                  key={chat.id}
                  onClick={() => onSelectChat(chat.id)}
                  className={chat.id === activeChat?.id ? 'bg-accent' : ''}
                >
                  <Hash size={16} className="mr-2" />
                  {chat.title}
                </DropdownMenuItem>
              ))}
              {allChats.length > 5 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onShowChatList}>
                    View more...
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onNewChat}>
                <Plus size={16} className="mr-2" />
                New Chat
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {/* New chat shortcut */}
        <button
          onClick={onNewChat}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          title="New chat"
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
};
