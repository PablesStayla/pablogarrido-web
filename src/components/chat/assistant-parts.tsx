"use client";

import { AssistantProvider } from "@/components/chat/assistant-context";
import {
  AssistantComposer,
  AssistantDisclaimer,
  AssistantFollowUps,
  AssistantJumpToLatest,
  AssistantQuickActions,
  AssistantSuggestions,
  AssistantThinkingIndicator,
  AssistantTrigger,
} from "@/components/chat/assistant-input-parts";
import {
  AssistantMessages,
  AssistantReplyActions,
  AssistantReplyBubble,
  AssistantReplySources,
  AssistantRetryButton,
  AssistantUserBubble,
} from "@/components/chat/assistant-message-parts";
import {
  AssistantClearButton,
  AssistantCloseButton,
  AssistantExpandButton,
  AssistantHeader,
  AssistantPanel,
  AssistantScrollArea,
  AssistantViewport,
} from "@/components/chat/assistant-panel-parts";

/** Compound components del asistente de portafolio. */
export const Assistant = {
  Provider: AssistantProvider,
  Panel: AssistantPanel,
  Header: AssistantHeader,
  ExpandButton: AssistantExpandButton,
  ClearButton: AssistantClearButton,
  CloseButton: AssistantCloseButton,
  Viewport: AssistantViewport,
  ScrollArea: AssistantScrollArea,
  Messages: AssistantMessages,
  UserBubble: AssistantUserBubble,
  ReplyBubble: AssistantReplyBubble,
  ReplySources: AssistantReplySources,
  RetryButton: AssistantRetryButton,
  ReplyActions: AssistantReplyActions,
  QuickActions: AssistantQuickActions,
  Suggestions: AssistantSuggestions,
  FollowUps: AssistantFollowUps,
  ThinkingIndicator: AssistantThinkingIndicator,
  JumpToLatest: AssistantJumpToLatest,
  Composer: AssistantComposer,
  Disclaimer: AssistantDisclaimer,
  Trigger: AssistantTrigger,
};
