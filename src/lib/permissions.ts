export type ProjectRole = "owner" | "editor" | "viewer";

export const can = {
  edit: (r: ProjectRole | null | undefined) => r === "owner" || r === "editor",
  manage: (r: ProjectRole | null | undefined) => r === "owner",
  deploy: (r: ProjectRole | null | undefined) => r === "owner",
  publish: (r: ProjectRole | null | undefined) => r === "owner" || r === "editor",
  push: (r: ProjectRole | null | undefined) => r === "owner" || r === "editor",
  restoreSnapshot: (r: ProjectRole | null | undefined) => r === "owner",
  transferOwnership: (r: ProjectRole | null | undefined) => r === "owner",
} as const;

export const denyMessage = {
  github: "You do not have permission to perform GitHub operations.",
  deploy: "Deployment permission required.",
  publish: "Publishing permission required.",
  members: "Only the project owner can manage members.",
  edit: "Editor or owner role required for this project.",
} as const;
