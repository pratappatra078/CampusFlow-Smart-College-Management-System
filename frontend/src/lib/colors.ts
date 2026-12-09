export type AvatarColor =
  | "indigo"
  | "violet"
  | "emerald"
  | "rose"
  | "amber"
  | "cyan";

export const AVATAR_GRADIENTS: Record<AvatarColor, string> = {
  indigo: "bg-gradient-to-br from-indigo-500 to-blue-600 text-white",
  violet: "bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white",
  emerald: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white",
  rose: "bg-gradient-to-br from-rose-500 to-pink-600 text-white",
  amber: "bg-gradient-to-br from-amber-500 to-orange-600 text-white",
  cyan: "bg-gradient-to-br from-cyan-500 to-sky-600 text-white",
};

export const AVATAR_COLOR_OPTIONS: Array<{ value: AvatarColor; label: string }> = [
  { value: "indigo", label: "Indigo Blue" },
  { value: "violet", label: "Royal Violet" },
  { value: "emerald", label: "Emerald Mint" },
  { value: "rose", label: "Coral Rose" },
  { value: "amber", label: "Sunset Amber" },
  { value: "cyan", label: "Ocean Cyan" },
];

export const FORUM_CATEGORY_STYLES: Record<
  string,
  { label: string; pillClass: string }
> = {
  GENERAL: {
    label: "General",
    pillClass: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  },
  ACADEMICS: {
    label: "Academics",
    pillClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  },
  DOUBTS: {
    label: "Doubts & Q&A",
    pillClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
  },
  EVENTS: {
    label: "Campus Events",
    pillClass: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/25",
  },
  PLACEMENT: {
    label: "Placement & Career",
    pillClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  },
};
