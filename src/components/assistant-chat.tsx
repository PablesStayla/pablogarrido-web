"use client";

import { Assistant } from "@/components/chat/assistant-parts";

export { Assistant };

/**
 * Variante flotante del asistente compuesta mediante Compound Components.
 * Mantiene la firma pública esperada por AssistantChatLauncher.
 */
export function AssistantChat({
  email,
  initialOpen = false,
}: {
  email: string;
  initialOpen?: boolean;
}) {
  return (
    <Assistant.Provider email={email} initialOpen={initialOpen}>
      <Assistant.Panel>
        <Assistant.Header>
          <Assistant.ExpandButton />
          <Assistant.ClearButton />
          <Assistant.CloseButton />
        </Assistant.Header>
        <Assistant.Viewport>
          <Assistant.ScrollArea>
            <Assistant.Messages />
            <Assistant.QuickActions />
            <Assistant.Suggestions />
            <Assistant.FollowUps />
            <Assistant.ThinkingIndicator />
          </Assistant.ScrollArea>
          <Assistant.JumpToLatest />
        </Assistant.Viewport>
        <Assistant.Composer />
        <Assistant.Disclaimer />
      </Assistant.Panel>
      <Assistant.Trigger />
    </Assistant.Provider>
  );
}
