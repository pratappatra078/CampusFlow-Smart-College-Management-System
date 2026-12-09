import React, { useCallback, useEffect, useState } from "react";
import {
  MessageSquareText,
  Plus,
  Search,
  ThumbsUp,
  MessageCircle,
  Pin,
  Trash2,
  Send,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  AVATAR_GRADIENTS,
  FORUM_CATEGORY_STYLES,
  type AvatarColor,
} from "@/lib/colors";
import {
  ForumCategoryValues,
  createForumCommentSchema,
  createForumPostSchema,
} from "@/lib/validations";
import { formatShortDate, getInitials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

interface ForumAuthor {
  id: string;
  name: string;
  role: "ADMIN" | "TEACHER" | "STUDENT";
  department?: string | null;
  avatarColor?: AvatarColor;
}

interface ForumComment {
  id: string;
  text: string;
  createdAt: string;
  author: ForumAuthor;
}

interface ForumPostItem {
  id: string;
  title: string;
  content: string;
  category: (typeof ForumCategoryValues)[number];
  courseCode: string | null;
  isPinned: boolean;
  likesCount: number;
  likedByMe: boolean;
  author: ForumAuthor;
  comments: ForumComment[];
  createdAt: string;
}

const EMPTY_POST_FORM = {
  title: "",
  content: "",
  category: "GENERAL" as (typeof ForumCategoryValues)[number],
  courseCode: "",
};

export function ForumPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isStaff = user?.role === "ADMIN" || user?.role === "TEACHER";

  const [posts, setPosts] = useState<ForumPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySubmittingId, setReplySubmittingId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_POST_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadPosts = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (search.trim()) params.set("search", search.trim());
      const json = await apiFetch<{ posts: ForumPostItem[] }>(
        `/api/forum?${params.toString()}`
      );
      setPosts(json.posts ?? []);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPosts();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadPosts]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createForumPostSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0] ?? "form")] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await apiFetch("/api/forum", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      toast({
        type: "success",
        title: "Discussion published",
        description: "Your post is now live in the Campus Forum.",
      });
      setForm(EMPTY_POST_FORM);
      setCreateOpen(false);
      await loadPosts();
    } catch (err) {
      toast({
        type: "error",
        title: "Could not publish post",
        description: err instanceof Error ? err.message : "Failed to post",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    try {
      const res = await apiFetch<{ likesCount: number; likedByMe: boolean }>(
        `/api/forum/${postId}/like`,
        { method: "POST" }
      );
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, likesCount: res.likesCount, likedByMe: res.likedByMe }
            : p
        )
      );
    } catch {
      toast({ type: "error", title: "Unable to update vote" });
    }
  };

  const handleAddComment = async (postId: string) => {
    const text = replyDrafts[postId] ?? "";
    const parsed = createForumCommentSchema.safeParse({ text });
    if (!parsed.success) {
      toast({
        type: "error",
        title: "Invalid reply",
        description: parsed.error.issues[0]?.message,
      });
      return;
    }

    setReplySubmittingId(postId);
    try {
      const res = await apiFetch<{ post: ForumPostItem }>(
        `/api/forum/${postId}/comments`,
        {
          method: "POST",
          body: JSON.stringify(parsed.data),
        }
      );
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setReplyDrafts((prev) => ({ ...prev, [postId]: "" }));
      setExpandedPostIds((prev) => ({ ...prev, [postId]: true }));
    } catch (err) {
      toast({
        type: "error",
        title: "Reply failed",
        description: err instanceof Error ? err.message : "Unable to post reply",
      });
    } finally {
      setReplySubmittingId(null);
    }
  };

  const handleTogglePin = async (postId: string) => {
    try {
      const res = await apiFetch<{ isPinned: boolean }>(
        `/api/forum/${postId}/pin`,
        { method: "PATCH" }
      );
      toast({
        type: "success",
        title: res.isPinned ? "Thread pinned" : "Thread unpinned",
      });
      await loadPosts();
    } catch {
      toast({ type: "error", title: "Could not update pin status" });
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await apiFetch(`/api/forum/${postId}`, { method: "DELETE" });
      toast({ type: "success", title: "Discussion deleted" });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch {
      toast({ type: "error", title: "Unable to delete post" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Vibrant Forum Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 p-6 text-white shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              Peer & Faculty Community
            </div>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight">
              Campus Forum & Academic Q&A
            </h2>
            <p className="mt-1 text-sm text-white/90">
              Ask doubts, share study guides, collaborate on projects, and stay connected.
            </p>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="bg-white text-rose-600 hover:bg-white/90 shadow-md"
          >
            <Plus className="h-4 w-4" />
            New Discussion
          </Button>
        </div>
      </div>

      {/* Category Pills & Search */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer border ${
                categoryFilter === "ALL"
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card text-muted-foreground border-border hover:bg-secondary"
              }`}
            >
              All Topics
            </button>
            {ForumCategoryValues.map((cat) => {
              const style = FORUM_CATEGORY_STYLES[cat];
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer border ${
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : `${style.pillClass} hover:opacity-90`
                  }`}
                >
                  {style.label}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search discussions, course codes (e.g. CS-301), or authors..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Forum Threads */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-44 rounded-xl bg-secondary animate-pulse" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquareText className="mx-auto h-10 w-10 text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">
              No discussions found. Start a new conversation!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const catStyle =
              FORUM_CATEGORY_STYLES[post.category] ?? FORUM_CATEGORY_STYLES.GENERAL;
            const avatarGrad =
              AVATAR_GRADIENTS[post.author.avatarColor ?? "indigo"];
            const isExpanded = Boolean(expandedPostIds[post.id]);
            const canDelete = isStaff || post.author.id === user?.userId;

            return (
              <Card
                key={post.id}
                className={
                  post.isPinned
                    ? "border-indigo-500/40 bg-gradient-to-br from-indigo-500/[0.04] to-violet-500/[0.04]"
                    : ""
                }
              >
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-xs ${avatarGrad}`}
                      >
                        {getInitials(post.author.name)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">
                            {post.author.name}
                          </span>
                          <Badge
                            variant={
                              post.author.role === "ADMIN"
                                ? "default"
                                : post.author.role === "TEACHER"
                                  ? "info"
                                  : "success"
                            }
                          >
                            {post.author.role}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            • {formatShortDate(post.createdAt)}
                          </span>
                        </div>
                        {post.author.department ? (
                          <p className="text-xs text-muted-foreground">
                            {post.author.department}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {post.isPinned ? (
                        <Badge variant="default">
                          <Pin className="h-3 w-3 mr-1" />
                          Pinned
                        </Badge>
                      ) : null}
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${catStyle.pillClass}`}
                      >
                        {catStyle.label}
                      </span>
                      {post.courseCode ? (
                        <Badge variant="outline">{post.courseCode}</Badge>
                      ) : null}
                    </div>
                  </div>
                  <CardTitle className="pt-3 text-lg">{post.title}</CardTitle>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
                    {post.content}
                  </p>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant={post.likedByMe ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleToggleLike(post.id)}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {post.likesCount}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setExpandedPostIds((prev) => ({
                            ...prev,
                            [post.id]: !prev[post.id],
                          }))
                        }
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        {post.comments.length} Replies
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      {isStaff ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleTogglePin(post.id)}
                        >
                          <Pin className="h-3.5 w-3.5" />
                          {post.isPinned ? "Unpin" : "Pin"}
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeletePost(post.id)}
                          className="text-muted-foreground hover:text-destructive"
                          title="Delete post"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {/* Comments / Replies */}
                  {isExpanded ? (
                    <div className="space-y-3 rounded-xl bg-secondary/50 p-4">
                      {post.comments.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No replies yet. Be the first to respond!
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {post.comments.map((comment) => (
                            <div
                              key={comment.id}
                              className="rounded-lg border border-border bg-card p-3 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold">
                                    {comment.author.name}
                                  </span>
                                  <Badge variant="secondary" className="text-[10px]">
                                    {comment.author.role}
                                  </Badge>
                                </div>
                                <span className="text-[11px] text-muted-foreground">
                                  {formatShortDate(comment.createdAt)}
                                </span>
                              </div>
                              <p className="text-sm text-foreground/90">
                                {comment.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <Input
                          placeholder="Write a helpful reply..."
                          value={replyDrafts[post.id] ?? ""}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [post.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void handleAddComment(post.id);
                            }
                          }}
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={replySubmittingId === post.id}
                          onClick={() => handleAddComment(post.id)}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Reply
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Discussion Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Start a New Discussion</DialogTitle>
            <DialogDescription>
              Ask a course question, share resources, or kick off a campus thread.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreatePost} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="f-title">Title</Label>
              <Input
                id="f-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="How to prepare for the Distributed Systems midterm?"
              />
              {fieldErrors.title ? (
                <p className="text-xs text-red-500">{fieldErrors.title}</p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      category: val as (typeof ForumCategoryValues)[number],
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ForumCategoryValues.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {FORUM_CATEGORY_STYLES[cat].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="f-course">Course Code (optional)</Label>
                <Input
                  id="f-course"
                  value={form.courseCode}
                  onChange={(e) =>
                    setForm({ ...form, courseCode: e.target.value })
                  }
                  placeholder="CS-301"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="f-content">Message</Label>
              <textarea
                id="f-content"
                rows={5}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Share context, code questions, or study notes..."
                className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {fieldErrors.content ? (
                <p className="text-xs text-red-500">{fieldErrors.content}</p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Publishing..." : "Publish Thread"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
