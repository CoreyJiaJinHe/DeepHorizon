// CollapsibleWorkspaceCard.tsx
import React, { useState } from 'react';

interface CollapsibleWorkspaceCardProps {
  // What to display in the header/collapsed bar
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  
  // Custom action buttons for the full header (e.g., "Remove Tier", "Add Cost")
  headerActions?: React.ReactNode;
  
  // The actual heavy form content
  children: React.ReactNode;
  
  defaultMinimized?: boolean;
}

export function CollapsibleWorkspaceCard({
  title,
  subtitle,
  headerActions,
  children,
  defaultMinimized = false,
}: CollapsibleWorkspaceCardProps) {
  const [isMinimized, setIsMinimized] = useState(defaultMinimized);

  // 1. MINIMIZED VIEW (Shared by EVERY card in your app)
  if (isMinimized) {
    return (
      <div>
        <div>
          <button type="button" onClick={() => setIsMinimized(false)}>
            ▶
          </button>
          <span>{title}</span>
          {subtitle && <span>{subtitle}</span>}
        </div>
        <button type="button" onClick={() => setIsMinimized(false)}>
          ⚙️ Expand/Modify
        </button>
      </div>
    );
  }

  return (
    <div>
      <div>
        <div>
          <button type="button" onClick={() => setIsMinimized(true)}>
            ▼
          </button>
          <span>{title}</span>
        </div>

        <div>
          {headerActions}
          <button type="button" onClick={() => setIsMinimized(true)}>
            ✓ Done Editing
          </button>
        </div>
      </div>

      <div>{children}</div>
    </div>
  );
}